import fs from 'node:fs';

export const STATUSES = ['backlog', 'progress', 'review', 'done', 'issues'];
const file = '.crew/board.json';
// the limit lives in .crew/state.md STATE, "consult limit N"; 5 when absent
const stateLimit = () => {
  try {
    const hit = /^STATE:.*\bconsult limit (\d|none)\b/m.exec(fs.readFileSync('.crew/state.md', 'utf8'));
    if (hit?.[1] === 'none') return 'none';
    return hit ? Math.min(Math.max(Number(hit[1]), 1), 5) : 5;
  } catch { return 5; }
};
// what, where, why and effect answer the questions of a reader; the diagram is an SVG or plain text
const FIELD_LIMITS = { what: 600, where: 600, why: 600, effect: 600, diagram: 8000 };
const fail = (m) => { throw new Error(m); };

// Windows refuses a rename while the server has the file open for reading
const renameRetry = (from, to) => {
  for (let i = 0; ; i++) {
    try { return fs.renameSync(from, to); } catch (e) {
      if (i >= 8 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
  }
};

export function apply({ op, ...a }) {
  let board = { tasks: [], consults: 0 }, existed = true;
  try { board = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') fail('board.json unreadable: ' + e.message); existed = false; }
  const task = board.tasks.find((t) => t.id === a.id);
  const before = task?.status;
  const need = () => task || fail('unknown id: ' + a.id);
  const ops = {
    add: () => {
      if (!a.id || !a.title) fail('usage: add <id> <title> [detail]');
      if (task) fail('id exists: ' + a.id);
      board.tasks.push({ id: a.id, title: a.title, detail: a.detail || '', status: 'backlog', tag: '' });
    },
    set: () => {
      need();
      if (!STATUSES.includes(a.status)) fail('status: ' + STATUSES.join('|'));
      task.status = a.status;
    },
    tag: () => { need().tag = a.tag || ''; },
    detail: () => { need().detail = a.detail || ''; },
    field: () => {
      need();
      if (!Object.hasOwn(FIELD_LIMITS, a.name)) fail('field: ' + Object.keys(FIELD_LIMITS).join('|'));
      const text = a.text || '';
      if (text.length > FIELD_LIMITS[a.name]) fail(`too long: ${a.name} (max ${FIELD_LIMITS[a.name]})`);
      task[a.name] = text;
    },
    consults: () => {
      if (!Number.isInteger(a.n) || a.n < 0 || (stateLimit() !== 'none' && a.n > stateLimit())) fail(`consults: 0-${stateLimit()}`);
      board.consults = a.n;
    },
    ask: () => {
      need();
      if (stateLimit() !== 'none' && (board.consults || 0) >= stateLimit()) fail(`advisor cap: ${stateLimit()} questions in total`);
      task.asks = (task.asks || 0) + 1;
      board.consults = (board.consults || 0) + 1;
    },
    touch: () => { // heartbeat: only the update times change
      if (!existed) fail('no board file: add a card first');
      if (a.id) need();
    },
    rm: () => { need(); board.tasks = board.tasks.filter((t) => t !== task); },
    prune: () => { board.tasks = board.tasks.filter((t) => t.status !== 'done'); },
  };
  (Object.hasOwn(ops, op) ? ops[op] : () => fail('usage: add|set|tag|detail|field|consults|ask|rm|prune|touch'))();

  const now = Date.now();
  const card = a.id && board.tasks.find((t) => t.id === a.id);
  if (card) {
    card.updated = now;
    if (op === 'set' && a.status === 'progress' && before !== 'progress') card.since = now;
  }
  board.limit = stateLimit();
  board.updated = now;
  fs.mkdirSync('.crew', { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(board));
  renameRetry(tmp, file);
}
