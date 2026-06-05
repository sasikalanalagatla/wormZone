import Phaser from 'phaser';
import { GameScene } from './GameScene';
import { GameSocket } from '../websocket/GameSocket';

interface StartConfig {
  parent: HTMLElement;
  socket: GameSocket;
  roomCode: string;
  playerId: string;
  onGameOver: (score: number, rank: number) => void;
  onLeaderboardUpdate: (leaderboard: any[]) => void;
}

export class GameManager {
  private game: Phaser.Game | null = null;

  start(config: StartConfig) {
    if (this.game) {
      this.destroy();
    }

    const phaserConfig: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: config.parent.clientWidth,
      height: config.parent.clientHeight,
      parent: config.parent,
      backgroundColor: '#0d0e12',
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false
        }
      },
      scene: [GameScene],
      powerPreference: 'high-performance',
      render: {
        antialias: true,
        roundPixels: false
      }
    };

    this.game = new Phaser.Game(phaserConfig);
    
    // Pass config details to scene
    this.game.scene.start('GameScene', {
      socket: config.socket,
      roomCode: config.roomCode,
      playerId: config.playerId,
      onGameOver: config.onGameOver,
      onLeaderboardUpdate: config.onLeaderboardUpdate
    });

    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = () => {
    if (this.game && this.game.canvas) {
      const parent = this.game.canvas.parentElement;
      if (parent) {
        this.game.scale.resize(parent.clientWidth, parent.clientHeight);
      }
    }
  };

  destroy() {
    window.removeEventListener('resize', this.handleResize);
    if (this.game) {
      const scene = this.game.scene.getScene('GameScene') as GameScene;
      if (scene) {
        scene.cleanUp();
      }
      this.game.destroy(true);
      this.game = null;
    }
  }
}
