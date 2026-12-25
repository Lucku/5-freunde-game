'use strict';

// Build the game and copy it to the Steam Deck over the network.
//
//   npm run deck                     build and copy; only what changed travels
//   npm run deck -- 192.168.1.23     the same, for a Deck that is not found by name
//   npm run deck -- --no-build       copy the last build again
//   npm run deck -- --result         show the last benchmark of the Deck
//
// It updates the folder that the game's entry in Steam starts, so the entry and
// its launch options stay as they are. Nothing on the Deck is ever deleted, and
// the save files are somewhere else (~/.config).

const { spawnSync, execFileSync } = require('child_process');
const fs = require('fs'), net = require('net'), os = require('os'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const EXECUTABLE = '5FreundeArena';                    // forge.config.js
const NEW_DIR = '/home/deck/Games/5-freunde';          // when Steam has no entry yet
const SSH = ['-o', 'ConnectTimeout=5', '-o', 'StrictHostKeyChecking=accept-new'];

const HELP = `The Steam Deck was not found.

  Is it on, awake and in the same network?

  Once, on the Deck in Desktop Mode, open Konsole and type:
      passwd                                  (choose a password for the Deck)
      sudo systemctl enable --now sshd        (lets this computer in, also after a restart)

  Still not found? Look up its address (Settings → Internet → your network) and run:
      npm run deck -- 192.168.1.23            (it is remembered)`;

const die = message => { console.error(`\n${message}\n`); process.exit(1); };
const quote = s => `'${s.replace(/'/g, `'\\''`)}'`;    // for the shell on the Deck

function run(command, args) {
    const { status, error } = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' });
    if (error || status !== 0) die(`${command} failed${error ? `: ${error.message}` : ''}`);
}

// Kept in this clone's git configuration, so an address never gets committed.
function setting(key, value) {
    try { return execFileSync('git', ['config', '--local', `deck.${key}`, ...(value ? [value] : [])], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { return ''; }
}

const answers = host => new Promise(resolve => {
    const socket = net.connect({ host, port: 22 });
    const done = ok => { socket.destroy(); resolve(ok); };
    socket.setTimeout(4000, () => done(false)).on('connect', () => done(true)).on('error', () => done(false));
});

async function findDeck(given) {
    const names = given ? [given] : [setting('host'), 'steamdeck.local', 'steamdeck'].filter(Boolean);
    for (const name of names) if (await answers(name)) { if (given) setting('host', given); return `deck@${name}`; }
    return die(HELP);
}

/** The first time the Deck asks for its password; after that this computer's key is enough. */
function logIn(deck) {
    if (spawnSync('ssh', [...SSH, '-o', 'BatchMode=yes', deck, 'true']).status === 0) return;
    const key = ['id_ed25519.pub', 'id_rsa.pub'].map(f => path.join(os.homedir(), '.ssh', f)).find(f => fs.existsSync(f));
    if (!key) return; // ssh asks for the password each time
    console.log('First time: please type the password of the Deck.');
    run('ssh-copy-id', [...SSH, '-i', key, deck]);
}

const ask = (deck, command) => execFileSync('ssh', [...SSH, deck, command], { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] }).trim();

/** Folders of this game that Steam knows (shortcuts.vdf: binary, texts end with NUL). */
function foldersInSteam(deck) {
    const found = ask(deck, `cat ~/.local/share/Steam/userdata/*/config/shortcuts.vdf 2>/dev/null | tr '\\0' '\\n' | grep -a -o '/.*/${EXECUTABLE}' | sort -u | while read -r f; do [ -f "$f" ] && echo "$f"; done; true`);
    return found.split('\n').filter(Boolean).map(f => path.posix.dirname(f));
}

function build() {
    run('npm', ['run', 'package', '--', '--platform=linux', '--arch=x64']);
}

function lastBuild() {
    const name = `${require(path.join(ROOT, 'package.json')).productName}-linux-x64`, dir = path.join(ROOT, 'out', name);
    if (!fs.existsSync(path.join(dir, EXECUTABLE))) die('No build yet. Run it without --no-build.');
    return dir;
}

/** Date and commit, as the benchmark shows them (vite.config.mjs). */
function stamp() {
    const dir = path.join(ROOT, 'dist', 'assets');
    for (const f of fs.readdirSync(dir)) {
        const m = f.endsWith('.js') && /\d{4}-\d\d-\d\d \d\d:\d\d UTC(?:, \w+\+?)?/.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (m) return m[0];
    }
    return '';
}

async function main() {
    const args = process.argv.slice(2), known = ['--no-build', '--result'];
    const wrong = args.find(a => a.startsWith('-') && !known.includes(a));
    if (wrong) die(`Unknown option ${wrong}. There are: ${known.join(', ')}`);

    const deck = await findDeck(args.find(a => !a.startsWith('-'))); // before the build: no waiting in vain
    logIn(deck);
    if (args.includes('--result')) {
        console.log(ask(deck, 'f=$(ls -t ~/.config/*/benchmark.txt 2>/dev/null | head -1); [ -n "$f" ] && date -r "$f" "+Measured %Y-%m-%d %H:%M" && cat "$f" || echo "No benchmark yet. Start the game with the launch option --benchmark."'));
        return;
    }

    const folders = foldersInSteam(deck);
    if (folders.length > 1) die(`Steam has several entries for this game:\n\n  ${folders.join('\n  ')}\n\nPlease remove the old ones in Steam (Manage → Remove non-Steam game), then try again.`);
    const target = folders[0] || NEW_DIR;

    if (!args.includes('--no-build')) build();
    const source = lastBuild();
    console.log(`\nCopying to ${deck}, ${target}`);
    ask(deck, `mkdir -p ${quote(target)}`);
    run('rsync', ['-rlpt', '--progress', '-e', `ssh ${SSH.join(' ')}`, `${source}/`, `${deck}:${quote(`${target}/`)}`]);

    console.log(`\nDone. On the Deck now: build of ${stamp()}`);
    console.log(folders.length ? 'Start it in Steam as always. If it is running, restart it.'
        : `Once, in Desktop Mode: open ${target} in Dolphin, right-click ${EXECUTABLE} → Add to Steam.`);
}

main().catch(e => die(e.message));
