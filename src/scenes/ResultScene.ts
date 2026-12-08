import Phaser from 'phaser';
import { music } from '@/core/music';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { UI, addScanlines, glitchText } from '@/ui/style';
import { formatTime } from '@/utils/math';
import type { RunResult } from '@/types';

/** End-of-level screen. There is no game over: deaths are counted instead. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    music.stop();
    this.result = data;
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);
    const cx = GAME.WIDTH / 2;

    createBackground(this, resolveTheme('network'), GAME.WIDTH);
    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.6).setOrigin(0);

    glitchText(this, cx, 92, 'UPLINK ESTABLISHED', { size: 46, intensity: 0.6 });
    this.add
      .text(cx, 140, `NODE ${data.levelId} · ${level?.name ?? ''}`, {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        color: UI.accentCss,
      })
      .setOrigin(0.5);

    // Stat rows: label, value, and a NEW BEST tag where earned.
    const rows: Array<[string, string, boolean]> = [
      ['TIME', formatTime(data.timeMs), data.newBestTime],
      ['DEATHS', String(data.deaths), data.newFewestDeaths],
      ['SHARDS', String(data.coins), false],
      ['SCORE', String(data.score), false],
    ];
    if (data.secretsTotal > 0) {
      rows.push(['SECRET', data.secrets > 0 ? 'DECRYPTED ✦' : 'still hidden…', false]);
    }

    const panelTop = 172;
    const rowH = 30;
    this.add
      .rectangle(
        cx,
        panelTop + (rows.length * rowH) / 2 + 4,
        420,
        rows.length * rowH + 24,
        UI.panel,
        0.92,
      )
      .setStrokeStyle(2, UI.edge, 1);

    rows.forEach(([label, value, isBest], i) => {
      const y = panelTop + 16 + i * rowH;
      this.add
        .text(cx - 180, y, label, { fontFamily: GAME.MONO, fontSize: '15px', color: UI.dim })
        .setOrigin(0, 0.5);
      const valueText = this.add
        .text(cx + 60, y, value, {
          fontFamily: GAME.MONO,
          fontSize: '17px',
          color: label === 'SECRET' && data.secrets > 0 ? UI.noise.css : UI.text,
        })
        .setOrigin(1, 0.5);
      if (isBest) {
        const tag = this.add
          .text(cx + 76, y, 'NEW BEST', {
            fontFamily: GAME.MONO,
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#0b1220',
            backgroundColor: UI.accentCss,
            padding: { x: 6, y: 2 },
          })
          .setOrigin(0, 0.5);
        this.tweens.add({
          targets: [tag, valueText],
          alpha: 0.4,
          duration: 400,
          yoyo: true,
          repeat: 3,
        });
      }
    });

    if (best?.timeMs !== undefined) {
      this.add
        .text(
          cx,
          panelTop + rows.length * rowH + 34,
          `node record  ${formatTime(best.timeMs)}  ·  fewest deaths ${best.deaths ?? 0}`,
          { fontFamily: GAME.MONO, fontSize: '12px', color: UI.dim },
        )
        .setOrigin(0.5);
    }

    const buttonY = GAME.HEIGHT - 112;
    if (next) {
      new Button(this, cx - 130, buttonY, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, cx + 130, buttonY, 'Retry node', { onClick: () => this.retry() });
    } else {
      new Button(this, cx - 130, buttonY, 'Level select', {
        primary: true,
        onClick: () => this.toSelect(),
      });
      new Button(this, cx + 130, buttonY, 'Retry node', { onClick: () => this.retry() });
    }

    if (!next) {
      this.add
        .text(cx, buttonY + 48, endingLine(data), {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: UI.accentCss,
        })
        .setOrigin(0.5);
    }

    this.add
      .text(
        cx,
        GAME.HEIGHT - 26,
        next
          ? 'ENTER  next      R  retry      ESC  level select'
          : 'ENTER / ESC  level select      R  retry',
        { fontFamily: GAME.MONO, fontSize: '12px', color: UI.dim },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    addScanlines(this);

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (next) this.startNext(next.id);
      else this.toSelect();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}

/** The last level's closing line: a quiet nudge if the secret is still out there. */
export function endingLine(data: RunResult): string {
  if (data.secretsTotal > 0 && data.secrets >= data.secretsTotal) {
    return 'ROOT ACCESS GRANTED. Hidden shard recovered: full signal restored. Thanks for playing.';
  }
  if (data.secretsTotal > 0) {
    return 'ROOT ACCESS GRANTED. The network is clean, but one shard is still out there.';
  }
  return 'ROOT ACCESS GRANTED. The network is clean. Thanks for playing.';
}
