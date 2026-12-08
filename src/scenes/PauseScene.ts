import Phaser from 'phaser';
import { music } from '@/core/music';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { Button } from '@/ui/Button';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import { sfx } from '@/core/sfx';
import { UI, addScanlines, glitchText } from '@/ui/style';
import { aiStatus, aiStatusLabel } from '@/ai/status';

/** Pause overlay. Runs above the frozen game scene. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private assistButton!: Button;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    music.setDucked(true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => music.setDucked(false));
    this.levelId = data.levelId ?? '1-1';
    input.clearTransient();
    // Draw above the HUD, which runs as its own scene.
    this.scene.bringToTop();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.78)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 1);

    glitchText(this, GAME.WIDTH / 2, 110, 'SIGNAL PAUSED', { size: 48, intensity: 0.5 }).setDepth(
      DEPTH.overlay,
    );

    new Button(this, GAME.WIDTH / 2, 200, 'Resume', {
      primary: true,
      onClick: () => this.resume(),
    });
    new Button(this, GAME.WIDTH / 2, 256, 'Restart level', { onClick: () => this.restart() });
    this.assistButton = new Button(this, GAME.WIDTH / 2, 312, this.assistLabel(), {
      onClick: () => this.toggleAssist(),
    });
    new Button(this, GAME.WIDTH / 2, 368, 'Quit to level select', { onClick: () => this.quit() });

    this.add
      .text(
        GAME.WIDTH / 2,
        420,
        'Assist keeps firewalls off and warning 1.5x longer (from the next respawn).',
        { fontFamily: GAME.MONO, fontSize: '12px', color: UI.dim },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(
        GAME.WIDTH / 2,
        456,
        'ESC / P  resume    R  restart    A  assist    M  mute    Q  quit',
        {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: UI.text,
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 492, aiStatusLabel(aiStatus.status), {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: aiStatus.status === 'online' ? UI.accentCss : UI.dim,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    addScanlines(this);

    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-R', () => this.restart());
    this.input.keyboard?.on('keydown-A', () => this.toggleAssist());
    this.input.keyboard?.on('keydown-Q', () => this.quit());
  }

  private assistLabel(): string {
    return `Assist: ${save.settings.assist ? 'ON' : 'OFF'}`;
  }

  private toggleAssist(): void {
    save.setAssist(!save.settings.assist);
    this.assistButton.setLabel(this.assistLabel());
    sfx.play('blip');
  }

  private resume(): void {
    // Drop flips and jumps pressed while paused, so they cannot fire on resume.
    input.clearTransient();
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
