import { registerEntity } from '@/core/Registry';
import { Coin, SecretShard } from '@/entities/Coin';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { Walker } from '@/entities/enemies/Walker';
import { Checkpoint } from '@/entities/Checkpoint';
import { PromptZone } from '@/entities/PromptZone';
import { DecoderNpc } from '@/entities/DecoderNpc';
import { FirewallBeam } from '@/entities/FirewallBeam';
import { PacketDrone } from '@/entities/PacketDrone';
import { beamTiming } from '@/systems/beamTiming';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR GAME LIVES HERE                                            │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * Every object in a level JSON is created by a factory registered below.
 * `"type": "coin"` in JSON -> the coin factory -> `new Coin(...)`.
 *
 * The built-ins are registered first. Add your own in the PARTICIPANT ZONE.
 *
 * The factory receives pixel coordinates (the level loader has already
 * converted the tile position for you).
 */

/* ------------------------------------------------------------ built-ins */

// Pickups already collected this attempt stay gone after a respawn.
registerEntity('coin', (scene, spec) =>
  gameState.hasCollected(Coin.idFor(spec.x, spec.y)) ? null : new Coin(scene, spec.x, spec.y),
);

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    // Optional: `"texture": "npc-smith"` in level JSON after preloading
    // `assets/npc-smith.png`. See docs/CHARACTERS.md.
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ------------------------------------------------- PARTICIPANT ZONE ___ */

/* Corrupted Signal: see docs/LEVEL_FORMAT.md for every field. */

registerEntity('shard.secret', (scene, spec) =>
  gameState.hasCollected(Coin.secretIdFor(spec.x, spec.y))
    ? null
    : new SecretShard(scene, spec.x, spec.y),
);

// The AI Decoder. `lines` are the authored fallback; see src/ai/decoder.ts.
registerEntity(
  'npc.decoder',
  (scene, spec) =>
    new DecoderNpc(scene, spec.x, spec.y, Array.isArray(spec.lines) ? spec.lines.map(String) : []),
);

registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));

// A one-time tip shown when the player reaches a spot. See entities/PromptZone.ts.
registerEntity(
  'trigger.prompt',
  (scene, spec) =>
    new PromptZone(
      scene,
      spec.x,
      spec.y,
      String(spec.text ?? ''),
      Number(spec.w ?? 1),
      Number(spec.h ?? 5),
    ),
);

registerEntity('hazard.firewall', (scene, spec) => {
  return new FirewallBeam(scene, spec.x, spec.y, {
    dir: spec.dir === 'v' ? 'v' : 'h',
    length: Number(spec.length ?? 3),
    // Assist mode (Pause menu) keeps beams off and warning 1.5x longer.
    timing: beamTiming(spec, save.settings.assist ? 1.5 : 1),
  });
});

registerEntity('enemy.drone', (scene, spec) => {
  return new PacketDrone(scene, spec.x, spec.y, {
    phase: spec.phase === 'noise' ? 'noise' : 'signal',
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 90),
  });
});

// TODO(workshop): register your NPC here (challenge 1).
// TODO(workshop): register your enemy here (challenge 2).
// TODO(workshop): register your collectible here (challenge 6).
//
// One line each. The walkthroughs are in docs/CHALLENGES.md.
//
// Pattern:
//   import { MyThing } from '@/entities/MyThing';
//   registerEntity('my.thing', (scene, spec) => new MyThing(scene, spec.x, spec.y));

/**
 * A second NPC type. Copy this pattern for your own characters.
 *
 *   import { Npc } from '@/entities/Npc';
 *
 *   registerEntity('npc.smith', (scene, spec) =>
 *     new Npc(scene, spec.x, spec.y, {
 *       name: 'Smith',
 *       lines: ['I fix things.', 'Mostly things I broke.'],
 *     }),
 *   );
 *
 * Then in any level JSON:
 *
 *   { "type": "npc.smith", "x": 12, "y": 13 }
 */

/**
 * Your first enemy. Copy `Walker` (src/entities/enemies/Walker.ts) to a new
 * file, change how it moves, then register it here.
 *
 *   import { MySlime } from '@/entities/enemies/MySlime';
 *   registerEntity('enemy.slime', (scene, spec) => new MySlime(scene, spec.x, spec.y));
 */

// Nothing else needed: importing this file runs the registrations.
