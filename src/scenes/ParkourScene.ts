import { Application, Container, Graphics, Text } from 'pixi.js';
import { createParkourState, tickParkour } from '../systems/ParkourSystem.ts';
import type { ParkourState } from '../core/types.ts';
import { mountStage } from '../app/ui.ts';
import { gameData } from '../data/loadData.ts';

const CELL = 32;
const APP_W = 960;
const APP_H = 384;

export class ParkourScene {
  readonly container = new Container();
  private state: ParkourState;
  private keys = new Set<string>();
  private gfx = new Graphics();
  private deadScreen: Container | null = null;
  private hpBarGfx = new Graphics();
  private hpText = new Text({ text: '', style: { fontSize: 10, fill: 0xffffff, fontWeight: 'bold' } });
  private demoMode = false;

  constructor(state: ParkourState, private onExit: () => void, private onVictory: () => void) {
    this.state = state;
    this.build();
  }

  private build(): void {
    // 深空背景
    const bg = new Graphics();
    bg.rect(0, 0, APP_W, APP_H).fill({ color: 0x0a0a2e }); // 深蓝夜空
    // 星星（随机散布）
    for (let i = 0; i < 60; i++) {
      const sx = Math.random() * APP_W;
      const sy = Math.random() * APP_H * 0.7;
      const sr = 0.5 + Math.random() * 1.5;
      bg.circle(sx, sy, sr).fill({ color: 0xffffff, alpha: 0.5 + Math.random() * 0.5 });
    }
    // 月亮
    bg.circle(800, 70, 35).fill({ color: 0xffffcc, alpha: 0.9 });
    bg.circle(810, 65, 28).fill({ color: 0xffffff, alpha: 0.7 });
    this.container.addChild(bg);
    this.container.addChild(this.gfx);
    this.hpBarGfx.position.set(10, 10);
    this.hpText.position.set(14, 12);
    this.container.addChild(this.hpBarGfx);
    this.container.addChild(this.hpText);

    // 正解演示按钮
    const demoBtn = new Text({ text: '🎬演示', style: { fontSize: 13, fill: 0xffd700 } });
    demoBtn.position.set(APP_W - 70, 40);
    demoBtn.eventMode = 'static'; demoBtn.cursor = 'pointer';
    demoBtn.on('pointertap', () => {
      this.demoMode = true;
      // 重置玩家位置
      this.state.player.x = 1; this.state.player.y = 7.5;
      this.state.player.vx = 0; this.state.player.vy = 0;
      this.state.player.hp = this.state.player.maxHp;
      this.state.phase = 'playing';
      this.state.cameraX = 0;
      this.state.cameraY = 0;
    });
    this.container.addChild(demoBtn);

    // 教学提示
    const tutorial = new Text({
      text: '按住→ + 按空格 = 跑跳',
      style: { fontSize: 14, fill: 0xffffff, fontWeight: 'bold' },
    });
    tutorial.position.set(50, 280);
    this.container.addChild(tutorial);

    // 过几秒让提示消失
    setTimeout(() => { tutorial.alpha = 0.3; }, 5000);
  }

