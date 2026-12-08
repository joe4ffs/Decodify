import { describe, expect, it } from 'vitest';
import { touchText } from '../../src/ui/touchText';
import { allLevels } from '../../src/levels/worlds';

describe('touchText', () => {
  it('rewrites keyboard instructions for touch players', () => {
    expect(touchText('Move with A / D or the arrow keys. Jump with Space.')).toBe(
      'Move with the ◀ ▶ buttons. Jump with ⤒.',
    );
    expect(touchText('Press X or Shift to flip the network.')).toBe(
      'Press the ⇄ button to flip the network.',
    );
  });

  it('leaves text without key names alone', () => {
    expect(touchText('Firewalls flicker amber before they fire.')).toBe(
      'Firewalls flicker amber before they fire.',
    );
  });

  it('no shipped level hint keeps a keyboard-only instruction on touch', () => {
    for (const level of allLevels()) {
      const text = touchText(level.hint ?? '');
      expect(text, level.id).not.toMatch(/\bA \/ D\b|\bX or Shift\b|with Space/);
    }
  });
});
