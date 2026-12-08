import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { PHASE_COLORS } from '@/config/theme';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';
import { formatTime } from '@/utils/math';
import { aiStatus, type AiStatus } from '@/ai/status';
import { isTouchDevice, touchText } from '@/ui/touchText';
import type { Phase } from '@/types';

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus rather than reaching into GameScene. That keeps
 * the HUD replaceable: delete this file and the game still runs.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private deathsText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private phaseText!: Phaser.GameObjects.Text;
  private aiText!: Phaser.GameObjects.Text;
  /** Full-screen colour wash on a flip. */
  private tint!: Phaser.GameObjects.Rectangle;
  /** Red frame when a flip is refused. */
  private denyFrame!: Phaser.GameObjects.Rectangle;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string; phase?: Phase; respawn?: boolean }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    this.tint = this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0xffffff, 0)
      .setOrigin(0)
      .setDepth(DEPTH.hud - 2);
    this.denyFrame = this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH - 6, GAME.HEIGHT - 6)
      .setStrokeStyle(6, 0xff4d6d, 1)
      .setAlpha(0)
      .setDepth(DEPTH.hud - 2);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, 0x070b14, 0.72)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(30, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(48, 27, '', { fontFamily: GAME.FONT, fontSize: '18px', color: '#7ef2d0' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(136, 27, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH / 2, 16, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.timerText = this.add
      .text(250, 27, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#7ef2d0' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.deathsText = this.add
      .text(GAME.WIDTH - 62, 27, '', { fontFamily: GAME.MONO, fontSize: '16px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 24, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.phaseText = this.add
      .text(GAME.WIDTH - 200, 27, '', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#0b1220',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);
    this.setPhase(data.phase ?? 'signal', false);

    this.aiText = this.add
      .text(GAME.WIDTH - 14, 64, '', { fontFamily: GAME.MONO, fontSize: '11px', color: '#8fa3bf' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);
    this.setAi(aiStatus.status);

    this.toast = this.add
      // Top of the screen, under the HUD bar: at the bottom it covered the floor.
      .text(GAME.WIDTH / 2, 104, '', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#ffffff',
        backgroundColor: '#0b1220cc',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: 620 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('deaths:changed', () => this.refreshStats()),
      bus.on('toast', ({ text }) => this.showToast(text)),
      bus.on('phase:changed', ({ phase }) => this.setPhase(phase, true)),
      bus.on('ai:status', ({ status }) => this.setAi(status)),
      bus.on('phase:denied', () => this.denyPulse()),
    );

    // The hint is for arriving, not for every respawn.
    if (level?.hint && !data.respawn) {
      this.time.delayedCall(400, () => this.showToast(level.hint ?? ''));
    }

    if (isTouchDevice()) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  /** Small proof-of-life for the AI Decoder: online, offline, not configured, or unknown. */
  private setAi(status: AiStatus): void {
    const label = {
      online: 'AI ● online',
      offline: 'AI ○ offline · built-in',
      unknown: 'AI ◌ …',
      disabled: 'AI ○ built-in',
    }[status];
    const color = {
      online: '#7ef2d0',
      offline: '#8fa3bf',
      unknown: '#55657d',
      disabled: '#8fa3bf',
    }[status];
    this.aiText.setText(label).setColor(color);
  }

  /** The SIGNAL / NOISE pill. */
  private setPhase(phase: Phase, animate: boolean): void {
    const colors = PHASE_COLORS[phase];
    this.phaseText.setText(`◆ ${colors.label}`).setBackgroundColor(colors.css);
    if (!animate) return;
    this.tweens.killTweensOf(this.phaseText);
    this.phaseText.setScale(1.25);
    this.tweens.add({ targets: this.phaseText, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.killTweensOf(this.tint);
    this.tint.setFillStyle(colors.hex, 0.16).setAlpha(1);
    this.tweens.add({ targets: this.tint, alpha: 0, duration: 260, ease: 'Quad.easeOut' });
  }

  /** Flip refused: shake the pill so the player knows *why* nothing happened. */
  private denyPulse(): void {
    this.tweens.killTweensOf(this.denyFrame);
    this.denyFrame.setAlpha(0.8);
    this.tweens.add({ targets: this.denyFrame, alpha: 0, duration: 220 });
    this.tweens.killTweensOf(this.phaseText);
    this.phaseText.setScale(1);
    const x = GAME.WIDTH - 200;
    this.tweens.add({
      targets: this.phaseText,
      x: { from: x - 6, to: x },
      duration: 160,
      ease: 'Bounce.easeOut',
    });
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    this.deathsText.setText(`✖ ${gameState.deaths}`);
  }

  override update(): void {
    this.timerText.setText(formatTime(gameState.elapsedMs));
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(this.touch ? touchText(text) : text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.time.delayedCall(4200, () => {
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
