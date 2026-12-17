#!/usr/bin/env node
import fs from 'node:fs';
import { apply } from './store.mjs';

const [op, a, b, c, d] = process.argv.slice(2);
// "-" reads the text from stdin, so a diagram or a long text needs no shell quoting
const text = c === '-' ? fs.readFileSync(0, 'utf8').replace(/\r?\n$/, '') : c;
const args = {
  add: { id: a, title: b, detail: c },
  set: { id: a, status: b },
  tag: { id: a, tag: b },
  detail: { id: a, detail: b },
  field: { id: a, name: b, text },
  consults: { n: Number(a) },
  ask: { id: a },
  rm: { id: a },
  prune: {},
  touch: { id: a },
  sub: { id: a, title: b, ref: c, note: d },
  rmsub: { id: a, n: Number(b) },
};
try { apply({ op, ...args[op] }); } catch (e) { console.error(e.message); process.exit(1); }
