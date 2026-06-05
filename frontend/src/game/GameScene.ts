import Phaser from 'phaser';
import { GameSocket } from '../websocket/GameSocket';
import type { Worm, Food } from '../services/api';

interface SceneData {
  socket: GameSocket;
  roomCode: string;
  playerId: string;
  onGameOver: (score: number, rank: number) => void;
  onLeaderboardUpdate: (leaderboard: any[]) => void;
}

interface LocalWorm {
  playerId: string;
  playerName: string;
  color: string;
  currentSegments: { x: number; y: number }[];
  targetSegments: { x: number; y: number }[];
  angle: number;
  isAlive: boolean;
  headSprite: Phaser.GameObjects.Sprite | null;
  bodySprites: Phaser.GameObjects.Sprite[];
  label: Phaser.GameObjects.Text | null;
}

export class GameScene extends Phaser.Scene {
  private socket!: GameSocket;
  private playerId!: string;
  private onGameOver!: (score: number, rank: number) => void;
  private onLeaderboardUpdate!: (leaderboard: any[]) => void;

  private mapWidth = 2400;
  private mapHeight = 2400;
  
  private localWorms: Map<string, LocalWorm> = new Map();
  private foodSprites: Map<string, Phaser.GameObjects.Sprite> = new Map();
  
  private isPointerDown = false;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasdKeys!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
  private updateTimer: Phaser.Time.TimerEvent | null = null;
  private socketUnsubscribeList: (() => void)[] = [];

  constructor() {
    super('GameScene');
  }

  init(data: SceneData) {
    this.socket = data.socket;
    this.playerId = data.playerId;
    this.onGameOver = data.onGameOver;
    this.onLeaderboardUpdate = data.onLeaderboardUpdate;
  }

  preload() {
    // Generate beautiful assets dynamically without asset dependencies
    this.createTextures();
  }

  create() {
    // Set map boundaries
    this.physics.world.setBounds(0, 0, this.mapWidth, this.mapHeight);
    
    // Draw background repeating grid
    this.add.tileSprite(
      this.mapWidth / 2,
      this.mapHeight / 2,
      this.mapWidth,
      this.mapHeight,
      'grid'
    );
    
    // Setup camera bounds
    this.cameras.main.setBounds(0, 0, this.mapWidth, this.mapHeight);

    // Setup input listeners
    this.input.on('pointerdown', () => {
      this.isPointerDown = true;
    });
    this.input.on('pointerup', () => {
      this.isPointerDown = false;
    });

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasdKeys = this.input.keyboard.addKeys('W,A,S,D') as Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
    }

    // Subscribe to WebSocket state updates
    const unsubscribeState = this.socket.on('GAME_STATE', (payload: any) => {
      this.handleServerGameState(payload);
    });
    
    const unsubscribeGameOver = this.socket.on('GAME_OVER', (payload: any) => {
      this.handleGameOver(payload);
    });

    this.socketUnsubscribeList.push(unsubscribeState, unsubscribeGameOver);

