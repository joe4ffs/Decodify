import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';

export interface ButtonOptions {
  width?: number;
  height?: number;
  primary?: boolean;
  onClick: () => void;
}

/**
 * A small labelled button used by the menus. Box + text in a container, with
 * hover/press feedback. Nothing fancy — easy to restyle.
 */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private labelText: Phaser.GameObjects.Text;
  private normal: number;
  private hover: number;
  private primary: boolean;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    const width = options.width ?? 240;
    const height = options.height ?? 46;
    this.normal = options.primary ? 0x0e6b6f : 0x16233a;
    this.hover = options.primary ? 0x14929a : 0x22355a;
    this.primary = Boolean(options.primary);

    this.bg = scene.add.rectangle(0, 0, width, height, this.normal, 1).setOrigin(0.5);
    this.bg.setStrokeStyle(2, this.primary ? 0x7ef2d0 : 0x2b3d5c, 0.9);

    this.labelText = scene.add
      .text(0, 0, label, {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        color: '#f4f8ff',
      })
      .setOrigin(0.5);

    this.add([this.bg, this.labelText]);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', () => this.bg.setFillStyle(this.hover));
    this.on('pointerout', () => this.bg.setFillStyle(this.normal));
    this.on('pointerdown', () => {
      this.bg.setFillStyle(this.normal);
      options.onClick();
    });

    // Menus put a dimming overlay at DEPTH.overlay - 1; buttons sit above it.
    this.setDepth(DEPTH.overlay);
    scene.add.existing(this);
  }

  /** Change the label after creation (toggles such as Assist). */
  setLabel(label: string): void {
    this.labelText.setText(label);
  }

  setSelected(selected: boolean): void {
    this.bg.setFillStyle(selected ? this.hover : this.normal);
    this.bg.setStrokeStyle(selected ? 3 : 2, selected ? 0x7ef2d0 : 0x2b3d5c, 0.9);
  }
}
