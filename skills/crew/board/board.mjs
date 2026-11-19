#!/usr/bin/env node
import { apply } from './store.mjs';

const [op, a, b, c] = process.argv.slice(2);
const args = {
  add: { id: a, title: b, detail: c },
  set: { id: a, status: b },
  tag: { id: a, tag: b },
  detail: { id: a, detail: b },
  consults: { n: Number(a) },
  ask: { id: a },
  rm: { id: a },
  prune: {},
  touch: { id: a },
};
try { apply({ op, ...args[op] }); } catch (e) { console.error(e.message); process.exit(1); }