  update(dtMs: number): void {
    if (this.state.phase === 'victory') {
      if (!this.deadScreen) {
        this.draw();
        this.deadScreen = new Container();
        const bg = new Graphics();
        bg.rect(0, 0, APP_W, APP_H).fill({ color: 0x000000, alpha: 0.5 });
        this.deadScreen.addChild(bg);
        const t = new Text({ text: '🏆 通关！\n点击继续', style: { fontSize: 32, fill: 0xffd700, fontWeight: 'bold', align: 'center' } });
        t.anchor.set(0.5);
        t.position.set(APP_W/2, APP_H/2);
        t.eventMode = 'static';
        t.cursor = 'pointer';
        t.on('pointertap', () => this.onVictory());
        this.deadScreen.addChild(t);
        this.container.addChild(this.deadScreen);
      }
      return;
    }
    if (this.state.phase === 'defeat') {
      if (!this.deadScreen) {
        this.draw();
        this.deadScreen = new Container();
        const bg = new Graphics();
        bg.rect(0, 0, APP_W, APP_H).fill({ color: 0x000000, alpha: 0.6 });
        this.deadScreen.addChild(bg);
        const t = new Text({ text: '💀 你死了！\n点击重试', style: { fontSize: 32, fill: 0xff0000, fontWeight: 'bold', align: 'center' } });
        t.anchor.set(0.5);
        t.position.set(APP_W/2, APP_H/2);
        t.eventMode = 'static';
        t.cursor = 'pointer';
        t.on('pointertap', () => this.onExit());
        this.deadScreen.addChild(t);
        this.container.addChild(this.deadScreen);
      }
      return;
    }

    // 正解演示模式（智能自动驾驶）
    if (this.demoMode && this.state.phase === 'playing') {
      const p = this.state.player;
      const footR = Math.round(p.y);
      this.keys.clear();

      // 所有层都向右
      this.keys.add('d');

      // 扫描前方 1 到 5 格的所有危险
      const dangerTypes = ['spike', 'pit', 'wall', 'enemy', 'lava', 'water', 'poison_star', 'side_spike'];
      let mustJump = false;
      let mustDoubleJump = false;

      for (let dist = 1; dist <= 5; dist++) {
        const checkX = Math.round(p.x + dist);
        const cell = this.state.map[footR]?.[checkX];
        if (cell && dangerTypes.includes(cell.type)) {
          if (dist <= 3) mustJump = true;
          if (cell.type === 'wall' && dist <= 2) mustDoubleJump = true;
          if (cell.type === 'pit' && dist <= 2) mustDoubleJump = true;
        }
        // 也检查空中的危险
        const aboveCell = this.state.map[footR - 2]?.[checkX];
        if (aboveCell && dangerTypes.includes(aboveCell.type) && dist <= 3) {
          mustJump = true;
        }
      }

      if (mustJump && p.onGround) {
        this.keys.add(' ');
      }
      if (mustDoubleJump && !p.onGround && p.vy > 0 && p.canDoubleJump) {
        this.keys.add(' ');
      }
      if (mustJump && !p.onGround && p.vy < 0 && p.canDoubleJump) {
        this.keys.add(' '); // 上升中二段跳
      }

      // 拉杆检测
      const aheadCell = this.state.map[footR]?.[Math.round(p.x + 1)];
      if (aheadCell?.type === 'lever' && aheadCell?.leverCorrect) {
        this.keys.clear(); // 停下踩拉杆
      }

      tickParkour(this.state, dtMs, this.keys);

      if ((this.state.phase as string) === 'defeat') {
        this.state.phase = 'playing';
        this.state.player.hp = 50; this.state.player.x = 1; this.state.player.y = 7.5;
        this.state.player.vx = 0; this.state.player.vy = 0;
        this.demoMode = false;
      }

      this.state.cameraX = Math.max(0, Math.min(p.x - 12, this.state.cols - 32));
      this.state.cameraY = Math.max(0, p.y - 5);
      this.draw();
      return;
    }

    tickParkour(this.state, dtMs, this.keys);
    this.draw();
  }

