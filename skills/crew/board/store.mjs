import fs from 'node:fs';
import { parseRef } from './refs.mjs';

export const STATUSES = ['backlog', 'progress', 'review', 'done', 'issues'];
const file = '.crew/board.json';
// what, where, why and effect answer the questions of a reader; the diagram is an SVG or plain text
const FIELD_LIMITS = { issue: 600, what: 600, where: 600, why: 600, effect: 600, diagram: 8000 };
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
      if (a.status === 'issues' && !String(task.issue ?? '').trim()) fail('a card in issues needs its reason first: field <id> issue <text>');
      if (a.status !== 'issues') delete task.issue; // the reason belongs to the issue
      task.status = a.status;
    },
    tag: () => { need().tag = a.tag || ''; },
    detail: () => { need().detail = a.detail || ''; },
    field: () => {
      need();
      if (!Object.hasOwn(FIELD_LIMITS, a.name)) fail('field: ' + Object.keys(FIELD_LIMITS).join('|'));
      const text = a.text || '';
      if (text.length > FIELD_LIMITS[a.name]) fail(`too long: ${a.name} (max ${FIELD_LIMITS[a.name]})`);
      if (a.name === 'issue' && task.status === 'issues' && !text.trim()) fail('a card in issues keeps its reason: set another status first');
      task[a.name] = text;
    },
    consults: () => {
      if (!Number.isInteger(a.n) || a.n < 0) fail('consults: a whole number, 0 or more');
      board.consults = a.n;
    },
    ask: () => {
      need();
      task.asks = (task.asks || 0) + 1;
      board.consults = (board.consults || 0) + 1;
    },
    touch: () => { // heartbeat: only the update times change
      if (!existed) fail('no board file: add a card first');
      if (a.id) need();
    },
    sub: () => { // a small task of a card: title, optional file:lines, optional note
      const t = need();
      const title = String(a.title ?? '').trim(), note = String(a.note ?? '');
      if (!title || title.length > 200) fail('usage: sub <id> <title> [file:lines] [note] (title up to 200 characters)');
      if (a.ref && !parseRef(a.ref)) fail('ref must look like path/file.ext:12 or path/file.ext:12-20');
      if (note.length > 600) fail('note: 600 characters at most');
      t.subtasks ??= [];
      if (t.subtasks.length >= 50) fail('50 small tasks at most');
      t.subtasks.push({ title, ...(a.ref ? { ref: String(a.ref).trim() } : {}), ...(note ? { note } : {}) });
    },
    rmsub: () => {
      const t = need(), n = a.n;
      if (!Number.isInteger(n) || n < 1 || n > (t.subtasks?.length ?? 0)) fail('no such small task');
      t.subtasks.splice(n - 1, 1);
      if (!t.subtasks.length) delete t.subtasks;
    },
    rm: () => {
      if (a.onlyDone && task?.status !== 'done') fail('only a finished task can be deleted'); need(); board.tasks = board.tasks.filter((t) => t !== task); },
    prune: () => { board.tasks = board.tasks.filter((t) => t.status !== 'done'); },
  };
  (Object.hasOwn(ops, op) ? ops[op] : () => fail('usage: add|set|tag|detail|field|sub|rmsub|consults|ask|rm|prune|touch'))();

  const now = Date.now();
  const card = a.id && board.tasks.find((t) => t.id === a.id);
  if (card) {
    card.updated = now;
    if (op === 'set' && a.status === 'progress' && before !== 'progress') card.since = now;
  }
  board.updated = now;
  fs.mkdirSync('.crew', { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(board));
  renameRetry(tmp, file);
}
