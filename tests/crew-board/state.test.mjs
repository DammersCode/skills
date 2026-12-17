import { describe, expect, it } from 'vitest';
import { STALE_MS, boardState } from '../../skills/crew-board/board/state.mjs';

const MIN = 60 * 1000;
const now = 1_000_000_000_000;
const card = (status, tag = '') => ({ id: status + tag, title: 't', detail: '', status, tag });
const at = (minutesAgo) => now - minutesAgo * MIN;

describe('board state', () => {
  it('keeps a running agent card out of stale after 30 minutes without a write', () => {
    expect(boardState({ tasks: [card('progress', 'agent')], updated: at(30), now })).toBe('working');
  });

  it('turns a progress card without the agent tag stale after 10 minutes', () => {
    expect(boardState({ tasks: [card('progress')], updated: at(11), now })).toBe('stale');
    expect(boardState({ tasks: [card('progress', 'sidecar')], updated: at(11), now })).toBe('stale');
  });

  it('is not stale before the limit', () => {
    expect(boardState({ tasks: [card('progress')], updated: at(9), now })).toBe('working');
  });

  it('needs the agent card to be in progress', () => {
    expect(boardState({ tasks: [card('review', 'agent')], updated: at(30), now })).toBe('stale');
  });

  it('is idle when everything is done, however old', () => {
    expect(boardState({ tasks: [card('done'), card('done')], updated: at(120), now })).toBe('idle');
  });

  it('is stale for an open backlog that nobody touches', () => {
    expect(boardState({ tasks: [card('backlog')], updated: at(15), now })).toBe('stale');
  });

  it('is offline when the server cannot be reached, before anything else', () => {
    expect(boardState({ tasks: [card('progress', 'agent')], updated: at(1), offline: true, now })).toBe('offline');
  });

  it('counts a card with issues as work', () => {
    expect(boardState({ tasks: [card('issues')], updated: at(1), now })).toBe('working');
  });

  it('is idle with no tasks and has no age without data', () => {
    expect(boardState({ tasks: [], updated: 0, now })).toBe('idle');
    expect(boardState({ tasks: [card('progress')], updated: 0, now })).toBe('working');
  });

  it('takes the limit from the caller', () => {
    expect(boardState({ tasks: [card('progress')], updated: now - 4000, now, staleMs: 3000 })).toBe('stale');
    expect(boardState({ tasks: [card('progress', 'agent')], updated: now - 4000, now, staleMs: 3000 })).toBe('working');
    expect(STALE_MS).toBe(10 * MIN);
  });
});
