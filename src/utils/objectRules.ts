import { kindForChar } from '../data/legend';
import type { LevelDef } from '../types';

/**
 * Extra checks for object types whose fields matter for fairness or safety.
 * Each rule returns error messages; an empty array means the object is fine.
 *
 * Only the known Corrupted Signal types have rules. Every other type is
 * passed through, exactly as before.
 */
type ObjectRule = (object: Record<string, unknown>, level: LevelDef) => string[];

function isNum(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** `field` is either absent or a finite number >= min. */
function optionalNumber(
  object: Record<string, unknown>,
  field: string,
  min: number,
  errors: string[],
): void {
  const value = object[field];
  if (value === undefined) return;
  if (!isNum(value) || value < min) errors.push(`\`${field}\` must be a number >= ${min}`);
}

const firewall: ObjectRule = (object) => {
  const errors: string[] = [];
  if (object.dir !== undefined && object.dir !== 'h' && object.dir !== 'v') {
    errors.push('`dir` must be "h" or "v"');
  }
  const length = object.length;
  if (length !== undefined && (!isNum(length) || !Number.isInteger(length) || length < 1)) {
    errors.push('`length` must be a whole number of tiles >= 1');
  }
  optionalNumber(object, 'onMs', 100, errors);
  optionalNumber(object, 'offMs', 100, errors);
  optionalNumber(object, 'warnMs', 0, errors);
  if (object.offsetMs !== undefined && !isNum(object.offsetMs)) {
    errors.push('`offsetMs` must be a number');
  }
  if (isNum(object.warnMs) && isNum(object.offMs) && object.warnMs > object.offMs) {
    errors.push('`warnMs` must not be longer than `offMs` (the warning happens while off)');
  }
  return errors;
};

const drone: ObjectRule = (object) => {
  const errors: string[] = [];
  if (object.phase !== 'signal' && object.phase !== 'noise') {
    errors.push('`phase` must be "signal" or "noise"');
  }
  for (const field of ['dx', 'dy']) {
    if (object[field] !== undefined && !isNum(object[field])) {
      errors.push(`\`${field}\` must be a number of tiles`);
    }
  }
  optionalNumber(object, 'speed', 10, errors);
  return errors;
};

const checkpoint: ObjectRule = (object, level) => {
  const x = Math.floor(object.x as number);
  const y = Math.floor(object.y as number);
  const char = level.map[y]?.[x];
  if (char === undefined) return []; // out-of-bounds is already a warning
  const kind = kindForChar(level, char);
  // A checkpoint in a phase block could respawn the player inside a wall.
  return kind === null ? [] : [`must stand on an empty tile, not "${kind}"`];
};

const prompt: ObjectRule = (object) => {
  const errors: string[] = [];
  const text = object.text;
  if (typeof text !== 'string' || text.trim().length === 0) {
    errors.push('needs a non-empty `text`');
  } else if (text.length > PROMPT_TEXT_MAX) {
    errors.push(`\`text\` must be at most ${PROMPT_TEXT_MAX} characters`);
  }
  optionalNumber(object, 'w', 1, errors);
  optionalNumber(object, 'h', 1, errors);
  return errors;
};

/** Longest `trigger.prompt` text, so it fits the HUD toast on one or two lines. */
export const PROMPT_TEXT_MAX = 90;

export const OBJECT_RULES: Record<string, ObjectRule> = {
  'hazard.firewall': firewall,
  'enemy.drone': drone,
  checkpoint,
  'trigger.prompt': prompt,
};
