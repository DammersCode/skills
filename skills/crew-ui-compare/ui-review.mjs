#!/usr/bin/env node
// usage, in the repo root:
//   add <id> ["<title>" "<task>" "<what changed>"] [<name>=<label>...] [--commit <sha>]
//   approve <id> | reject <id> "<reason>" | list
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '.crew/screenshots';
const TABLE = path.join(ROOT, 'REVIEW.md');
const PAGE = path.join(ROOT, 'index.html');
const COLUMNS = ['ID', 'Change', 'Commit', 'Created', 'Status', 'Approved', 'Deleted'];
const today = () => new Date().toLocaleDateString('sv-SE');
const fail = (message) => { console.error(message); process.exit(1); };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const cell = (s) => String(s ?? '').replace(/\r?\n/g, ' ').replace(/\|/g, '\\|');
const isOpen = (row) => row.Status.startsWith('open') || row.Status.startsWith('rejected');

function readTable() {
  if (!fs.existsSync(TABLE)) return [];
  return fs.readFileSync(TABLE, 'utf8').split(/\r?\n/)
    .filter((line) => line.startsWith('| ') && !line.startsWith('| ID ') && !line.startsWith('| ---'))
    .map((line) => {
      const cells = line.slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      return Object.fromEntries(COLUMNS.map((name, i) => [name, cells[i] ?? '']));
    });
}

function writeTable(rows) {
  const line = (cells) => `| ${cells.join(' | ')} |`;
  fs.mkdirSync(ROOT, { recursive: true });
  fs.writeFileSync(TABLE, [
    '# UI review log',
    '',
    'One line per visible change. Status: open, rejected: <reason>, open (was rejected: <reason>) after a fix, or deleted (approved; pictures and page row removed).',
    '',
    line(COLUMNS),
    line(COLUMNS.map(() => '---')),
    ...rows.map((row) => line(COLUMNS.map((name) => cell(row[name])))),
    '',
  ].join('\n'));
}

function pairsOf(id) {
  const files = fs.readdirSync(path.join(ROOT, id)).filter((f) => f.endsWith('.png'));
  const other = { before: 'after', after: 'before' };
  const stray = files.filter((f) => { const m = /^(before|after)-(.+)$/.exec(f); return !m || !files.includes(`${other[m[1]]}-${m[2]}`); });
  const names = files.filter((f) => f.startsWith('before-')).map((f) => f.slice(7, -4));
  if (stray.length) fail(`unpaired or misnamed pictures in ${ROOT}/${id}: ${stray.join(', ')} (want before-<name>.png and after-<name>.png)`);
  if (!names.length) fail(`no picture pairs in ${ROOT}/${id}: add before-<name>.png and after-<name>.png`);
  return names.sort();
}

function writePage(rows) {
  const sections = rows.filter(isOpen).map((row) => {
    const metaFile = path.join(ROOT, row.ID, 'row.json');
    if (!fs.existsSync(metaFile)) return '';
    const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    const figure = (side, name) => {
      const src = `${encodeURIComponent(row.ID)}/${side}-${encodeURIComponent(name)}.png`;
      const label = side === 'before' ? 'Before' : 'After';
      return `<figure><figcaption>${label}</figcaption><button type="button" title="Show full size"><img src="${src}" alt="${label}: ${esc(meta.labels[name] || name)}"></button></figure>`;
    };
    const pairs = meta.pairs.map((name) => `<h3>${esc(meta.labels[name] || name)}</h3><div class="pair">${figure('before', name)}${figure('after', name)}</div>`).join('');
    const rejected = row.Status.startsWith('rejected') ? `<p class="rejected"><b>Rejected:</b> ${esc(row.Status.replace(/^rejected:?\s*/, ''))}</p>` : '';
    return `<section id="${esc(row.ID)}"><h2>${esc(meta.title)} <small>${esc(row.ID)}</small></h2><p><b>Task:</b> ${esc(meta.task)}</p><p><b>Change:</b> ${esc(meta.change)}</p>${rejected}${pairs}</section>`;
  }).filter(Boolean);
  fs.writeFileSync(PAGE, `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>UI review (${sections.length} open)</title>
<style>
body{font:15px system-ui,sans-serif;margin:24px;background:#fafafa;color:#18181b}
section{border-top:1px solid #d4d4d8;padding-top:8px;margin-top:24px}
h2{font-size:21px}h2 small{font-weight:400;color:#71717a}h3{font-size:17px;margin:20px 0 8px}
.rejected{color:#b91c1c}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
figure{margin:0}figcaption{font-weight:600;margin-bottom:8px}
button{all:unset;cursor:zoom-in;display:block}button:focus-visible{outline:2px solid #2563eb}
img{display:block;max-width:100%;border:1px solid #d4d4d8;border-radius:8px}
dialog{border:0;padding:0;margin:0;max-width:none;max-height:none;width:100vw;height:100vh;background:#18181bee;cursor:zoom-out}
dialog img{width:100%;height:100%;object-fit:contain;border:0;border-radius:0}
@media (max-width:900px){.pair{grid-template-columns:1fr}}
</style>
<h1>UI review</h1>
<p>${sections.length ? `${sections.length} change${sections.length === 1 ? '' : 's'} wait${sections.length === 1 ? 's' : ''} for your review. Tell the agent which ones are good, or why one is not. A click on a picture shows it in full size.` : 'Nothing waits for review.'} The history is in REVIEW.md.</p>
${sections.join('\n')}
<dialog><img alt=""></dialog>
<script>
const dialog = document.querySelector("dialog");
for (const button of document.querySelectorAll("figure button")) button.onclick = () => {
  const source = button.querySelector("img");
  Object.assign(dialog.firstElementChild, { src: source.src, alt: source.alt });
  dialog.showModal();
};
dialog.onclick = () => dialog.close();
</script></html>
`);
}

