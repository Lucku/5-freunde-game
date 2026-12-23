'use strict';

// Compares two capture folders pixel by pixel and writes an HTML contact sheet
// (before | after | difference), most-changed first. Runs inside Electron
// because nativeImage decodes PNGs, so no image dependency is needed.
//
// Two captures of the same build are not bit-identical: a few anti-aliased edge
// pixels vary, and three biomes (black, POISON_SWAMP, SOUND_PLAINS) plus the
// menu background carry animation state from before the clock was frozen (below
// 1 %). MIN_SHARE hides the first kind; judge the second by eye.

const MIN_SHARE = 0.0001; // 0.01 % of all pixels

const { nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

function listPngs(root, dir = '') {
    const abs = path.join(root, dir);
    if (!fs.existsSync(abs)) return [];
    return fs.readdirSync(abs, { withFileTypes: true }).flatMap(e => {
        const rel = path.join(dir, e.name);
        return e.isDirectory() ? listPngs(root, rel) : e.name.endsWith('.png') ? [rel] : [];
    });
}

// Both inputs are BGRA bitmaps. Returns the share of changed pixels and a mask
// image: changed pixels in red over a dark copy of `b`.
function compareBitmaps(a, b, tolerance) {
    const mask = Buffer.alloc(b.length);
    let changed = 0;
    for (let i = 0; i < b.length; i += 4) {
        const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
        mask[i + 3] = 255;
        if (d > tolerance) {
            changed++;
            mask[i] = 40; mask[i + 1] = 40; mask[i + 2] = 255;
        } else {
            mask[i] = b[i] >> 2; mask[i + 1] = b[i + 1] >> 2; mask[i + 2] = b[i + 2] >> 2;
        }
    }
    return { share: changed / (b.length / 4), mask };
}

async function diff(job, progress) {
    const before = listPngs(job.before), after = listPngs(job.after);
    if (!before.length || !after.length) throw new Error(`nothing to compare: ${before.length} before, ${after.length} after`);
    fs.rmSync(job.out, { recursive: true, force: true }); // our own output folder
    fs.mkdirSync(job.out, { recursive: true });

    const onlyBefore = before.filter(f => !after.includes(f));
    const onlyAfter = after.filter(f => !before.includes(f));
    const rows = [];
    for (const f of before.filter(x => after.includes(x))) {
        const a = nativeImage.createFromPath(path.join(job.before, f));
        const b = nativeImage.createFromPath(path.join(job.after, f));
        const sa = a.getSize(), sb = b.getSize();
        if (sa.width !== sb.width || sa.height !== sb.height) { rows.push({ f, share: 1, note: 'size differs' }); continue; }
        const { share, mask } = compareBitmaps(a.toBitmap(), b.toBitmap(), job.tolerance);
        if (share >= MIN_SHARE) {
            const file = path.join(job.out, f);
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.writeFileSync(file, nativeImage.createFromBitmap(mask, sb).toPNG());
        }
        rows.push({ f, share: share >= MIN_SHARE ? share : 0 });
    }
    rows.sort((x, y) => y.share - x.share || x.f.localeCompare(y.f));

    const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    const rel = (dir, f) => esc(path.relative(job.out, path.join(dir, f)).split(path.sep).join('/'));
    const changed = rows.filter(r => r.share > 0);
    const html = `<!doctype html><meta charset="utf-8"><title>Visual diff</title>
<style>body{background:#111;color:#ddd;font:14px system-ui;margin:16px}figure{margin:0 0 24px}figcaption{margin:4px 0}
.r{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}img{width:100%;display:block}</style>
<h1>${changed.length} of ${rows.length} shots changed</h1><p>Before | after | changed pixels (tolerance ${job.tolerance}).</p>
${onlyBefore.length ? `<p>Missing now: ${onlyBefore.map(esc).join(', ')}</p>` : ''}${onlyAfter.length ? `<p>New: ${onlyAfter.map(esc).join(', ')}</p>` : ''}
${changed.map(r => `<figure><figcaption>${esc(r.f)}: ${(r.share * 100).toFixed(2)} %${r.note ? ` (${r.note})` : ''}</figcaption><div class="r">
<img loading="lazy" src="${rel(job.before, r.f)}"><img loading="lazy" src="${rel(job.after, r.f)}">${r.note ? '' : `<img loading="lazy" src="${esc(r.f.split(path.sep).join('/'))}">`}</div></figure>`).join('\n')}
<details><summary>${rows.length - changed.length} unchanged</summary>${rows.filter(r => !r.share).map(r => esc(r.f)).join('<br>')}</details>`;
    fs.writeFileSync(path.join(job.out, 'index.html'), html);
    fs.writeFileSync(path.join(job.out, 'summary.json'), JSON.stringify({ rows, onlyBefore, onlyAfter }, null, 2));

    progress(`${changed.length} of ${rows.length} shots changed, ${onlyBefore.length} missing, ${onlyAfter.length} new`);
    for (const r of changed.slice(0, 40)) progress(`  ${(r.share * 100).toFixed(2).padStart(6)} %  ${r.f}`);
    if (changed.length > 40) progress(`  … ${changed.length - 40} more`);
    progress(`Contact sheet: ${path.join(job.out, 'index.html')}`);
}

module.exports = { diff, compareBitmaps };
