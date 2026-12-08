import Phaser from 'phaser';
import { music } from '@/core/music';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { PHASE_COLORS, resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { sfx } from '@/core/sfx';
import { decoder, type RunSnapshot } from '@/ai/decoder';
import type { HazardKind } from '@/ai/fallbacks';
import { hazardNear, parTimeFor } from '@/ai/hazards';
import { DecoderNpc } from '@/entities/DecoderNpc';
import { regionFor } from '@/systems/HintTracker';
import { bus } from '@/core/EventBus';
import { redrawHero, TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { Coin } from '@/entities/Coin';
import type { FirewallBeam } from '@/entities/FirewallBeam';
import type { PacketDrone } from '@/entities/PacketDrone';
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { PhaseManager } from '@/systems/PhaseManager';
import { save } from '@/systems/SaveManager';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, Phase, RunResult } from '@/types';

/** How long after a respawn beams and drones ignore the player, ms. */
const RESPAWN_GRACE_MS = 700;
/** Death animation before the respawn, ms. */
const RESPAWN_DELAY_MS = 650;
/** Freeze-frame on death so the hit reads, ms. */
const HITSTOP_MS = 70;
/** At most one 'flip blocked' explanation per this many ms. */
const DENY_TIP_GAP_MS = 4000;
/** Minimum gap between two H hint requests. */
const ASK_GAP_MS = 2500;

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  beams: Phaser.Physics.Arcade.StaticGroup;
  drones: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
  /** True when restarting after a death: keep timer, deaths, checkpoint. */
  respawn?: boolean;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;
  /** Cipher Phase state for this run of the level. Rebuilt on every restart. */
  phase!: PhaseManager;
  /**
   * Ms of unpaused play since this scene (re)started. Timed hazards run on it,
   * so every respawn replays the same, learnable pattern.
   */
  levelClock = 0;
  /** levelClock at the last stall check (checked about once a second). */
  private lastStallCheck = 0;
  /** Adaptive hints only run in levels that have a Decoder to give them. */
  private hintsEnabled = false;

  private finished = false;
  private nextDenyTipAt = 0;
  private nextAskAt = 0;
  private dying = false;
  private tuning?: TuningPanel;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.platformPrev.clear();
    this.levelClock = 0;
    this.lastStallCheck = 0;
    const respawn = Boolean(data.respawn) && gameState.currentLevelId === def.id;
    if (!respawn) gameState.startLevel(def.id);
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;
    // The Arcade world can outlive a restart; never inherit a death hitstop pause.
    this.physics.resume();

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      checkpoints: this.physics.add.staticGroup(),
      beams: this.physics.add.staticGroup({ runChildUpdate: true }),
      drones: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    // Respawn exactly as the player left the checkpoint, phase included.
    const checkpoint = gameState.checkpoint;
    this.phase = new PhaseManager({
      initial: checkpoint?.phase ?? def.startPhase ?? 'signal',
      blocks: this.level.phaseBlocks,
    });
    this.applyWorldPhase(this.phase.phase);
    music.start(this.phase.phase);

    const spawn = checkpoint ?? this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);
    if (respawn) {
      this.player.grantGrace(this.time.now, RESPAWN_GRACE_MS);
      this.materialize();
    }

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id, phase: this.phase.phase, respawn });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      deaths: gameState.deaths,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();
    this.wakeDecoders(respawn);

    this.events.once('shutdown', () => {
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    this.levelClock += delta;
    gameState.tick(delta);

    if (this.hintsEnabled && this.levelClock - this.lastStallCheck >= 1000) {
      this.lastStallCheck = this.levelClock;
      this.checkStall();
    }

    this.handleFlip(time);
    this.player.update(time, delta);
    this.carryRiders();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.level.phaseGroups.signal);
    this.physics.add.collider(this.player, this.level.phaseGroups.noise);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer('spikes');
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as Checkpoint);
    });

    // Timed and phased hazards only count while live, and never during respawn grace.
    this.physics.add.overlap(
      this.player,
      this.groups.beams,
      () => this.killPlayer('beam'),
      (_p, object) => (object as FirewallBeam).lethal && !this.inGrace(),
    );

    this.physics.add.overlap(
      this.player,
      this.groups.drones,
      () => this.killPlayer('drone'),
      (_p, object) => (object as PacketDrone).isLethal(this.phase.phase) && !this.inGrace(),
    );

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished) this.scene.restart({ levelId: this.levelDef.id });
    });
    this.input.keyboard?.on('keydown-H', () => this.askForHint());
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  /** Cipher Phase: X / Shift flips the whole network between SIGNAL and NOISE. */
  private handleFlip(time: number): void {
    if (!input.consumeFlip()) return;

    const body = this.player.body;
    const result = this.phase.tryFlip(time, {
      x: body.x,
      y: body.y,
      w: body.width,
      h: body.height,
    });

    if (result === 'flipped') {
      const phase = this.phase.phase;
      const color = PHASE_COLORS[phase].hex;
      gameState.flips += 1;
      this.applyWorldPhase(phase);
      bus.emit('phase:changed', { phase });
      sfx.play(phase === 'signal' ? 'flipSignal' : 'flipNoise');
      const cam = this.cameras.main;
      cam.flash(90, (color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff, true);
      // A tiny zoom punch sells the "whole world changed" moment.
      cam.setZoom(1.025);
      this.tweens.add({ targets: cam, zoom: 1, duration: 140, ease: 'Quad.easeOut' });
      this.ring(this.player.x, this.player.y, color);
      this.burst(this.player.x, this.player.y, color, 8);
    } else if (result === 'blocked') {
      bus.emit('phase:denied', { phase: this.phase.phase });
      sfx.play('deny');
      // Explain the buzz, but not on every mash.
      if (time >= this.nextDenyTipAt) {
        this.nextDenyTipAt = time + DENY_TIP_GAP_MS;
        bus.emit('toast', {
          text: 'Flip blocked: a block would appear inside you. Step clear first.',
        });
      }
      this.cameras.main.shake(90, 0.004);
      this.player.setTint(0xff4d6d);
      this.time.delayedCall(120, () => this.player.clearTint());
    }
  }

  /** Make the level, drones and anything phased agree on `phase`. */
  private applyWorldPhase(phase: Phase): void {
    this.level.applyPhase(phase);
    redrawHero(this, phase);
    music.setPhase(phase);
    for (const child of this.groups.drones.getChildren()) {
      (child as PacketDrone).applyPhase(phase);
    }
  }

  private inGrace(): boolean {
    return this.player.isInvulnerable(this.time.now);
  }

  private handleCheckpoint(checkpoint: Checkpoint): void {
    const isNew = gameState.setCheckpoint({
      id: checkpoint.id,
      x: checkpoint.spawnX,
      y: checkpoint.spawnY,
      phase: this.phase.phase,
    });
    if (!isNew) return;
    sfx.play('checkpoint');
    checkpoint.light();
    this.burst(checkpoint.x, checkpoint.y - 36, 0x7ef2d0, 12);
    bus.emit('checkpoint:reached', { x: checkpoint.spawnX, y: checkpoint.spawnY });
    bus.emit('toast', {
      text: `Relay synced. You will return here in ${PHASE_COLORS[this.phase.phase].label}.`,
    });
  }

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.collect(coin.id, coin.points);
    if (coin.secret) {
      this.burst(coin.x, coin.y, PHASE_COLORS.signal.hex, 10);
      this.burst(coin.x, coin.y, PHASE_COLORS.noise.hex, 10);
      this.cameras.main.flash(120, 255, 255, 255, true);
      sfx.play('secret');
      bus.emit('toast', { text: 'SECRET SHARD DECRYPTED  +100' });
      return;
    }
    sfx.play('shard');
    this.burst(coin.x, coin.y, 0x7ef2d0, 6);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      gameState.addScore(enemy.points);
      this.burst(enemy.x, enemy.y, 0x9a6cff, 8);
      this.cameras.main.shake(70, 0.0035);
      return;
    }

    // One hit is a death: you respawn at the last relay, no lives to lose.
    if (this.inGrace()) return;
    this.killPlayer();
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(cause: HazardKind = 'none'): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    gameState.addDeath();
    sfx.play('death');
    this.considerDeathHint(cause);

    // Hitstop: freeze physics for a beat so the hit reads, then play the death.
    this.physics.pause();
    this.glitchBurst(this.player.x, this.player.y);
    this.time.delayedCall(HITSTOP_MS, () => {
      this.physics.resume();
      this.player.kill();
      this.cameras.main.shake(160, 0.008);
    });

    this.time.delayedCall(RESPAWN_DELAY_MS, () => {
      this.scene.restart({ levelId: this.levelDef.id, respawn: true });
    });
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    const timeMs = Math.round(gameState.elapsedMs);
    const secrets = gameState.levelSecrets;
    const best = save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
      timeMs,
      deaths: gameState.deaths,
      secrets,
    });
    const result: RunResult = {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      deaths: gameState.deaths,
      timeMs,
      secrets,
      secretsTotal: (this.levelDef.objects ?? []).filter((o) => o.type === 'shard.secret').length,
      ...best,
    };
    gameState.completeLevel();
    sfx.play('win');

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', result);

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => {
      this.scene.stop(SCENES.HUD);
      this.scene.start(SCENES.RESULT, result);
    });
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  /* -------------------------------------------------- AI Decoder + hints */

  private snapshot(): RunSnapshot {
    const objects = this.levelDef.objects ?? [];
    return {
      levelId: this.levelDef.id,
      levelName: this.levelDef.name,
      deaths: gameState.deaths,
      elapsedMs: gameState.elapsedMs,
      shards: gameState.levelCoins,
      totalShards: objects.filter((o) => o.type === 'coin' || o.type === 'shard.secret').length,
      flips: gameState.flips,
      parMs: parTimeFor(this.levelDef),
    };
  }

  /**
   * Give each Decoder lines for the current situation right away, and ask the
   * AI for better ones in the background. Never awaited.
   */
  private wakeDecoders(respawn: boolean): void {
    const decoders = this.groups.npcs
      .getChildren()
      .filter((child): child is DecoderNpc => child instanceof DecoderNpc);
    this.hintsEnabled = decoders.length > 0;

    for (const npc of decoders) {
      const lines = decoder.dialogue(
        this.snapshot(),
        (fresh) => {
          npc.setLines(fresh);
          npc.talk(this.time.now);
        },
        () => npc.active,
        npc.authored,
        `${Math.floor(npc.x / GAME.TILE_SIZE)},${Math.floor(npc.y / GAME.TILE_SIZE)}`,
      );
      npc.setLines(lines);
      this.time.delayedCall(900, () => {
        if (npc.active) npc.talk(this.time.now);
      });
    }

    // A hint earned by the last death is shown once the new HUD is up.
    const pending = gameState.pendingHint;
    if (respawn && pending) {
      gameState.pendingHint = undefined;
      this.time.delayedCall(450, () => this.showHint(pending));
    }
  }

  /**
   * True while this scene still shows the same attempt the hint was made for.
   * `R` restarts reuse this scene object, so the level id alone is not enough.
   */
  private hintStillRelevant(levelId: string): () => boolean {
    const attempt = gameState.attempt;
    return () =>
      this.sys.isActive() && gameState.currentLevelId === levelId && gameState.attempt === attempt;
  }

  private considerDeathHint(cause: HazardKind): void {
    if (!this.hintsEnabled) return;
    const event = gameState.hints.recordDeath(
      regionFor(Math.floor(this.player.x / GAME.TILE_SIZE)),
    );
    if (!event) return;
    gameState.pendingHint = decoder.hint(
      this.snapshot(),
      cause,
      'deaths',
      (text) => this.showHint(text),
      this.hintStillRelevant(this.levelDef.id),
    );
  }

  /**
   * H: ask the Decoder for a hint about the hazard nearest the player. The
   * built-in hint shows at once; an AI-written one replaces it if it arrives.
   */
  private askForHint(): void {
    if (this.finished || this.dying) return;
    if (!this.hintsEnabled) {
      bus.emit('toast', { text: 'No Decoder in this node yet. Hints start in The Toolkit.' });
      return;
    }
    if (this.time.now < this.nextAskAt) return;
    this.nextAskAt = this.time.now + ASK_GAP_MS;
    const tileX = Math.floor(this.player.x / GAME.TILE_SIZE);
    const tileY = Math.floor(this.player.y / GAME.TILE_SIZE);
    const text = decoder.hint(
      this.snapshot(),
      hazardNear(this.levelDef, tileX, tileY),
      'asked',
      (fresh) => this.showHint(fresh),
      this.hintStillRelevant(this.levelDef.id),
    );
    this.showHint(text);
  }

  private checkStall(): void {
    const tileX = Math.floor(this.player.x / GAME.TILE_SIZE);
    const tileY = Math.floor(this.player.y / GAME.TILE_SIZE);
    // Rightward and upward both count as progress (the Root Access shaft climbs).
    const score = tileX + (this.level.heightTiles - tileY);
    const event = gameState.hints.progress(score, regionFor(tileX), gameState.elapsedMs);
    if (!event) return;
    const hazard = hazardNear(this.levelDef, tileX, tileY);
    const text = decoder.hint(
      this.snapshot(),
      hazard,
      'stalled',
      (fresh) => this.showHint(fresh),
      this.hintStillRelevant(this.levelDef.id),
    );
    this.showHint(text);
  }

  private showHint(text: string): void {
    bus.emit('toast', { text: `◆ DECODER  ${text}` });
  }

  /** Respawn: the player assembles from a thin line instead of popping in. */
  private materialize(): void {
    const player = this.player;
    player.setScale(1.6, 0.05).setAlpha(0.2);
    this.tweens.add({
      targets: player,
      scaleX: 1,
      scaleY: 1,
      alpha: 1,
      duration: 220,
      ease: 'Back.easeOut',
    });
    this.burst(player.x, player.y, PHASE_COLORS[this.phase.phase].hex, 6);
  }

  /** Death: cyan/magenta static and a few horizontal tear lines. */
  private glitchBurst(x: number, y: number): void {
    this.burst(x, y, PHASE_COLORS.signal.hex, 8);
    this.burst(x, y, PHASE_COLORS.noise.hex, 8);
    this.burst(x, y, 0xffffff, 4);
    for (let i = 0; i < 6; i++) {
      const bar = this.add
        .rectangle(
          x + Phaser.Math.Between(-30, 30),
          y + Phaser.Math.Between(-24, 24),
          Phaser.Math.Between(24, 70),
          Phaser.Math.Between(2, 5),
          i % 2 === 0 ? PHASE_COLORS.signal.hex : PHASE_COLORS.noise.hex,
          0.9,
        )
        .setDepth(DEPTH.effects);
      this.tweens.add({
        targets: bar,
        x: bar.x + Phaser.Math.Between(-40, 40),
        alpha: 0,
        duration: 260 + i * 30,
        onComplete: () => bar.destroy(),
      });
    }
  }

  /** Flip shockwave: an expanding ring in the new phase's colour. */
  private ring(x: number, y: number, color: number): void {
    const ring = this.add.circle(x, y, 10).setStrokeStyle(3, color, 0.9).setDepth(DEPTH.effects);
    this.tweens.add({
      targets: ring,
      scale: 6,
      alpha: 0,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