    // Initial send timer to continuously transmit player's moving angle
    this.updateTimer = this.time.addEvent({
      delay: 50,
      callback: this.sendMoveUpdate,
      callbackScope: this,
      loop: true
    });
  }

  createTextures() {
    // 1. Grid cell texture
    const gridGraphics = this.make.graphics({ x: 0, y: 0 });
    // Border line
    gridGraphics.lineStyle(1.5, 0x1e293b, 0.6);
    gridGraphics.strokeRect(0, 0, 100, 100);
    // Grid dot in corner for modern touch
    gridGraphics.fillStyle(0x334155, 0.4);
    gridGraphics.fillCircle(0, 0, 2);
    gridGraphics.fillCircle(100, 0, 2);
    gridGraphics.fillCircle(0, 100, 2);
    gridGraphics.fillCircle(100, 100, 2);
    gridGraphics.generateTexture('grid', 100, 100);

    // 2. Worm body segment texture
    const bodyGraphics = this.make.graphics({ x: 0, y: 0 });
    bodyGraphics.fillStyle(0xffffff, 1);
    bodyGraphics.fillCircle(16, 16, 15);
    // Draw shading overlay to make segments feel spherical
    bodyGraphics.fillStyle(0x000000, 0.15);
    bodyGraphics.fillCircle(13, 13, 14);
    bodyGraphics.generateTexture('body', 32, 32);

    // 3. Worm head segment texture (facing right, i.e., angle 0)
    const headGraphics = this.make.graphics({ x: 0, y: 0 });
    headGraphics.fillStyle(0xffffff, 1);
    headGraphics.fillCircle(18, 18, 18);
    // Outer eyes
    headGraphics.fillStyle(0xffffff, 1);
    headGraphics.fillCircle(26, 10, 5);
    headGraphics.fillCircle(26, 26, 5);
    // Inner pupil
    headGraphics.fillStyle(0x0c0f1d, 1);
    headGraphics.fillCircle(28, 10, 3);
    headGraphics.fillCircle(28, 26, 3);
    // Pupil glints
    headGraphics.fillStyle(0xffffff, 1);
    headGraphics.fillCircle(29, 9, 1);
    headGraphics.fillCircle(29, 25, 1);
    headGraphics.generateTexture('head', 36, 36);

    // 4. Food dot texture
    const foodGraphics = this.make.graphics({ x: 0, y: 0 });
    foodGraphics.fillStyle(0xffffff, 1);
    foodGraphics.fillCircle(8, 8, 8);
    // Core highlight for shiny food
    foodGraphics.fillStyle(0xffffff, 0.6);
    foodGraphics.fillCircle(5, 5, 3);
    foodGraphics.generateTexture('food', 16, 16);
  }

  handleServerGameState(payload: any) {
    const serverWorms = payload.worms as Worm[];
    const serverFoods = payload.foods as Food[];
    const leaderboard = payload.leaderboard || [];

    // Trigger UI leaderboard updates
    this.onLeaderboardUpdate(leaderboard);

    // 1. Process Worms
    const activeServerIds = new Set<string>();

    serverWorms.forEach((sw) => {
      activeServerIds.add(sw.playerId);

      if (!this.localWorms.has(sw.playerId)) {
        // Create new local worm
        const segmentsCopy = sw.segments.map(p => ({ x: p.x, y: p.y }));
        this.localWorms.set(sw.playerId, {
          playerId: sw.playerId,
          playerName: sw.playerName,
          color: sw.color,
          currentSegments: segmentsCopy,
          targetSegments: sw.segments,
          angle: sw.angle,
          isAlive: sw.alive,
          headSprite: null,
          bodySprites: [],
          label: null
        });
      } else {
        // Update targets
        const lw = this.localWorms.get(sw.playerId)!;
        lw.targetSegments = sw.segments;
        lw.angle = sw.angle;
        lw.isAlive = sw.alive;
      }
    });

    // Clean up worms that are no longer active
    for (const [pid, lw] of this.localWorms.entries()) {
      if (!activeServerIds.has(pid)) {
        this.destroyWormVisuals(lw);
        this.localWorms.delete(pid);
      }
    }

    // 2. Process Food items
    const activeFoodIds = new Set<string>();
    serverFoods.forEach((sf) => {
      activeFoodIds.add(sf.id);
      if (!this.foodSprites.has(sf.id)) {
        const colorHex = parseInt(sf.color.replace('#', '0x'));
        const sprite = this.add.sprite(sf.x, sf.y, 'food');
        sprite.setTint(colorHex);
        
        // Idle food scale pulsation
        this.tweens.add({
          targets: sprite,
          scaleX: 1.25,
          scaleY: 1.25,
          duration: 600 + Math.random() * 400,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut'
        });
        
        this.foodSprites.set(sf.id, sprite);
      }
    });

    // Clean up eaten food
    for (const [fid, sprite] of this.foodSprites.entries()) {
      if (!activeFoodIds.has(fid)) {
        // Spawn small dissipation particles
        this.spawnFoodEatEffect(sprite.x, sprite.y, sprite.tintTopLeft);
        sprite.destroy();
        this.foodSprites.delete(fid);
      }
    }
  }

  handleGameOver(payload: any) {
    // Notify React component
    this.onGameOver(payload.score, payload.rank);
  }

  sendMoveUpdate() {
    const lw = this.localWorms.get(this.playerId);
    if (!lw || !lw.isAlive || lw.currentSegments.length === 0) return;

    // Get head segment
    const head = lw.currentSegments[0];

    const keyboardVector = this.getKeyboardVector();
    const angle = keyboardVector
      ? Math.atan2(keyboardVector.y, keyboardVector.x)
      : this.getPointerAngle(head);
    const boost = this.isPointerDown;

    lw.angle = angle;
    this.socket.sendMove(angle, boost);
  }

  private getKeyboardVector() {
    if (!this.cursors || !this.wasdKeys) return null;

    const x =
      (this.cursors.left?.isDown || this.wasdKeys.A.isDown ? -1 : 0) +
      (this.cursors.right?.isDown || this.wasdKeys.D.isDown ? 1 : 0);
    const y =
      (this.cursors.up?.isDown || this.wasdKeys.W.isDown ? -1 : 0) +
      (this.cursors.down?.isDown || this.wasdKeys.S.isDown ? 1 : 0);

    if (x === 0 && y === 0) return null;
    return { x, y };
  }

  private getPointerAngle(head: { x: number; y: number }) {
    const pointer = this.input.activePointer;
    const camera = this.cameras.main;
    const worldPoint = camera.getWorldPoint(pointer.x, pointer.y);

    return Math.atan2(worldPoint.y - head.y, worldPoint.x - head.x);
  }

  update() {
    const lerpFactor = 0.22; // Quick lerp for responsive movement

    // Interpolate worm segments smoothly
    this.localWorms.forEach((lw) => {
      if (!lw.isAlive) {
        this.destroyWormVisuals(lw);
        return;
      }

      const current = lw.currentSegments;
      const target = lw.targetSegments;

      // Adjust length if server length is different
      while (current.length < target.length) {
        const last = current[current.length - 1] || target[0];
        current.push({ x: last.x, y: last.y });
      }
      if (current.length > target.length) {
        current.splice(target.length);
      }

      // Interpolate each segment position
      for (let i = 0; i < current.length; i++) {
        if (!target[i]) continue;
        current[i].x += (target[i].x - current[i].x) * lerpFactor;
        current[i].y += (target[i].y - current[i].y) * lerpFactor;
      }

      // Render segments using Phaser sprites
      this.renderWormVisuals(lw);
    });
  }

  renderWormVisuals(lw: LocalWorm) {
    const colorHex = parseInt(lw.color.replace('#', '0x'));
    const segments = lw.currentSegments;
    if (segments.length === 0) return;

    // 1. Draw Body segments (from tail to neck to keep overlap order correct)
    while (lw.bodySprites.length < segments.length - 1) {
      const sprite = this.add.sprite(0, 0, 'body');
      sprite.setTint(colorHex);
      sprite.setDepth(10); // Above background
      lw.bodySprites.push(sprite);
    }
    // Delete excess sprites
    while (lw.bodySprites.length > segments.length - 1) {
      const sprite = lw.bodySprites.pop();
      sprite?.destroy();
    }

    for (let i = 1; i < segments.length; i++) {
      const sprite = lw.bodySprites[i - 1];
      sprite.setPosition(segments[i].x, segments[i].y);
      // Make tail segments taper down slightly for premium organic look
      const scale = Math.max(0.4, 1.0 - (i / segments.length) * 0.4);
      sprite.setScale(scale);
    }

    // 2. Draw Head segment (at depth 12, above body)
    if (!lw.headSprite) {
      lw.headSprite = this.add.sprite(segments[0].x, segments[0].y, 'head');
      lw.headSprite.setTint(colorHex);
      lw.headSprite.setDepth(12);
      
      // If this is our local player, make the camera follow it
      if (lw.playerId === this.playerId) {
        this.cameras.main.startFollow(lw.headSprite, true, 0.15, 0.15);
      }
    } else {
      lw.headSprite.setPosition(segments[0].x, segments[0].y);
      lw.headSprite.setRotation(lw.angle);
    }

    // 3. Draw Player Name Label (at depth 15, above head)
    if (!lw.label) {
      lw.label = this.add.text(segments[0].x, segments[0].y - 30, lw.playerName, {
        fontFamily: 'Outfit, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0d0e12',
        strokeThickness: 3
      });
      lw.label.setOrigin(0.5);
      lw.label.setDepth(15);
    } else {
      lw.label.setPosition(segments[0].x, segments[0].y - 32);
    }
  }

  destroyWormVisuals(lw: LocalWorm) {
    if (lw.headSprite) {
      lw.headSprite.destroy();
      lw.headSprite = null;
    }
    lw.bodySprites.forEach(sprite => sprite.destroy());
    lw.bodySprites = [];
    if (lw.label) {
      lw.label.destroy();
      lw.label = null;
    }
  }

  spawnFoodEatEffect(x: number, y: number, color: number) {
    // Quick custom particle burst
    for (let i = 0; i < 4; i++) {
      const particle = this.add.circle(x, y, 3, color);
      particle.setDepth(14);
      
      const angle = Math.random() * Math.PI * 2;
      const speed = 20 + Math.random() * 30;
      
      this.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * speed,
        y: y + Math.sin(angle) * speed,
        alpha: 0,
        scaleX: 0.1,
        scaleY: 0.1,
        duration: 400,
        onComplete: () => particle.destroy()
      });
    }
  }

  cleanUp() {
    this.updateTimer?.destroy();
    this.socketUnsubscribeList.forEach((unsub) => unsub());
    this.localWorms.forEach((lw) => this.destroyWormVisuals(lw));
    this.localWorms.clear();
    this.foodSprites.forEach(sprite => sprite.destroy());
    this.foodSprites.clear();
  }


}