const [command, id, ...rest] = process.argv.slice(2);
if (command !== 'list' && !/^[a-z0-9][a-z0-9-]*$/.test(id || '')) fail('id must be lowercase letters, digits and dashes, for example error-bar-slot');
const rows = readTable();
const row = rows.find((r) => r.ID === id);

if (command === 'add') {
  if (row && !isOpen(row)) fail(`${id} is ${row.Status} already: take a new id`);
  const at = rest.indexOf('--commit');
  const commit = at >= 0 ? rest.splice(at, 2)[1] : undefined;
  const labels = Object.fromEntries(rest.filter((a) => /^[^=\s]+=/.test(a)).map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]));
  const [title, task, change] = rest.filter((a) => !/^[^=\s]+=/.test(a));
  const metaFile = path.join(ROOT, id, 'row.json');
  const old = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : null;
  if (!old && !(title && task && change)) fail('a new entry needs "<title>" "<task>" "<what changed>"');
  if (!fs.existsSync(path.join(ROOT, id))) fail(`put the pictures in ${ROOT}/${id}/ first`);
  const meta = { title: title || old.title, task: task || old.task, change: change || old.change, labels: { ...old?.labels, ...labels }, pairs: pairsOf(id) };
  fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2) + '\n');
  if (row) Object.assign(row, { Change: meta.change, Status: row.Status.startsWith('rejected') ? `open (was ${row.Status})` : row.Status, ...(commit && { Commit: commit }) });
  else rows.push({ ID: id, Change: meta.change, Commit: commit || '-', Created: today(), Status: 'open', Approved: '', Deleted: '' });
  writeTable(rows);
  writePage(rows);
  console.log(`${id}: ${meta.pairs.length} pair(s) on ${path.resolve(PAGE)}`);
} else if (command === 'approve') {
  if (!row || !isOpen(row)) fail(`${id} is not an open entry in ${TABLE}`);
  fs.rmSync(path.join(ROOT, id), { recursive: true, force: true });
  Object.assign(row, { Status: 'deleted', Approved: today(), Deleted: today() });
  writeTable(rows);
  writePage(rows);
  console.log(`${id}: approved, pictures and page row deleted`);
} else if (command === 'reject') {
  const reason = rest.join(' ').trim();
  if (!reason) fail('reject needs a reason');
  if (!row || !isOpen(row)) fail(`${id} is not an open entry in ${TABLE}`);
  row.Status = `rejected: ${reason}`;
  writeTable(rows);
  writePage(rows);
  console.log(`${id}: rejected; fix it, then run add ${id} with the new pictures`);
} else if (command === 'list') {
  const open = rows.filter(isOpen);
  if (open.length) {
    console.log(`${open.length} UI change${open.length === 1 ? '' : 's'} wait${open.length === 1 ? 's' : ''} for your review: ${path.resolve(PAGE)}`);
    for (const r of open) console.log(`- ${r.ID}: ${r.Status === 'open' ? '' : r.Status + ' - '}${r.Change}`);
  }
} else {
  fail('commands: add <id> ["<title>" "<task>" "<what changed>"] [<name>=<label>...] [--commit <sha>], approve <id>, reject <id> "<reason>", list');
}
