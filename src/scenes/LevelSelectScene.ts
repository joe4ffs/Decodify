import Phaser from 'phaser';
import { music } from '@/core/music';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { sfx } from '@/core/sfx';
import { UI, addScanlines, glitchText } from '@/ui/style';
import { formatTime } from '@/utils/math';
import { createBackground } from '@/core/background';
import { WORLDS, type World } from '@/levels/worlds';
import { save } from '@/systems/SaveManager';
import { gameState } from '@/systems/GameState';
import type { LevelDef } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

/**
 * Level select. Shows every level in the world, greys out locked ones, and
 * starts the chosen level. Progression is read from the save file.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    music.stop();
    // Fields survive `scene.restart()` (the U shortcut restarts this scene), so
    // reset them here or stale, still-"locked" cards from before the unlock
    // shadow the new ones.
    this.cards = [];
    this.selected = 0;

    createBackground(this, resolveTheme('network'), GAME.WIDTH);

    glitchText(this, GAME.WIDTH / 2, 50, 'SELECT A NODE', { size: 38, intensity: 0.5 });
    this.add
      .text(GAME.WIDTH / 2, 88, 'Clear a node to open the next one', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: UI.dim,
      })
      .setOrigin(0.5);

    WORLDS.forEach((world, worldIndex) => {
      const top = 126 + worldIndex * 178;
      this.add
        .text(GAME.WIDTH / 2, top, `WORLD ${world.id} · ${world.name.toUpperCase()}`, {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: world.id === 1 ? UI.dim : UI.accentCss,
        })
        .setOrigin(0.5);
      world.levels.forEach((level, localIndex) => {
        this.createCard(world, level, localIndex, top + 82);
      });
    });

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 30,
        '← →  select     ENTER  play     1-9  quick play     U  unlock all     M  mute     ESC  back',
        { fontFamily: GAME.MONO, fontSize: '12px', color: UI.dim },
      )
      .setOrigin(0.5);

    addScanlines(this);

    // Start on the next level to play: the first open one not cleared yet.
    const next = this.cards.findIndex((card) => !card.locked && !save.bestFor(card.level.id));
    this.select(next >= 0 ? next : 0);

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-ENTER', () => this.startSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.startSelected());
    this.input.keyboard?.on('keydown-U', () => {
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });
  }

  private createCard(world: World, level: LevelDef, localIndex: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const width = 204;
    const height = 124;
    const gap = 24;
    const total = world.levels.length * width + (world.levels.length - 1) * gap;
    const x = GAME.WIDTH / 2 - total / 2 + width / 2 + localIndex * (width + gap);

    const frame = this.add.rectangle(0, 0, width, height, UI.panel, 0.94).setOrigin(0.5);
    frame.setStrokeStyle(2, UI.edge, 1);

    const number = this.add
      .text(-width / 2 + 10, -height / 2 + 8, `NODE ${level.id}`, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: UI.dim,
      })
      .setOrigin(0, 0);

    const secretsTotal = (level.objects ?? []).filter((o) => o.type === 'shard.secret').length;
    const best = save.bestFor(level.id);
    const secretMark = this.add
      .text(
        width / 2 - 10,
        -height / 2 + 7,
        secretsTotal > 0 ? `✦ ${best?.secrets ?? 0}/${secretsTotal}` : '',
        {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          color: (best?.secrets ?? 0) > 0 ? UI.noise.css : UI.dim,
        },
      )
      .setOrigin(1, 0);

    const name = this.add
      .text(0, -16, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: unlocked ? UI.text : '#55657d',
        align: 'center',
        wordWrap: { width: width - 24 },
      })
      .setOrigin(0.5);

    const statsLine =
      best?.timeMs !== undefined
        ? `best ${formatTime(best.timeMs)}  ·  ✖ ${best.deaths ?? 0}`
        : best
          ? `best ${best.coins} shards`
          : 'not cleared yet';
    const stats = this.add
      .text(0, 14, statsLine, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: best ? UI.accentCss : UI.dim,
        align: 'center',
      })
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 18, unlocked ? '[ PLAY ]' : '[ LOCKED ]', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        fontStyle: 'bold',
        color: unlocked ? UI.accentCss : UI.danger,
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [frame, number, secretMark, name, stats, badge]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(active ? 3 : 2, active ? UI.accent : UI.edge, 1);
      card.frame.setFillStyle(active ? UI.panelHi : UI.panel, 0.94);
      card.container.setScale(active ? 1.04 : 1);
    });
  }

  private move(delta: number): void {
    sfx.play('blip');
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      sfx.play('deny');
      this.cameras.main.shake(120, 0.004);
      return;
    }
    sfx.play('blip');

    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