  private draw(): void {
    this.gfx.removeChildren();
    this.gfx.clear();
    const camX = this.state.cameraX;
    const camY = this.state.cameraY;
    const p = this.state.player;

    // 基于 cameraY 决定可见行范围
    const startRow = Math.max(0, Math.floor(camY) - 1);
    const endRow = Math.min(this.state.rows, Math.floor(camY) + Math.ceil(APP_H / CELL) + 1);
    for (let r = startRow; r < endRow; r++) {
      for (let c = Math.floor(camX) - 1; c < Math.floor(camX) + 32; c++) {
        if (c < 0 || c >= this.state.cols) continue;
        const cell = this.state.map[r]![c]!;
        const sx = (c - camX) * CELL;
        const sy = (r - camY) * CELL;

        switch (cell.type) {
          case 'ground':
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x5D4037 }); // 深棕土色
            this.gfx.rect(sx, sy, CELL, 5).fill({ color: 0x66BB6A }); // 鲜绿草皮（加粗到5px）
            // 地面纹理线
            this.gfx.rect(sx, sy+10, CELL-4, 1).fill({ color: 0x4E342E, alpha: 0.5 });
            break;
          case 'wall':
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x6D4C41 }); // 砖色
            this.gfx.rect(sx+2, sy+2, CELL-4, CELL-4).fill({ color: 0x5D4037 });
            this.gfx.rect(sx, sy, CELL, CELL).stroke({ color: 0x3E2723, width: 1 });
            break;
          case 'spike':
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, 3).fill({ color: 0x4CAF50 });
            // 三角直接画在 gfx 上，不创建子 Graphics
            this.gfx.moveTo(sx+CELL/2, sy+4);
            this.gfx.lineTo(sx+CELL-3, sy+CELL-3);
            this.gfx.lineTo(sx+3, sy+CELL-3);
            this.gfx.closePath();
            this.gfx.fill({ color: 0xff1744 });
            break;
          case 'pit':
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x111111 });
            break;
          case 'spring':
            this.gfx.rect(sx, sy+CELL/2, CELL, CELL/2).fill({ color: 0xff9800 });
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, 3).fill({ color: 0x4CAF50 });
            break;
          case 'enemy':
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, 3).fill({ color: 0x4CAF50 });
            this.gfx.circle(sx+CELL/2, sy+CELL/2-4, 8).fill({ color: 0xff0000 });
            this.gfx.rect(sx+CELL/2-4, sy+CELL/2+2, 8, 12).fill({ color: 0x333333 });
            break;
          case 'flag_start':
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, 3).fill({ color: 0x4CAF50 });
            this.gfx.rect(sx+CELL/2-2, sy+4, 4, CELL-8).fill({ color: 0x6abf69 });
            break;
          case 'flag_end':
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, 3).fill({ color: 0x4CAF50 });
            this.gfx.rect(sx+CELL/2-2, sy+4, 4, CELL-8).fill({ color: 0xffd700 });
            // 终点线
            for (let i = 0; i < 3; i++) {
              this.gfx.rect(sx+2, sy+6+i*8, CELL-4, 4).fill({ color: i%2===0 ? 0xffffff : 0x000000 });
            }
            break;
          case 'cloud':
            // 白色半透明云朵
            this.gfx.roundRect(sx+2, sy+2, CELL-4, CELL-6, 8).fill({ color: 0xffffff, alpha: 0.7 });
            this.gfx.roundRect(sx+2, sy+2, CELL-4, CELL-6, 8).stroke({ color: 0xcccccc, width: 1 });
            break;
          case 'boost':
            // 金色加速门（竖直光柱）
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, 3).fill({ color: 0x4CAF50 });
            this.gfx.rect(sx+CELL/2-2, sy+8, 4, CELL-8).fill({ color: 0xffd700, alpha: 0.8 });
            this.gfx.rect(sx+CELL/2-4, sy+8, 8, 3).fill({ color: 0xffd700, alpha: 0.9 });
            // 箭头提示
            this.gfx.moveTo(sx+CELL/2, sy+4); this.gfx.lineTo(sx+CELL/2-5, sy+10); this.gfx.lineTo(sx+CELL/2+5, sy+10); this.gfx.closePath();
            this.gfx.fill({ color: 0xffd700, alpha: 0.8 });
            break;
          case 'lava':
            // 红色火山
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, 3).fill({ color: 0x4CAF50 });
            this.gfx.rect(sx+4, sy+CELL/2, CELL-8, CELL/2).fill({ color: 0xff4400, alpha: 0.8 });
            this.gfx.moveTo(sx+4, sy+CELL/2); this.gfx.lineTo(sx+CELL/2, sy+4); this.gfx.lineTo(sx+CELL-4, sy+CELL/2); this.gfx.closePath();
            this.gfx.fill({ color: 0xff6600 });
            break;
          case 'water':
            // 蓝色水面
            this.gfx.rect(sx, sy+CELL/2, CELL, CELL/2).fill({ color: 0x2196f3, alpha: 0.6 });
            this.gfx.rect(sx, sy+CELL/2-2, CELL, 4).fill({ color: 0x42a5f5, alpha: 0.8 });
            break;
          case 'side_spike':
            // 红色侧刺（从左边伸出的刺）
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, 3).fill({ color: 0x4CAF50 });
            this.gfx.moveTo(sx+CELL, sy+CELL/2); this.gfx.lineTo(sx+6, sy+4); this.gfx.lineTo(sx+6, sy+CELL-4); this.gfx.closePath();
            this.gfx.fill({ color: 0xff1744 });
            break;
          case 'health_pack':
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, 3).fill({ color: 0x4CAF50 });
            // 红色十字
            this.gfx.rect(sx+CELL/2-3, sy+4, 6, CELL-8).fill({ color: 0xff0000 });
            this.gfx.rect(sx+4, sy+CELL/2-3, CELL-8, 6).fill({ color: 0xff0000 });
            break;
          case 'lever':
            // 拉杆
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, 3).fill({ color: 0x4CAF50 });
            this.gfx.rect(sx+CELL/2-3, sy+10, 6, CELL-14).fill({ color: 0x888888 }); // 杆
            this.gfx.circle(sx+CELL/2, sy+10, 5).fill({ color: cell.leverCorrect ? 0x4caf50 : 0xff5252 }); // 绿=对，红=错
            break;
          case 'chain':
            // 锁链
            for (let i = 0; i < CELL; i += 8) {
              this.gfx.rect(sx+CELL/2-1.5, sy+i, 3, 6).fill({ color: 0x999999 });
            }
            break;
          case 'apple_tree':
            // 苹果树
            this.gfx.rect(sx, sy+CELL/2, CELL, CELL/2).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, CELL/2).fill({ color: 0x2E7D32 }); // 树冠
            this.gfx.circle(sx+CELL/2, sy+CELL/2-4, 10).fill({ color: 0x4CAF50 });
            this.gfx.circle(sx+CELL/3, sy+CELL/2-6, 5).fill({ color: 0xff0000 }); // 苹果
            break;
          case 'poison_star':
            // 紫色毒星
            this.gfx.rect(sx, sy, CELL, CELL).fill({ color: 0x8B7355 });
            this.gfx.rect(sx, sy, CELL, 3).fill({ color: 0x4CAF50 });
            this.gfx.moveTo(sx+CELL/2, sy+4);
            for (let i = 0; i < 5; i++) {
              const a = i * Math.PI * 2 / 5 - Math.PI / 2;
              this.gfx.lineTo(sx+CELL/2 + Math.cos(a) * 10, sy+CELL/2 + Math.sin(a) * 10);
            }
            this.gfx.closePath();
            this.gfx.fill({ color: 0xaa00ff });
            break;
          case 'pulse_ball':
            // 蓝色脉冲球
            const pulseR = 6 + Math.sin(this.state.elapsedMs / 200) * 2;
            this.gfx.circle(sx+CELL/2, sy+CELL/2, pulseR).fill({ color: 0x00e5ff, alpha: 0.9 });
            this.gfx.circle(sx+CELL/2, sy+CELL/2, pulseR+2).stroke({ color: 0x00e5ff, width: 1, alpha: 0.5 });
            break;
        }
      }
    }

    // 玩家
    const px = (p.x - camX) * CELL;
    const py = (p.y - camY) * CELL;
    const heroDef = gameData.heroes[p.heroId];

    // 玩家身子
    const body = new Graphics();
    body.roundRect(px - 10, py - 28, 20, 28, 4).fill({ color: 0x6abf69 });
    body.roundRect(px - 10, py - 28, 20, 28, 4).stroke({ color: 0x388E3C, width: 2 });
    // 眼睛
    body.circle(px - 4, py - 20, 3).fill({ color: 0xffffff });
    body.circle(px + 4, py - 20, 3).fill({ color: 0xffffff });
    body.circle(px - 4, py - 20, 1.5).fill({ color: 0x000000 });
    body.circle(px + 4, py - 20, 1.5).fill({ color: 0x000000 });
    this.gfx.addChild(body);

    if (heroDef) {
      const t = new Text({ text: heroDef.emoji, style: { fontSize: 12 } });
      t.position.set(px - 14, py - 28);
      this.gfx.addChild(t);
    }

    // HP（更新持久元素，不新建）
    this.hpBarGfx.clear();
    this.hpBarGfx.rect(0, 0, 200, 16).fill({ color: 0x333333 });
    this.hpBarGfx.rect(0, 0, Math.max(1, 200 * p.hp / p.maxHp), 16).fill({ color: p.hp > 25 ? 0x6abf69 : 0xff5252 });
    this.hpText.text = `HP ${p.hp}/${p.maxHp}`;
  }

  handleKey(key: string, down: boolean): void {
    if (down) this.keys.add(key);
    else this.keys.delete(key);
  }
}

export async function createParkourApp(
  parent: HTMLElement, heroId: string,
  onExit: () => void, onVictory: () => void,
): Promise<{ destroy: () => void; scene: ParkourScene }> {
  const state = createParkourState(heroId);
  const scene = new ParkourScene(state, onExit, onVictory);
  const app = new Application();
  await app.init({ width: APP_W, height: APP_H, backgroundColor: 0x0a0a2e, antialias: false });
  const mount = mountStage(parent, app);
  app.stage.addChild(scene.container);

  const onKey = (e: KeyboardEvent) => { e.preventDefault(); scene.handleKey(e.key, true); };
  const onKeyUp = (e: KeyboardEvent) => { scene.handleKey(e.key, false); };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);

  app.ticker.add((ticker) => { scene.update(ticker.deltaMS); });

  return {
    scene,
    destroy: () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      app.ticker.stop(); mount.destroy(); app.destroy(true);
    },
  };
}
