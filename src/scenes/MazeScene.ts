import { Application, Container, Graphics, Text } from 'pixi.js';
import type { MazeState } from '../core/types.ts';
import {
  MAZE_COLS, MAZE_ROWS, MAZE_CELL, MAZE_W, MAZE_H,
  MAZE_HUD_H, MAZE_HERO_VISION, MAZE_MINIMAP_CELL,
  WEAPON_QUALITY_COLORS,
  UI_THEME,
} from '../core/constants.ts';
import {
  tickMaze, moveMazeHero, getMazeHeroStats,
  tryForge, useActiveWeapon,
} from '../systems/MazeSystem.ts';
import { mountStage } from '../app/ui.ts';
import { gameData } from '../data/loadData.ts';

const APP_W = MAZE_W;
const APP_H = MAZE_HUD_H + MAZE_H;

function addFloatingTextRealm(state: any, col: number, row: number, text: string, color: number): void {
  state.floatingTexts.push({
    id: `ft_${state.nextUid++}`,
    x: col * MAZE_CELL + MAZE_CELL / 2,
    y: row * MAZE_CELL,
    text,
    color,
    remainingMs: 1200,
  });
}

function getWeaponKeyHint(weapon: any): string {
  if (!weapon || !weapon.activeSkill) return '[被动]';
  switch (weapon.activeSkill) {
    case 'sniper': return '[F]开镜';
    case 'grenade': case 'rocket': return '[G]发射';
    case 'heal': case 'smoke': case 'freeze_all': case 'nuke': return '[R]释放';
    case 'portal': case 'hook': case 'mine': return '[Q]放置';
    default: return '[被动]';
  }
}

export class MazeScene {
  readonly container = new Container();

  private state: MazeState;
  private selectedHeroIdx = 0;
  private logicAccum = 0;

  // Layers (positioned at MAZE_HUD_H)
  private mazeGfx = new Graphics();
  private fogGfx = new Graphics();
  private itemLayer = new Container();
  private unitLayer = new Container();
  private fxLayer = new Container();

  // HUD
  private livesText!: Text;
  private timerText!: Text;
  private weaponText!: Text;
  private statusText!: Text;
  private clickMarker!: Graphics;
  private powerText!: Text;
  private powerBarBg!: Graphics;
  private powerBarAlly!: Graphics;
  private powerBarEnemy!: Graphics;
  private powerLabel!: Text;

  // Weapon bar (bottom of HUD)
  private weaponBar = new Container();

  // Minimap
  private minimapGfx = new Graphics();
  private crosshairGfx = new Graphics();

  // 回旋镖动画
  private boomerangAnim: { active: boolean; fromCol: number; fromRow: number; toCol: number; toRow: number; phase: 'out' | 'back'; progress: number; speed: number } = { active: false, fromCol: 0, fromRow: 0, toCol: 0, toRow: 0, phase: 'out', progress: 0, speed: 14 };
  private boomerangGfx = new Graphics();

  // 武器特效层
  private fxLayer2 = new Container();

  // 曳光弹
  private bulletTrails: { x1: number; y1: number; x2: number; y2: number; remainingMs: number; color: number; size: number }[] = [];

  // 刀剑光波
  private slashEffects: { x: number; y: number; w: number; h: number; remainingMs: number; color: number; shape: 'line' | 'arc' | 'circle' }[] = [];

  // 上一帧 dtMs
  private lastDtMs = 0;
  private hammerEffectTimer = 0;

  constructor(
    state: MazeState,
    private onExit: () => void,
    private onVictory: () => void,
  ) {
    this.state = state;
    // 初始揭示重生点周围的区域
    for (const hero of state.heroes) {
      this.revealAround(Math.round(hero.col), Math.round(hero.row), MAZE_HERO_VISION + 2);
    }
    this.build();
  }

  private revealAround(c: number, r: number, radius: number): void {
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc >= 0 && nc < MAZE_COLS && nr >= 0 && nr < MAZE_ROWS) {
          this.state.maze[nr]![nc]!.revealed = true;
          this.state.maze[nr]![nc]!.visited = true;
        }
      }
    }
  }

  private build(): void {
    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, APP_W, APP_H).fill({ color: 0x111111 });
    this.container.addChild(bg);

    // ===== HUD =====
    const hudBg = new Graphics();
    hudBg.rect(0, 0, APP_W, MAZE_HUD_H).fill({ color: UI_THEME.hudBg, alpha: 0.95 });
    hudBg.rect(0, MAZE_HUD_H - 2, APP_W, 2).stroke({ color: UI_THEME.gold, width: 2 });
    this.container.addChild(hudBg);

    this.livesText = new Text({
      text: '', style: { fontFamily: 'monospace', fontSize: 15, fill: 0xff5252, fontWeight: 'bold' },
    });
    this.livesText.position.set(8, 6);
    this.container.addChild(this.livesText);

    this.timerText = new Text({
      text: '', style: { fontFamily: 'monospace', fontSize: 12, fill: UI_THEME.parchment },
    });
    this.timerText.position.set(8, 28);
    this.container.addChild(this.timerText);

    this.powerText = new Text({
      text: '', style: { fontFamily: 'monospace', fontSize: 10, fill: 0xffffff },
    });
    this.powerText.position.set(APP_W / 2 - 60, 28);
    this.container.addChild(this.powerText);

    // 战力条背景
    const powerX = 300;
    const powerY = 28;
    const powerW = 100;
    const powerH = 8;
    this.powerBarBg = new Graphics();
    this.powerBarBg.rect(powerX, powerY, powerW, powerH).fill({ color: 0x333333 });
    this.container.addChild(this.powerBarBg);
    this.powerBarAlly = new Graphics();
    this.container.addChild(this.powerBarAlly);
    this.powerBarEnemy = new Graphics();
    this.container.addChild(this.powerBarEnemy);
    this.powerLabel = new Text({
      text: '', style: { fontFamily: 'monospace', fontSize: 8, fill: 0xffffff },
    });
    this.powerLabel.position.set(powerX + powerW + 4, powerY);
    this.container.addChild(this.powerLabel);

    this.weaponText = new Text({
      text: '', style: { fontFamily: 'monospace', fontSize: 11, fill: UI_THEME.gold },
    });
    this.weaponText.position.set(200, 8);
    this.container.addChild(this.weaponText);

    // 退出按钮
    const exitBtn = new Text({
      text: '✕退出', style: { fontFamily: 'serif', fontSize: 14, fill: UI_THEME.cinnabar },
    });
    exitBtn.position.set(APP_W - 56, 8);
    exitBtn.eventMode = 'static';
    exitBtn.cursor = 'pointer';
    exitBtn.on('pointertap', () => this.onExit());
    this.container.addChild(exitBtn);

    // 锻造按钮
    const forgeBtn = new Text({
      text: 'T🔧锻造', style: { fontFamily: 'serif', fontSize: 13, fill: UI_THEME.gold },
    });
    forgeBtn.position.set(APP_W - 56, 30);
    forgeBtn.eventMode = 'static';
    forgeBtn.cursor = 'pointer';
    forgeBtn.on('pointertap', () => this.doForge());
    this.container.addChild(forgeBtn);

    // ===== 迷宫区域 =====
    const mazeContainer = new Container();
    mazeContainer.position.set(0, MAZE_HUD_H);
    mazeContainer.addChild(this.mazeGfx);
    mazeContainer.addChild(this.fogGfx);
    mazeContainer.addChild(this.itemLayer);
    mazeContainer.addChild(this.unitLayer);
    mazeContainer.addChild(this.fxLayer);
    mazeContainer.addChild(this.fxLayer2);
    this.container.addChild(mazeContainer);

    // 点击标记
    this.clickMarker = new Graphics();
    this.clickMarker.visible = false;
    mazeContainer.addChild(this.clickMarker);

    this.drawMazeGfx();
    this.drawFogGfx();

    // ===== 状态文字 =====
    this.statusText = new Text({
      text: '', style: { fontFamily: 'serif', fontSize: 16, fill: UI_THEME.parchment, fontWeight: 'bold' },
    });
    this.statusText.anchor.set(0.5);
    this.statusText.position.set(APP_W / 2, MAZE_HUD_H + MAZE_H / 2);
    this.container.addChild(this.statusText);

    // ===== 小地图 =====
    const minimapContainer = new Container();
    minimapContainer.position.set(APP_W - MAZE_COLS * MAZE_MINIMAP_CELL - 4, MAZE_HUD_H + MAZE_H - MAZE_ROWS * MAZE_MINIMAP_CELL - 4);
    minimapContainer.addChild(this.minimapGfx);
    this.container.addChild(minimapContainer);

    // ===== 武器栏（HUD 下方） =====
    this.weaponBar.position.set(0, MAZE_HUD_H - 26);
    this.container.addChild(this.weaponBar);

    // 狙击准星（在最顶层）
    this.crosshairGfx.visible = false;
    this.container.addChild(this.crosshairGfx);

    // 回旋镖动画层
    this.boomerangGfx.visible = false;
    this.container.addChild(this.boomerangGfx);
  }

  private drawMazeGfx(): void {
    this.mazeGfx.clear();
    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        const cell = this.state.maze[r]![c]!;
        const x = c * MAZE_CELL;
        const y = r * MAZE_CELL;
        if (cell.type === 'wall') {
          this.mazeGfx.rect(x, y, MAZE_CELL, MAZE_CELL).fill({ color: 0x1a1a1a });
          this.mazeGfx.rect(x + 1, y + 1, MAZE_CELL - 2, MAZE_CELL - 2).fill({ color: 0x0d0d0d });
        } else {
          this.mazeGfx.rect(x, y, MAZE_CELL, MAZE_CELL).fill({ color: 0xd0d0c8 });
          this.mazeGfx.rect(x + 1, y + 1, MAZE_CELL - 2, MAZE_CELL - 2).fill({ color: 0xc8c8c0 });
          // 网格线
          this.mazeGfx.rect(x, y, MAZE_CELL, MAZE_CELL).stroke({ color: 0xb0b0a8, width: 0.5 });
        }
      }
    }
  }

  private drawFogGfx(): void {
    this.fogGfx.clear();
    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        const cell = this.state.maze[r]![c]!;
        if (!cell.revealed) {
          this.fogGfx.rect(
            c * MAZE_CELL, r * MAZE_CELL, MAZE_CELL, MAZE_CELL,
          ).fill({ color: 0x000000, alpha: 0.85 });
        } else {
          // 检查是否在视野内
          let inVision = false;
          for (const hero of this.state.heroes) {
            if (hero.lives <= 0) continue;
            const dist = Math.abs(hero.col - c) + Math.abs(hero.row - r);
            if (dist <= MAZE_HERO_VISION) {
              inVision = true;
              break;
            }
          }
          if (!inVision) {
            // 已揭示但不在视野 = 半透明雾
            this.fogGfx.rect(
              c * MAZE_CELL, r * MAZE_CELL, MAZE_CELL, MAZE_CELL,
            ).fill({ color: 0x000000, alpha: 0.45 });
          }
        }
      }
    }
  }

  startBoomerangAnim(fromCol: number, fromRow: number, toCol: number, toRow: number): void {
    this.boomerangAnim = { active: true, fromCol, fromRow, toCol, toRow, phase: 'out', progress: 0, speed: 14 };
    this.boomerangGfx.visible = true;
  }

  update(dtMs: number): void {
    try {
      if (this.state.phase !== 'playing') {
        this.statusText.text = this.state.phase === 'victory' ? '🏆 胜利! 点击继续' : '💀 失败! 点击返回';
        return;
      }

      this.lastDtMs = dtMs;

      this.logicAccum += dtMs;
      while (this.logicAccum >= 50) {
        tickMaze(this.state, 50, gameData);
        this.logicAccum -= 50;
      }

      // 清上一帧特效
      this.fxLayer2.removeChildren();

      // HUD
      const extracted = this.state.heroesExtracted;
      const enemyExtracted = this.state.enemiesExtracted;
      this.livesText.text = this.state.extractionOpen ? `🚁撤离 ${extracted}/2  👹${enemyExtracted}/2` : `⏳${Math.ceil((300000 - this.state.elapsedMs) / 1000)}s撤离`;
      const sec = Math.floor(this.state.elapsedMs / 1000);
      this.timerText.text = `⏱${Math.floor(sec / 60)}:${(sec % 60).toString().padStart(2, '0')}`;

      const sel = this.state.heroes[this.selectedHeroIdx];
      if (sel) {
        // HUD 武器显示：展示所有武器
        const parts: string[] = [];
        for (const wid of sel.allWeapons) {
          const w = gameData.weapons[wid];
          if (w) parts.push(`${w.emoji}${w.name}`);
        }
        if (sel.armorId) {
          const a = gameData.weapons[sel.armorId];
          if (a) parts.push(`${a.emoji}${a.name}`);
        }
        this.weaponText.text = parts.join(' ') || '未装备';
      }

      // 更新视野揭示
      for (const hero of this.state.heroes) {
        if (hero.lives <= 0) continue;
        this.revealAround(Math.round(hero.col), Math.round(hero.row), MAZE_HERO_VISION);
      }

      // 维度切换渲染
      if (this.state.dimension === 'realm') {
        this.drawRealm();
        this.drawWeaponBar();
        return;
      }
      if (this.state.dimension === 'gamble') {
        this.drawGamble();
        this.drawWeaponBar();
        return;
      }

      this.drawFogGfx();
      this.drawItems();
      this.drawUnits();

      // 雷神之锤被动特效：每隔一段时间在英雄附近刷蓝色冲击波
      const th = this.state.heroes[this.selectedHeroIdx];
      if (th && th.lives > 0 && th.allWeapons && th.allWeapons.includes('thunder_hammer')) {
        let nearEnemy = false;
        for (const enemy of this.state.enemies) {
          const d = Math.abs(enemy.col - th.col) + Math.abs(enemy.row - th.row);
          if (d <= th.attackRange) { nearEnemy = true; break; }
        }
        if (nearEnemy) {
          this.hammerEffectTimer += dtMs;
          if (this.hammerEffectTimer >= 500) {
            this.hammerEffectTimer = 0;
            this.slashEffects.push({
              x: th.col * MAZE_CELL + MAZE_CELL / 2,
              y: MAZE_HUD_H + th.row * MAZE_CELL + MAZE_CELL / 2,
              w: MAZE_CELL * 3, h: MAZE_CELL * 3,
              remainingMs: 500, color: 0x4488ff, shape: 'circle'
            });
          }
        }
      }

      // 滚石陷阱渲染
      for (const rock of this.state.rollingRocks) {
        if (!rock.active) {
          // 未触发，显示陷阱标记
          const rc = rock.col * MAZE_CELL + MAZE_CELL / 2;
          const rr = MAZE_HUD_H + rock.row * MAZE_CELL + MAZE_CELL / 2;
          const trapGfx = new Graphics();
          trapGfx.circle(rc, rr, MAZE_CELL / 2 - 6).fill({ color: 0x8d6e63, alpha: 0.4 });
          trapGfx.circle(rc, rr, MAZE_CELL / 2 - 6).stroke({ color: 0xff9800, width: 1, alpha: 0.5 });
          const trapLabel = new Text({ text: '⚠', style: { fontSize: 14 } });
          trapLabel.anchor.set(0.5);
          trapLabel.position.set(rc, rr);
          this.container.addChild(trapGfx);
          this.container.addChild(trapLabel);
        } else {
          // 正在滚动
          const step = Math.floor(rock.progress);
          if (step >= 6) continue;
          let rollCol = rock.col;
          let rollRow = rock.row;
          if (rock.direction === 'down') rollRow += step; else rollCol += step;
          const rc = rollCol * MAZE_CELL + MAZE_CELL / 2;
          const rr = MAZE_HUD_H + rollRow * MAZE_CELL + MAZE_CELL / 2;
          const rockGfx = new Graphics();
          rockGfx.circle(rc, rr, MAZE_CELL / 2 - 4).fill({ color: 0x795548, alpha: 0.9 });
          rockGfx.circle(rc, rr, MAZE_CELL / 2 - 4).stroke({ color: 0x5d4037, width: 2 });
          // 纹理感：两个小圈
          rockGfx.circle(rc - 3, rr - 3, 4).fill({ color: 0x8d6e63, alpha: 0.6 });
          rockGfx.circle(rc + 4, rr + 2, 3).fill({ color: 0x6d4c41, alpha: 0.5 });
          this.container.addChild(rockGfx);
          // 轨迹线
          const trailGfx = new Graphics();
          for (let s = 0; s < step; s++) {
            let tc = rock.col;
            let tr = rock.row;
            if (rock.direction === 'down') tr += s; else tc += s;
            trailGfx.circle(tc * MAZE_CELL + MAZE_CELL / 2, MAZE_HUD_H + tr * MAZE_CELL + MAZE_CELL / 2, 4).fill({ color: 0x795548, alpha: 0.3 - s * 0.04 });
          }
          this.container.addChild(trailGfx);
        }
      }

      this.updateMinimap();
      this.drawWeaponBar();

      // 敌军瞄准镜
      for (const aim of this.state.enemyAim) {
        const enemy = this.state.enemies.find(e => e.uid === aim.enemyUid);
        if (!enemy) continue;
        const hero = this.state.heroes.find(h => h.uid === aim.heroUid);
        if (!hero) continue;

        const tx = aim.targetCol * MAZE_CELL + MAZE_CELL / 2;
        const ty = MAZE_HUD_H + aim.targetRow * MAZE_CELL + MAZE_CELL / 2;
        const progress = Math.min(1, (this.state.elapsedMs - aim.startMs) / 2000);

        // 红色瞄准圈
        const aimGfx = new Graphics();
        const radius = 10 + progress * 4;
        aimGfx.circle(tx, ty, radius).stroke({ color: 0xff0000, width: 2.5, alpha: 0.8 });
        aimGfx.circle(tx, ty, 3).stroke({ color: 0xff0000, width: 2 });
        // 十字
        const s = radius + 6;
        aimGfx.rect(tx - 1, ty - s, 2, s - radius).fill({ color: 0xff0000, alpha: 0.8 });
        aimGfx.rect(tx - 1, ty + radius, 2, s - radius).fill({ color: 0xff0000, alpha: 0.8 });
        aimGfx.rect(tx - s, ty - 1, s - radius, 2).fill({ color: 0xff0000, alpha: 0.8 });
        aimGfx.rect(tx + radius, ty - 1, s - radius, 2).fill({ color: 0xff0000, alpha: 0.8 });
        this.container.addChild(aimGfx);

        // 敌军英雄 emoji 在圈里
        const enemyDef = gameData.heroes[enemy.defId];
        if (enemyDef) {
          const emoji = new Text({ text: enemyDef.emoji, style: { fontSize: 14 } });
          emoji.anchor.set(0.5);
          emoji.position.set(tx, ty);
          this.container.addChild(emoji);
        }
      }

      // 敌军回旋镖虚线
      for (const aim of this.state.enemyAim) {
        const weapon = gameData.weapons[aim.weaponId];
        if (!weapon || weapon.id !== 'boomerang') continue;
        const enemy = this.state.enemies.find(e => e.uid === aim.enemyUid);
        if (!enemy) continue;

        const fromX = enemy.col * MAZE_CELL + MAZE_CELL / 2;
        const fromY = MAZE_HUD_H + enemy.row * MAZE_CELL + MAZE_CELL / 2;
        const toX = aim.targetCol * MAZE_CELL + MAZE_CELL / 2;
        const toY = MAZE_HUD_H + aim.targetRow * MAZE_CELL + MAZE_CELL / 2;

        const dash = new Graphics();
        const segments = 8;
        for (let i = 0; i < segments; i++) {
          if (i % 2 === 0) {
            const t0 = i / segments;
            const t1 = (i + 1) / segments;
            dash.moveTo(fromX + (toX - fromX) * t0, fromY + (toY - fromY) * t0);
            dash.lineTo(fromX + (toX - fromX) * t1, fromY + (toY - fromY) * t1);
          }
        }
        dash.stroke({ color: 0xff9800, width: 2, alpha: 0.6 });
        this.container.addChild(dash);
      }

      // 回旋镖动画
      if (this.boomerangAnim.active) {
        const anim = this.boomerangAnim;
        anim.progress += anim.speed * (dtMs / 1000);
        const totalDist = Math.abs(anim.toCol - anim.fromCol) + Math.abs(anim.toRow - anim.fromRow);

        let cx: number, cy: number;
        if (anim.phase === 'out') {
          const t = Math.min(1, anim.progress / totalDist);
          cx = (anim.fromCol + (anim.toCol - anim.fromCol) * t) * MAZE_CELL + MAZE_CELL / 2;
          cy = (anim.fromRow + (anim.toRow - anim.fromRow) * t) * MAZE_CELL + MAZE_CELL / 2 + MAZE_HUD_H;
          if (t >= 1) { anim.phase = 'back'; anim.progress = 0; }
        } else {
          const t = Math.min(1, anim.progress / totalDist);
          cx = (anim.toCol + (anim.fromCol - anim.toCol) * t) * MAZE_CELL + MAZE_CELL / 2;
          cy = (anim.toRow + (anim.fromRow - anim.toRow) * t) * MAZE_CELL + MAZE_CELL / 2 + MAZE_HUD_H;
          if (t >= 1) { anim.active = false; this.boomerangGfx.visible = false; }
        }

        this.boomerangGfx.clear();
        const angle = anim.progress * 12;
        const pts: { x: number; y: number }[] = [];
        const arms = 3;
        for (let i = 0; i < arms; i++) {
          const a = angle + (i * Math.PI * 2 / arms);
          const tipX = cx + Math.cos(a) * 8;
          const tipY = cy + Math.sin(a) * 8;
          pts.push({ x: tipX, y: tipY });
        }
        this.boomerangGfx.moveTo(pts[0]!.x, pts[0]!.y);
        for (let i = 1; i < pts.length; i++) {
          this.boomerangGfx.lineTo(pts[i]!.x, pts[i]!.y);
        }
        this.boomerangGfx.lineTo(pts[0]!.x, pts[0]!.y);
        this.boomerangGfx.fill({ color: 0xff9800, alpha: 0.9 });
        this.boomerangGfx.stroke({ color: 0xff6600, width: 1.5 });

        // 烈焰回旋镖火焰拖尾
        const trailDir = anim.phase === 'out'
          ? { x: anim.toCol - anim.fromCol, y: anim.toRow - anim.fromRow }
          : { x: anim.fromCol - anim.toCol, y: anim.fromRow - anim.toRow };
        const trailLen = Math.sqrt(trailDir.x * trailDir.x + trailDir.y * trailDir.y) || 1;
        const ndx = trailDir.x / trailLen;
        const ndy = trailDir.y / trailLen;
        for (let t = 0; t < 4; t++) {
          const tx = cx - ndx * MAZE_CELL * (t + 1) * 0.8;
          const ty = cy - ndy * MAZE_CELL * (t + 1) * 0.8;
          const trailAlpha = (0.5 - t * 0.12);
          this.boomerangGfx.circle(tx + (Math.random() - 0.5) * 4, ty + (Math.random() - 0.5) * 4, 3 - t * 0.5)
            .fill({ color: 0xff6600, alpha: trailAlpha });
        }
      }

      // 狙击准星
      if (this.state.aimingMode) {
        this.crosshairGfx.visible = true;
        this.crosshairGfx.clear();
        const aimTarget = (this.state as any).aimTarget;
        const cx = aimTarget?.x ?? APP_W / 2;
        const cy = aimTarget?.y ?? (MAZE_HUD_H + MAZE_H / 2);
        const s = 14;
        this.crosshairGfx.rect(cx - 1.5, cy - s - 6, 3, s).fill({ color: 0xff0000 });
        this.crosshairGfx.rect(cx - 1.5, cy + 6, 3, s).fill({ color: 0xff0000 });
        this.crosshairGfx.rect(cx - s - 6, cy - 1.5, s, 3).fill({ color: 0xff0000 });
        this.crosshairGfx.rect(cx + 6, cy - 1.5, s, 3).fill({ color: 0xff0000 });
        this.crosshairGfx.circle(cx, cy, 4).stroke({ color: 0xff0000, width: 2 });
        // 掏空中心
        this.crosshairGfx.circle(cx, cy, 2).fill({ color: 0x000000, alpha: 0.0 });
      } else {
        this.crosshairGfx.visible = false;
      }

      // 点击标记渐隐
      if (this.clickMarker.visible) {
        this.clickMarker.alpha -= dtMs / 500;
        if (this.clickMarker.alpha <= 0) this.clickMarker.visible = false;
      }

      const phase = this.state.phase as string;
      if (phase === 'defeat') {
        this.statusText.text = '💀 敌军先撤离! 点击返回';
      }

    } catch (e) {
      console.error('[MazeScene] update error:', e);
    }
  }

  private drawWeaponBar(): void {
    this.weaponBar.removeChildren();
    const hero = this.state.heroes[this.selectedHeroIdx];
    if (!hero) return;
    const hasWeapons = !!(hero.allWeapons && hero.allWeapons.length > 0);

    const barBg = new Graphics();
    barBg.rect(0, 0, APP_W, 24).fill({ color: 0x1a1a1a, alpha: 0.9 });
    this.weaponBar.addChild(barBg);

    let wx = 4;
    if (hasWeapons) {
    for (const wid of hero.allWeapons!) {
      const w = gameData.weapons[wid];
      if (!w) continue;

      const qualityColor = WEAPON_QUALITY_COLORS[w.quality] ?? 0x888888;
      const isActive = hero.activeWeaponSlots ? Object.values(hero.activeWeaponSlots).includes(wid) : false;

      const box = new Container();
      box.position.set(wx, 2);
      box.eventMode = 'static';
      box.cursor = 'pointer';

      const bg = new Graphics();
      bg.roundRect(0, 0, 90, 20, 3).fill({ color: qualityColor, alpha: 0.7 });
      if (isActive) {
        bg.roundRect(0, 0, 90, 20, 3).stroke({ color: 0xffd700, width: 3 });
      }
      box.addChild(bg);

      const keyHint = getWeaponKeyHint(w);
      const label = new Text({ text: `${w.emoji} ${keyHint}`, style: { fontSize: 8, fill: 0xffffff } });
      label.position.set(2, 1);
      box.addChild(label);

      const nameLabel = new Text({ text: w.name.slice(0, 5), style: { fontSize: 7, fill: 0xcccccc } });
      nameLabel.position.set(2, 12);
      box.addChild(nameLabel);

      // 弹药显示
      if (w.activeUses !== undefined && w.activeUses < 999) {
        const ammoText = new Text({ text: `x${w.activeUses}`, style: { fontSize: 7, fill: 0xff9800, fontWeight: 'bold' } });
        ammoText.position.set(72, 12);
        box.addChild(ammoText);
      }

      // 绑定按钮 [+]
      const bindBtn = new Text({ text: '[+]', style: { fontSize: 7, fill: 0x888888 } });
      bindBtn.position.set(78, 1);
      bindBtn.eventMode = 'static';
      bindBtn.cursor = 'pointer';
      bindBtn.on('pointertap', (e: any) => {
        e.stopPropagation?.();
        if (this.state.bindingMode) {
          // 取消绑定模式
          this.state.bindingMode = false;
          this.state.bindingWeaponId = null;
          this.statusText.text = '';
        } else {
          this.state.bindingMode = true;
          this.state.bindingWeaponId = wid;
          const w2 = gameData.weapons[wid];
          this.statusText.text = `🔑 为${w2?.name ?? wid}按新键...`;
        }
      });
      box.addChild(bindBtn);

      const wid2 = wid;
      box.on('pointertap', () => {
        console.log('CLICKED:', wid2);
        if (!hero.activeWeaponSlots) (hero as any).activeWeaponSlots = {};
        const weapon = gameData.weapons[wid2];
        if (!weapon || !weapon.activeSkill) return;
        let slot = 'g';
        if (weapon.activeSkill === 'sniper') slot = 'f';
        else if (weapon.activeSkill === 'grenade' || weapon.activeSkill === 'rocket') slot = 'g';
        else if (weapon.activeSkill === 'heal' || weapon.activeSkill === 'smoke' || weapon.activeSkill === 'freeze_all' || weapon.activeSkill === 'nuke') slot = 'r';
        else if (weapon.activeSkill === 'portal' || weapon.activeSkill === 'hook' || weapon.activeSkill === 'mine') slot = 'q';
        if (hero.activeWeaponSlots[slot] === wid2) {
          delete hero.activeWeaponSlots[slot];
        } else {
          hero.activeWeaponSlots[slot] = wid2;
        }
      });

      this.weaponBar.addChild(box);
      wx += 94;
    }
    } // end if (hasWeapons)

    // 英雄信息：HP 和命数
    const stats = getMazeHeroStats(hero, gameData);
    const infoX = wx + 8;
    const hpRatio = stats.maxHp > 0 ? hero.hp / stats.maxHp : 0;
    const hpText = new Text({
      text: `❤️${Math.floor(hero.hp)}/${stats.maxHp} 🗡️${stats.attackDamage} 命:${'❤️'.repeat(Math.max(0, hero.lives))}`,
      style: { fontFamily: 'monospace', fontSize: 9, fill: UI_THEME.parchment },
    });
    hpText.position.set(infoX, 4);
    this.weaponBar.addChild(hpText);

    // HP 条
    const hpBarGfx = new Graphics();
    hpBarGfx.rect(infoX, 16, 80, 4).fill({ color: 0x333333 });
    hpBarGfx.rect(infoX, 16, Math.max(1, 80 * hpRatio), 4).fill({ color: hpRatio > 0.5 ? 0x6abf69 : hpRatio > 0.25 ? 0xff9800 : 0xff5252 });
    this.weaponBar.addChild(hpBarGfx);
  }

  private drawItems(): void {
    this.itemLayer.removeChildren();

    // 锻造台
    if (this.state.forgePos) {
      const fp = this.state.forgePos;
      if (this.state.maze[fp.row]?.[fp.col]?.revealed) {
        const bg = new Graphics();
        const fx = fp.col * MAZE_CELL;
        const fy = fp.row * MAZE_CELL;
        bg.rect(fx, fy, MAZE_CELL, MAZE_CELL).fill({ color: 0xffd700, alpha: 0.2 });
        this.itemLayer.addChild(bg);

        const t = new Text({ text: '🔧', style: { fontSize: 22 } });
        t.position.set(fx + 6, fy + 4);
        this.itemLayer.addChild(t);

        const label = new Text({ text: '锻造台', style: { fontFamily: 'monospace', fontSize: 8, fill: 0xffd700 } });
        label.position.set(fx + 2, fy + MAZE_CELL - 12);
        this.itemLayer.addChild(label);
      }
    }

    // 物资和物品
    for (const item of this.state.items) {
      if (item.pickedUp) continue;
      const cellRevealed = this.state.maze[item.row]?.[item.col]?.revealed ?? false;

      const x = item.col * MAZE_CELL;
      const y = item.row * MAZE_CELL;
      const pulse = Math.sin(this.state.elapsedMs / 300) * 0.3 + 0.7;
      const glowAlpha = cellRevealed ? pulse : pulse * 0.4; // 未揭示区域微光

      switch (item.type) {
        case 'supply_crate': {
          const bg = new Graphics();
          bg.roundRect(x + 2, y + 2, MAZE_CELL - 4, MAZE_CELL - 4, 4)
            .fill({ color: 0x8d6e63, alpha: glowAlpha * 0.5 });
          bg.roundRect(x + 2, y + 2, MAZE_CELL - 4, MAZE_CELL - 4, 4)
            .stroke({ color: 0xa08060, width: 1.5, alpha: glowAlpha });
          this.itemLayer.addChild(bg);
          const t = new Text({ text: '📦', style: { fontSize: 18 } });
          t.alpha = glowAlpha;
          t.anchor.set(0.5);
          t.position.set(x + MAZE_CELL / 2, y + MAZE_CELL / 2 - 2);
          this.itemLayer.addChild(t);
          if (cellRevealed) {
            const label = new Text({ text: '物资', style: { fontFamily: 'monospace', fontSize: 7, fill: 0xcccccc } });
            label.position.set(x + 4, y + MAZE_CELL - 12);
            this.itemLayer.addChild(label);
          }
          break;
        }
        case 'airdrop': {
          const circle = new Graphics();
          circle.circle(x + MAZE_CELL / 2, y + MAZE_CELL / 2, MAZE_CELL / 2 - 2)
            .stroke({ color: 0x42a5f5, width: 2, alpha: glowAlpha });
          this.itemLayer.addChild(circle);
          const t = new Text({ text: '🪂', style: { fontSize: 18 } });
          t.alpha = glowAlpha;
          t.anchor.set(0.5);
          t.position.set(x + MAZE_CELL / 2, y + MAZE_CELL / 2 - 2);
          this.itemLayer.addChild(t);
          if (cellRevealed) {
            const label = new Text({ text: '空投', style: { fontFamily: 'monospace', fontSize: 7, fill: 0x42a5f5 } });
            label.position.set(x + 4, y + MAZE_CELL - 12);
            this.itemLayer.addChild(label);
          }
          break;
        }
        case 'health_pack': {
          const t = new Text({ text: '💚', style: { fontSize: 18 } });
          t.alpha = glowAlpha;
          t.anchor.set(0.5);
          t.position.set(x + MAZE_CELL / 2, y + MAZE_CELL / 2);
          this.itemLayer.addChild(t);
          if (cellRevealed) {
            const label = new Text({ text: '血包', style: { fontFamily: 'monospace', fontSize: 7, fill: 0xff5252 } });
            label.position.set(x + 4, y + MAZE_CELL - 12);
            this.itemLayer.addChild(label);
          }
          break;
        }
        case 'weapon_crate': {
          const bg = new Graphics();
          bg.roundRect(x + 2, y + 2, MAZE_CELL - 4, MAZE_CELL - 4, 4)
            .fill({ color: 0xffd700, alpha: glowAlpha * 0.4 });
          this.itemLayer.addChild(bg);
          const t = new Text({ text: '🔫', style: { fontSize: 20 } });
          t.alpha = glowAlpha;
          t.anchor.set(0.5);
          t.position.set(x + MAZE_CELL / 2, y + MAZE_CELL / 2);
          this.itemLayer.addChild(t);
          break;
        }
      }
    }

    // 撤离点
    if (this.state.extractionPos) {
      const ep = this.state.extractionPos;
      const ex = ep.col * MAZE_CELL;
      const ey = ep.row * MAZE_CELL;
      if (this.state.maze[ep.row]?.[ep.col]?.revealed) {
        if (this.state.extractionOpen) {
          const pulse = Math.sin(this.state.elapsedMs / 400) * 0.5 + 0.5;
          const g2 = new Graphics();
          g2.rect(ex, ey, MAZE_CELL, MAZE_CELL).fill({ color: 0x00ff00, alpha: 0.3 * pulse });
          g2.rect(ex, ey, MAZE_CELL, MAZE_CELL).stroke({ color: 0x00ff00, width: 3, alpha: pulse });
          this.itemLayer.addChild(g2);
          const t2 = new Text({ text: '撤离点', style: { fontFamily: 'serif', fontSize: 8, fill: 0xffffff, fontWeight: 'bold' } });
          t2.position.set(ex + 2, ey + MAZE_CELL / 2 - 6);
          this.itemLayer.addChild(t2);
        } else {
          const g2 = new Graphics();
          g2.rect(ex, ey, MAZE_CELL, MAZE_CELL).fill({ color: 0x555555, alpha: 0.5 });
          const t2 = new Text({ text: '撤离点', style: { fontFamily: 'serif', fontSize: 8, fill: 0x888888 } });
          t2.position.set(ex + 2, ey + MAZE_CELL / 2 - 6);
          this.itemLayer.addChild(t2);
        }
      }
    }

    // 补给站
    for (const sp of this.state.supplyPoints) {
      if (sp.used) continue;
      if (!this.state.maze[sp.row]?.[sp.col]?.revealed) continue;
      const sx = sp.col * MAZE_CELL;
      const sy = sp.row * MAZE_CELL;
      const g3 = new Graphics();
      g3.rect(sx, sy, MAZE_CELL, MAZE_CELL).fill({ color: 0xff5252, alpha: 0.25 });
      this.itemLayer.addChild(g3);
      const t3 = new Text({ text: '💚', style: { fontSize: 18 } });
      t3.anchor.set(0.5);
      t3.position.set(sx + MAZE_CELL / 2, sy + MAZE_CELL / 2);
      this.itemLayer.addChild(t3);
      const label = new Text({ text: '补给', style: { fontFamily: 'monospace', fontSize: 7, fill: 0xff5252 } });
      label.position.set(sx + 4, sy + MAZE_CELL - 12);
      this.itemLayer.addChild(label);
    }

    // 传送门
    for (const portal of this.state.portals) {
      if (!this.state.maze[portal.row]?.[portal.col]?.revealed) continue;
      if (!portal.active) {
        // 未激活：灰色
        const g = new Graphics();
        g.rect(portal.col * MAZE_CELL, portal.row * MAZE_CELL, MAZE_CELL, MAZE_CELL).fill({ color: 0x444444, alpha: 0.4 });
        this.itemLayer.addChild(g);
      } else {
        const px = portal.col * MAZE_CELL;
        const py = portal.row * MAZE_CELL;

        // 底座（比门框宽）
        const baseW = MAZE_CELL + 8;
        const baseH = 6;
        const baseX = px - 4;
        const baseY = py + MAZE_CELL - baseH;
        const base = new Graphics();
        base.rect(baseX, baseY, baseW, baseH).fill({ color: 0x111111 });
        base.rect(baseX, baseY, baseW, baseH).stroke({ color: 0x333333, width: 1 });
        this.itemLayer.addChild(base);

        // 门框（黑色粗边框，中间透明）
        const frame = new Graphics();
        frame.rect(px + 2, py + 2, MAZE_CELL - 4, MAZE_CELL - 8).stroke({ color: 0x111111, width: 3 });
        this.itemLayer.addChild(frame);

        // 检查是否两个同类型门都已激活（都有脉冲）
        const sameTypePortals = this.state.portals.filter(p => p.type === portal.type && p.active);
        if (sameTypePortals.length >= 2) {
          // 紫色脉冲
          const pulse = Math.sin(this.state.elapsedMs / 200) * 0.4 + 0.6;
          const cx = px + MAZE_CELL / 2;
          const cy = py + MAZE_CELL / 2;
          const pulseG = new Graphics();
          for (let r = 3; r <= MAZE_CELL / 2 - 2; r += 3) {
            const a = pulse * (1 - r / (MAZE_CELL / 2));
            pulseG.circle(cx, cy, r).stroke({ color: 0xab47bc, width: 1.5, alpha: a });
          }
          this.itemLayer.addChild(pulseG);
        }

        const emoji = new Text({ text: portal.type === 'realm' ? '🌀' : '🚪', style: { fontSize: 16 } });
        emoji.anchor.set(0.5);
        emoji.position.set(px + MAZE_CELL / 2, py + MAZE_CELL / 2 - 4);
        this.itemLayer.addChild(emoji);
      }
    }
  }

  private drawUnits(): void {
    this.unitLayer.removeChildren();
    this.fxLayer.removeChildren();

    // 重生点
    for (const spawn of this.state.playerSpawns) {
      if (!this.state.maze[spawn.row]?.[spawn.col]?.revealed) continue;
      const x = spawn.col * MAZE_CELL;
      const y = spawn.row * MAZE_CELL;
      const marker = new Graphics();
      marker.rect(x, y, MAZE_CELL, MAZE_CELL)
        .stroke({ color: 0x6abf69, width: 2, alpha: 0.5 });
      this.unitLayer.addChild(marker);
      const label = new Text({ text: '⛺重生', style: { fontFamily: 'monospace', fontSize: 8, fill: 0x6abf69 } });
      label.position.set(x + 2, y + 2);
      this.unitLayer.addChild(label);
    }

    // 敌人重生点
    for (const spawn of this.state.enemySpawns) {
      if (!this.state.maze[spawn.row]?.[spawn.col]?.revealed) continue;
      const x = spawn.col * MAZE_CELL;
      const y = spawn.row * MAZE_CELL;
      const marker = new Graphics();
      marker.rect(x, y, MAZE_CELL, MAZE_CELL)
        .stroke({ color: 0xff5252, width: 1.5, alpha: 0.4 });
      this.unitLayer.addChild(marker);
    }

    // 英雄
    for (const hero of this.state.heroes) {
      if (hero.lives <= 0) continue;
      const hc = Math.round(hero.col);
      const hr = Math.round(hero.row);
      if (!this.state.maze[hr]?.[hc]?.revealed) continue;

      const heroDef = gameData.heroes[hero.defId];
      if (!heroDef) continue;

      // 无敌闪烁
      if (hero.invincibleUntilMs > 0 && this.state.elapsedMs < hero.invincibleUntilMs) {
        if (Math.floor(this.state.elapsedMs / 150) % 2 === 0) continue;
      }

      const isSelected = hero.uid === this.state.heroes[this.selectedHeroIdx]?.uid;
      const cx = hero.col * MAZE_CELL + MAZE_CELL / 2;
      const cy = hero.row * MAZE_CELL + MAZE_CELL / 2;
      const r = MAZE_CELL / 2 - 3;

      // 选择高亮
      if (isSelected) {
        const glow = new Graphics();
        glow.circle(cx, cy, r + 4).fill({ color: 0xffd700, alpha: 0.3 });
        this.unitLayer.addChild(glow);
      }

      // 英雄圆圈
      const g = new Graphics();
      g.circle(cx, cy, r).fill({ color: 0x6abf69, alpha: 0.9 });
      if (isSelected) {
        g.circle(cx, cy, r).stroke({ color: 0xffd700, width: 2.5 });
      }
      this.unitLayer.addChild(g);

      // 移动路径
      if (isSelected && hero.movePath.length > 0) {
        const pathGfx = new Graphics();
        pathGfx.moveTo(cx, cy);
        for (const wp of hero.movePath.slice(0, 8)) {
          pathGfx.lineTo(wp.col * MAZE_CELL + MAZE_CELL / 2, wp.row * MAZE_CELL + MAZE_CELL / 2);
        }
        pathGfx.stroke({ color: 0xffd700, width: 2, alpha: 0.5 });
        this.unitLayer.addChild(pathGfx);
      }

      // Emoji
      const emoji = new Text({ text: heroDef.emoji, style: { fontSize: 20 } });
      emoji.anchor.set(0.5);
      emoji.position.set(cx, cy - 3);
      this.unitLayer.addChild(emoji);

      // HP条
      const stats = getMazeHeroStats(hero, gameData);
      const hpW = (MAZE_CELL - 8) * Math.max(0, hero.hp) / stats.maxHp;
      const hpBar = new Graphics();
      hpBar.rect(hero.col * MAZE_CELL + 4, hero.row * MAZE_CELL + MAZE_CELL - 8, Math.max(1, hpW), 3)
        .fill({ color: 0x6abf69 });
      this.unitLayer.addChild(hpBar);

      // 名字标签
      const label = new Text({
        text: heroDef.name,
        style: { fontFamily: 'monospace', fontSize: 7, fill: 0xffffff },
      });
      label.position.set(hero.col * MAZE_CELL + 2, hero.row * MAZE_CELL + 2);
      this.unitLayer.addChild(label);
    }

    // 敌人
    for (const enemy of this.state.enemies) {
      const ec = Math.round(enemy.col);
      const er = Math.round(enemy.row);
      if (!this.state.maze[er]?.[ec]?.revealed) continue;

      const edef = gameData.heroes[enemy.defId];
      const cx = enemy.col * MAZE_CELL + MAZE_CELL / 2;
      const cy = enemy.row * MAZE_CELL + MAZE_CELL / 2;
      const r = MAZE_CELL / 2 - 4;

      const g = new Graphics();
      g.circle(cx, cy, r).fill({ color: 0xe57373, alpha: 0.9 });
      this.unitLayer.addChild(g);

      const emoji = new Text({ text: edef?.emoji ?? '👹', style: { fontSize: 16 } });
      emoji.anchor.set(0.5);
      emoji.position.set(cx, cy - 2);
      this.unitLayer.addChild(emoji);

      // HP条
      const hpW = (MAZE_CELL - 8) * Math.max(0, enemy.hp) / enemy.maxHp;
      const hpBar = new Graphics();
      hpBar.rect(enemy.col * MAZE_CELL + 4, enemy.row * MAZE_CELL + MAZE_CELL - 8, Math.max(1, hpW), 3)
        .fill({ color: 0xff5252 });
      this.unitLayer.addChild(hpBar);

      // 行为图标
      const behaviorEmoji: Record<string, string> = { hunt: '🐺', camp: '🎯', loot: '💰', ambush: '👻' };
      const bLabel = new Text({
        text: behaviorEmoji[enemy.behavior] ?? '',
        style: { fontSize: 8 },
      });
      bLabel.position.set(enemy.col * MAZE_CELL + 2, enemy.row * MAZE_CELL + 2);
      this.unitLayer.addChild(bLabel);

      // 传世武器光环
      if (enemy.weaponId) {
        const ew = gameData.weapons[enemy.weaponId];
        if (ew && ew.enemyOnly) {
          const pulse = Math.sin(this.state.elapsedMs / 300) * 0.5 + 0.5;
          const glowColor = ew.quality === 'gold' ? 0xffd700 : ew.quality === 'red' ? 0xff5252 : 0xab47bc;
          const glowGfx = new Graphics();
          glowGfx.circle(cx, cy, r + 3).stroke({ color: glowColor, width: 2.5, alpha: pulse });
          this.unitLayer.addChild(glowGfx);
        }
      }
    }

    // 漂浮文字
    for (const ft of this.state.floatingTexts) {
      const t = new Text({
        text: ft.text,
        style: { fontSize: 11, fill: ft.color, fontWeight: 'bold' },
      });
      const rise = Math.max(0, (1200 - ft.remainingMs)) / 1200 * 24;
      t.position.set(ft.x, ft.y - rise);
      t.alpha = Math.min(1, ft.remainingMs / 300);
      this.fxLayer.addChild(t);
    }

    // 曳光弹
    for (let i = this.bulletTrails.length - 1; i >= 0; i--) {
      const bt = this.bulletTrails[i]!;
      bt.remainingMs -= this.lastDtMs;
      if (bt.remainingMs <= 0) { this.bulletTrails.splice(i, 1); continue; }
      const g = new Graphics();
      g.moveTo(bt.x1, bt.y1);
      g.lineTo(bt.x2, bt.y2);
      g.stroke({ color: bt.color, width: bt.size, alpha: bt.remainingMs / 300 });
      this.fxLayer2.addChild(g);
    }

    // 刀剑光波
    for (let i = this.slashEffects.length - 1; i >= 0; i--) {
      const sf = this.slashEffects[i]!;
      sf.remainingMs -= this.lastDtMs;
      if (sf.remainingMs <= 0) { this.slashEffects.splice(i, 1); continue; }
      const g = new Graphics();
      const alpha = sf.remainingMs / 400;
      if (sf.shape === 'line') {
        g.moveTo(sf.x, sf.y);
        g.lineTo(sf.w, sf.h);
        g.stroke({ color: sf.color, width: 4, alpha });
      } else if (sf.shape === 'circle') {
        g.circle(sf.x, sf.y, sf.w / 2 * (1 - alpha * 0.3));
        g.stroke({ color: sf.color, width: 3, alpha });
      } else {
        // arc
        g.arc(sf.x, sf.y, sf.w / 2, -0.3, 0.3);
        g.stroke({ color: sf.color, width: 4, alpha });
      }
      this.fxLayer2.addChild(g);
    }
  }

  private updateMinimap(): void {
    this.minimapGfx.clear();

    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        const cell = this.state.maze[r]![c]!;
        if (cell.type === 'wall') {
          this.minimapGfx.rect(
            c * MAZE_MINIMAP_CELL, r * MAZE_MINIMAP_CELL,
            MAZE_MINIMAP_CELL, MAZE_MINIMAP_CELL,
          ).fill({ color: cell.revealed ? 0x3d2b1a : 0x111111 });
        } else {
          this.minimapGfx.rect(
            c * MAZE_MINIMAP_CELL, r * MAZE_MINIMAP_CELL,
            MAZE_MINIMAP_CELL, MAZE_MINIMAP_CELL,
          ).fill({ color: cell.revealed ? 0x7a6a58 : 0x111111 });
        }
      }
    }

    // 英雄位置
    for (const hero of this.state.heroes) {
      if (hero.lives <= 0) continue;
      this.minimapGfx.rect(
        Math.round(hero.col) * MAZE_MINIMAP_CELL,
        Math.round(hero.row) * MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL, MAZE_MINIMAP_CELL,
      ).fill({ color: 0x6abf69 });
    }

    // 敌人位置
    for (const enemy of this.state.enemies) {
      this.minimapGfx.rect(
        Math.round(enemy.col) * MAZE_MINIMAP_CELL,
        Math.round(enemy.row) * MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL, MAZE_MINIMAP_CELL,
      ).fill({ color: 0xff5252 });
    }

    // 物品位置
    for (const item of this.state.items) {
      if (item.pickedUp) continue;
      if (!this.state.maze[item.row]?.[item.col]?.revealed) continue;
      let ic = 0xffd700;
      if (item.type === 'airdrop') ic = 0x42a5f5;
      if (item.type === 'health_pack') ic = 0xff5252;
      this.minimapGfx.rect(
        item.col * MAZE_MINIMAP_CELL, item.row * MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL, MAZE_MINIMAP_CELL,
      ).fill({ color: ic });
    }

    // 锻造台
    if (this.state.forgePos) {
      this.minimapGfx.rect(
        this.state.forgePos.col * MAZE_MINIMAP_CELL,
        this.state.forgePos.row * MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL, MAZE_MINIMAP_CELL,
      ).fill({ color: 0xff9800 });
    }
  }

  private drawRealm(): void {
    // 清除渲染层
    this.mazeGfx.clear();
    this.fogGfx.clear();
    this.itemLayer.removeChildren();
    this.unitLayer.removeChildren();
    this.fxLayer.removeChildren();

    const cells = this.state.realmCells!;
    const cols = cells[0]?.length ?? 0;
    const rows = cells.length;

    // 背景
    this.mazeGfx.rect(0, 0, MAZE_W, MAZE_H).fill({ color: 0x1a0a2e });
    this.mazeGfx.rect(-2, -2, cols * MAZE_CELL + 4, rows * MAZE_CELL + 4)
      .stroke({ color: 0xab47bc, width: 3 });

    // 画格子
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * MAZE_CELL;
        const y = r * MAZE_CELL;
        this.mazeGfx.rect(x, y, MAZE_CELL, MAZE_CELL).fill({ color: 0x2d1b4e, alpha: 0.8 });
        this.mazeGfx.rect(x, y, MAZE_CELL, MAZE_CELL).stroke({ color: 0x4a3070, width: 1 });
      }
    }

    // 物资箱
    for (const item of this.state.realmItems!) {
      if (item.pickedUp) continue;
      const x = item.col * MAZE_CELL;
      const y = item.row * MAZE_CELL;
      const bg = new Graphics();
      bg.roundRect(x + 2, y + 2, MAZE_CELL - 4, MAZE_CELL - 4, 4)
        .fill({ color: 0x8d6e63, alpha: 0.6 });
      this.itemLayer.addChild(bg);
      const t = new Text({ text: '📦', style: { fontSize: 20 } });
      t.anchor.set(0.5);
      t.position.set(x + MAZE_CELL / 2, y + MAZE_CELL / 2);
      this.itemLayer.addChild(t);
    }

    // 怪物
    for (const enemy of this.state.realmEnemies!) {
      const x = enemy.col * MAZE_CELL + MAZE_CELL / 2;
      const y = enemy.row * MAZE_CELL + MAZE_CELL / 2;
      const g = new Graphics();
      g.circle(x, y, MAZE_CELL / 2 - 4).fill({ color: 0xe57373, alpha: 0.9 });
      this.unitLayer.addChild(g);
      const edef = gameData.heroes[enemy.defId];
      const emoji = new Text({ text: edef?.emoji ?? '👹', style: { fontSize: 16 } });
      emoji.anchor.set(0.5);
      emoji.position.set(x, y - 2);
      this.unitLayer.addChild(emoji);
    }

    // 英雄
    const hero = this.state.heroes.find(h => h.uid === this.state.activeHeroUid);
    if (hero && hero.lives > 0) {
      const hx = hero.col * MAZE_CELL + MAZE_CELL / 2;
      const hy = hero.row * MAZE_CELL + MAZE_CELL / 2;
      const heroDef = gameData.heroes[hero.defId];
      const g = new Graphics();
      g.circle(hx, hy, MAZE_CELL / 2 - 2).fill({ color: 0x6abf69, alpha: 0.9 });
      this.unitLayer.addChild(g);
      if (heroDef) {
        const e = new Text({ text: heroDef.emoji, style: { fontSize: 18 } });
        e.anchor.set(0.5);
        e.position.set(hx, hy - 2);
        this.unitLayer.addChild(e);
      }
    }

    // 出口 (0,0) — 绿色大框 + 大字
    const exitGfx = new Graphics();
    exitGfx.rect(0, 0, MAZE_CELL * 2, MAZE_CELL * 2).fill({ color: 0x00ff00, alpha: 0.3 });
    exitGfx.rect(0, 0, MAZE_CELL * 2, MAZE_CELL * 2).stroke({ color: 0x00ff00, width: 3 });
    this.itemLayer.addChild(exitGfx);
    const exitTxt = new Text({ text: '出口', style: { fontSize: 14, fill: 0x00ff00, fontWeight: 'bold' } });
    exitTxt.anchor.set(0.5);
    exitTxt.position.set(MAZE_CELL, MAZE_CELL);
    this.itemLayer.addChild(exitTxt);

    // 飘字
    for (const ft of this.state.floatingTexts) {
      const t = new Text({
        text: ft.text,
        style: { fontSize: 11, fill: ft.color, fontWeight: 'bold' },
      });
      const rise = Math.max(0, (1200 - ft.remainingMs)) / 1200 * 24;
      t.position.set(ft.x, ft.y - rise);
      t.alpha = Math.min(1, ft.remainingMs / 300);
      this.fxLayer.addChild(t);
    }
  }

  private drawGamble(): void {
    this.mazeGfx.clear();
    this.fogGfx.clear();
    this.itemLayer.removeChildren();
    this.unitLayer.removeChildren();
    this.fxLayer.removeChildren();

    const cells = this.state.gambleCells!;
    const cols = cells[0]?.length ?? 0;
    const rows = cells.length;

    // 背景
    this.mazeGfx.rect(0, 0, MAZE_W, MAZE_H).fill({ color: 0x1a1a0a });
    this.mazeGfx.rect(-2, -2, cols * MAZE_CELL + 4, rows * MAZE_CELL + 4)
      .stroke({ color: 0xffd700, width: 3 });

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * MAZE_CELL;
        const y = r * MAZE_CELL;
        this.mazeGfx.rect(x, y, MAZE_CELL, MAZE_CELL).fill({ color: 0x3d2b1a, alpha: 0.8 });
        this.mazeGfx.rect(x, y, MAZE_CELL, MAZE_CELL).stroke({ color: 0x6a5030, width: 1 });
      }
    }

    // 所有撤离点统一外观（真假不分）
    for (const ep of this.state.gambleExtractionPoints!) {
      if (ep.used) continue;
      const x = ep.col * MAZE_CELL;
      const y = ep.row * MAZE_CELL;
      const pulse = Math.sin(this.state.elapsedMs / 400) * 0.5 + 0.5;
      const g2 = new Graphics();
      g2.rect(x, y, MAZE_CELL, MAZE_CELL).fill({ color: 0x00ff00, alpha: 0.3 * pulse });
      g2.rect(x, y, MAZE_CELL, MAZE_CELL).stroke({ color: 0x00ff00, width: 3, alpha: pulse });
      this.itemLayer.addChild(g2);
      const t2 = new Text({ text: '撤离点', style: { fontSize: 8, fill: 0xffffff, fontWeight: 'bold' } });
      t2.position.set(x + 2, y + MAZE_CELL / 2 - 6);
      this.itemLayer.addChild(t2);
    }

    // 英雄
    const hero = this.state.heroes.find(h => h.uid === this.state.activeHeroUid);
    if (hero && hero.lives > 0) {
      const hx = hero.col * MAZE_CELL + MAZE_CELL / 2;
      const hy = hero.row * MAZE_CELL + MAZE_CELL / 2;
      const heroDef = gameData.heroes[hero.defId];
      const g = new Graphics();
      g.circle(hx, hy, MAZE_CELL / 2 - 2).fill({ color: 0x6abf69, alpha: 0.9 });
      this.unitLayer.addChild(g);
      if (heroDef) {
        const e = new Text({ text: heroDef.emoji, style: { fontSize: 18 } });
        e.anchor.set(0.5);
        e.position.set(hx, hy - 2);
        this.unitLayer.addChild(e);
      }
    }

    // 出口 (4,4) — 绿色大框
    const exitCol = 4, exitRow = 4;
    const exitGfx = new Graphics();
    exitGfx.rect(exitCol * MAZE_CELL - MAZE_CELL / 2, exitRow * MAZE_CELL - MAZE_CELL / 2, MAZE_CELL * 2, MAZE_CELL * 2)
      .fill({ color: 0x00ff00, alpha: 0.3 });
    exitGfx.rect(exitCol * MAZE_CELL - MAZE_CELL / 2, exitRow * MAZE_CELL - MAZE_CELL / 2, MAZE_CELL * 2, MAZE_CELL * 2)
      .stroke({ color: 0x00ff00, width: 3 });
    this.itemLayer.addChild(exitGfx);
    const exitTxt = new Text({ text: '出口', style: { fontSize: 14, fill: 0x00ff00, fontWeight: 'bold' } });
    exitTxt.anchor.set(0.5);
    exitTxt.position.set(exitCol * MAZE_CELL, exitRow * MAZE_CELL);
    this.itemLayer.addChild(exitTxt);

    // 飘字
    for (const ft of this.state.floatingTexts) {
      const t = new Text({
        text: ft.text,
        style: { fontSize: 11, fill: ft.color, fontWeight: 'bold' },
      });
      const rise = Math.max(0, (1200 - ft.remainingMs)) / 1200 * 24;
      t.position.set(ft.x, ft.y - rise);
      t.alpha = Math.min(1, ft.remainingMs / 300);
      this.fxLayer.addChild(t);
    }
  }

  onPointer(gx: number, gy: number): void {
    if (this.state.phase !== 'playing') {
      if (this.state.phase === 'victory') this.onVictory();
      else this.onExit();
      return;
    }

    // 武器栏点击（在 HUD 下方区域）
    const barY = this.weaponBar.position.y;
    const barH = 26;
    if (gy >= barY && gy <= barY + barH) {
      const hero = this.state.heroes[this.selectedHeroIdx];
      if (hero && hero.allWeapons && hero.allWeapons.length > 0) {
        const boxW = 94;
        const startX = this.weaponBar.position.x + 4;
        const idx = Math.floor((gx - startX) / boxW);
        if (idx >= 0 && idx < hero.allWeapons.length) {
          const wid = hero.allWeapons[idx]!;
          const w = gameData.weapons[wid];
          if (w && w.activeSkill) {
            // 检查是否点了 [+] 绑定按钮 (box内x偏移78-92, y偏移1-12)
            const inBoxX = gx - (startX + idx * boxW);
            const inBoxY = gy - barY;
            const hitBindBtn = inBoxX >= 76 && inBoxX <= 94 && inBoxY >= 1 && inBoxY <= 14;

            if (hitBindBtn) {
              // [+] 按钮 = 进入/退出绑定模式
              if (this.state.bindingMode && this.state.bindingWeaponId === wid) {
                this.state.bindingMode = false;
                this.state.bindingWeaponId = null;
                this.statusText.text = '绑定取消';
              } else {
                this.state.bindingMode = true;
                this.state.bindingWeaponId = wid;
                this.statusText.text = `🔑 为${w.name}按任意键绑定...`;
              }
            } else {
              // 正常点击 = 激活/取消
              if (!hero.activeWeaponSlots) (hero as any).activeWeaponSlots = {};
              let slot = 'g';
              if (w.activeSkill === 'sniper') slot = 'f';
              else if (w.activeSkill === 'grenade' || w.activeSkill === 'rocket') slot = 'g';
              else if (w.activeSkill === 'heal' || w.activeSkill === 'smoke' || w.activeSkill === 'freeze_all' || w.activeSkill === 'nuke') slot = 'r';
              else if (w.activeSkill === 'portal' || w.activeSkill === 'hook' || w.activeSkill === 'mine') slot = 'q';
              if (hero.activeWeaponSlots[slot] === wid) {
                delete hero.activeWeaponSlots[slot];
                // 点已激活的武器 → 进入绑定模式
                this.state.bindingMode = true;
                this.state.bindingWeaponId = wid;
                this.statusText.text = `🔑 为${w.name}按任意键绑定...`;
              } else {
                hero.activeWeaponSlots[slot] = wid;
              }
            }
          }
        }
      }
      return;
    }

    // 瞄准模式下点击 → 狙击射击（用 aimTarget 定位，跟准星一致）
    if (this.state.aimingMode) {
      const hero = this.state.heroes[this.selectedHeroIdx];
      if (hero && hero.lives > 0 && hero.allWeapons) {
        let sniperWeapon: any = null;
        for (const wid of hero.allWeapons) {
          const w = gameData.weapons[wid];
          if (w && w.activeSkill === 'sniper') { sniperWeapon = w; break; }
        }
        if (sniperWeapon) {
          const weapon = sniperWeapon;
          const dmg = weapon.activeDamage ?? 100;
          // 用 aimTarget 的位置（跟准星一致），不用点击坐标
          const at = (this.state as any).aimTarget;
          const targetCol = at ? Math.floor(at.x / MAZE_CELL) : Math.floor(gx / MAZE_CELL);
          const targetRow = at ? Math.floor((at.y - MAZE_HUD_H) / MAZE_CELL) : Math.floor((gy - MAZE_HUD_H) / MAZE_CELL);
          let bestEnemy: any = null;
          let bestDist = Infinity;
          for (const enemy of this.state.enemies) {
            const ec = Math.round(enemy.col);
            const er = Math.round(enemy.row);
            const dist = Math.abs(ec - targetCol) + Math.abs(er - targetRow);
            if (dist <= 2 && dist < bestDist) { bestDist = dist; bestEnemy = enemy; }
          }
          if (bestEnemy) {
            // 反狙力场：周围 3 格内有 anti_sniper_field 敌人时，狙击伤害降为 1
            let finalDmg = dmg;
            for (const ne of this.state.enemies) {
              if (ne.weaponId === 'anti_sniper_field') {
                const dd = Math.abs(hero.col - ne.col) + Math.abs(hero.row - ne.row);
                if (dd <= 3) {
                  finalDmg = 1;
                  break;
                }
              }
            }
            bestEnemy.hp -= finalDmg;
            // 曳光弹特效
            const hcx = hero.col * MAZE_CELL + MAZE_CELL / 2;
            const hcy = MAZE_HUD_H + hero.row * MAZE_CELL + MAZE_CELL / 2;
            const ecx = bestEnemy.col * MAZE_CELL + MAZE_CELL / 2;
            const ecy = MAZE_HUD_H + bestEnemy.row * MAZE_CELL + MAZE_CELL / 2;
            this.bulletTrails.push({ x1: hcx, y1: hcy, x2: ecx, y2: ecy, remainingMs: 300, color: 0xff4444, size: 2 });
            console.log('狙击命中! 伤害:', finalDmg, '敌人HP:', bestEnemy.hp);
            const cdKey = `${hero.uid}_${weapon.id}`;
            this.state.activeCooldowns[cdKey] = weapon.activeCooldownMs ?? 3000;
          }
        }
      }
      this.state.aimingMode = false;
      return;
    }

    // 维度移动（秘境/赌撤离点 —— 全通路直接移动）
    if (this.state.dimension === 'realm') {
      const hero = this.state.heroes[this.selectedHeroIdx];
      if (!hero || hero.lives <= 0) return;
      const col = Math.floor(gx / MAZE_CELL);
      const row = Math.floor((gy - MAZE_HUD_H) / MAZE_CELL);
      // 出口在 (0, 0)，周围 1 格也行
      if (col <= 1 && row <= 1) {
        // 选最高品质武器带走
        if (this.state.realmLootedWeapons && this.state.realmLootedWeapons.length > 0) {
          const qualities = ['white','green','blue','pink','purple','red','gold'];
          let bestId = this.state.realmLootedWeapons[0]!;
          let bestQ = qualities.indexOf(gameData.weapons[bestId]?.quality ?? 'white');
          for (const wid of this.state.realmLootedWeapons) {
            const q = qualities.indexOf(gameData.weapons[wid]?.quality ?? 'white');
            if (q > bestQ) { bestQ = q; bestId = wid; }
          }
          hero.weaponId = bestId;
          const stats = getMazeHeroStats(hero, gameData);
          hero.attackDamage = stats.attackDamage;
          hero.attackRange = stats.attackRange;
          hero.attackIntervalMs = stats.attackIntervalMs;
          hero.maxHp = stats.maxHp;
          hero.hp = Math.min(hero.hp, stats.maxHp);
          hero.speed = stats.speed;
        }
        this.state.realmLootedWeapons = [];
        // 退出秘境
        hero.col = col;
        hero.row = row;
        if (typeof (window as any).__exitRealm === 'function') (window as any).__exitRealm();
        this.state.dimension = 'main';
        this.container.removeChildren();
        this.build();
        const spawnIdx = this.state.heroes.indexOf(hero);
        const spawn = this.state.playerSpawns[spawnIdx % this.state.playerSpawns.length]!;
        hero.col = spawn.col;
        hero.row = spawn.row;
        this.state.returnPos = null;
        this.state.realmCells = null;
        this.state.realmItems = null;
        this.state.realmEnemies = null;
        // 拾取锁定空投
        if (this.state.realmLockedAirdrop) {
          for (const wid of this.state.realmLockedAirdrop.weaponIds) {
            if (!hero.allWeapons.includes(wid)) {
              hero.allWeapons.push(wid);
            }
          }
          this.state.realmLockedAirdrop = null;
        }
        hero.movePath = [];
        addFloatingTextRealm(this.state, hero.col, hero.row, '🚪退出', 0x00ff00);
      } else if (col >= 0 && col < 8 && row >= 0 && row < 8) {
        hero.col = col;
        hero.row = row;
        hero.movePath = [];
      }
      return;
    }

    if (this.state.dimension === 'gamble') {
      const hero = this.state.heroes[this.selectedHeroIdx];
      if (!hero || hero.lives <= 0) return;
      const col = Math.floor(gx / MAZE_CELL);
      const row = Math.floor((gy - MAZE_HUD_H) / MAZE_CELL);
      // 出口在 (4, 4)，周围也算
      if (col >= 3 && row >= 3) {
        this.state.dimension = 'main';
        this.container.removeChildren();
        this.build();
        const spawnIdx = this.state.heroes.indexOf(hero);
        const spawn = this.state.playerSpawns[spawnIdx % this.state.playerSpawns.length]!;
        hero.col = spawn.col;
        hero.row = spawn.row;
        this.state.returnPos = null;
        this.state.gambleCells = null;
        this.state.gambleExtractionPoints = null;
        hero.movePath = [];
      } else if (col >= 0 && col < 5 && row >= 0 && row < 5) {
        hero.col = col;
        hero.row = row;
        hero.movePath = [];
      }
      return;
    }

    const mx = gx;
    const my = gy - MAZE_HUD_H;

    // 点击在下方面板区域 → 忽略
    if (my < 0 || my >= MAZE_H || mx < 0 || mx >= MAZE_W) return;

    const col = Math.floor(mx / MAZE_CELL);
    const row = Math.floor(my / MAZE_CELL);

    // 检查是不是墙
    const cell = this.state.maze[row]?.[col];
    if (!cell || cell.type === 'wall') {
      // 闪一下提示不可通行
      this.clickMarker.clear();
      this.clickMarker.rect(col * MAZE_CELL + 4, row * MAZE_CELL + 4, MAZE_CELL - 8, MAZE_CELL - 8)
        .fill({ color: 0xff0000, alpha: 0.6 });
      this.clickMarker.position.set(0, 0);
      this.clickMarker.visible = true;
      this.clickMarker.alpha = 1;
      return;
    }

    const hero = this.state.heroes[this.selectedHeroIdx];
    if (!hero || hero.lives <= 0) return;

    moveMazeHero(this.state, hero.uid, col, row);

    // 点击标记
    this.clickMarker.clear();
    this.clickMarker.rect(col * MAZE_CELL + 2, row * MAZE_CELL + 2, MAZE_CELL - 4, MAZE_CELL - 4)
      .fill({ color: 0xffd700, alpha: 0.5 });
    this.clickMarker.position.set(0, 0);
    this.clickMarker.visible = true;
    this.clickMarker.alpha = 1;
  }

  private doForge(): void {
    const hero = this.state.heroes[this.selectedHeroIdx];
    if (!hero) return;
    const result = tryForge(this.state, hero, gameData);
    if (result) {
      this.statusText.text = result;
      setTimeout(() => { if (this.state.phase === 'playing') this.statusText.text = ''; }, 2000);
    }
  }
}

export async function createMazeApp(
  parent: HTMLElement,
  state: MazeState,
  onExit: () => void,
  onVictory: () => void,
): Promise<{ destroy: () => void; scene: MazeScene }> {
  let scene: MazeScene;
  let gKeyReleased = true;
  let gatlingHeld = false;
  try {
    scene = new MazeScene(state, onExit, onVictory);
    // 确保英雄有 activeWeaponSlots
    for (const hero of state.heroes) {
      if (!hero.activeWeaponSlots) (hero as any).activeWeaponSlots = {};
    }
    console.log('[MazeScene] Scene created, container children:', scene.container.children.length);
  } catch (e) {
    console.error('[MazeScene] Constructor error:', e);
    throw e;
  }

  const app = new Application();
  try {
    await app.init({
      width: APP_W,
      height: APP_H,
      backgroundColor: 0x111111,
      antialias: false,
    });
    console.log('[MazeScene] App initialized, canvas:', app.canvas.width, 'x', app.canvas.height);
    console.log('[MazeScene] Renderer:', app.renderer.type, 'WebGL:', app.canvas.getContext('webgl2') ? 'yes' : 'no');
  } catch (e) {
    console.error('[MazeScene] App init error:', e);
    throw e;
  }

  const mount = mountStage(parent, app);
  app.stage.addChild(scene.container);
  console.log('[MazeScene] Stage children:', app.stage.children.length, 'Stage visible:', app.stage.visible);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') onExit();
    if (e.key === '1') {
      if (state.heroes.length >= 1 && state.heroes[0]!.lives > 0) {
        scene['selectedHeroIdx'] = 0;
      }
    }
    if (e.key === '2') {
      if (state.heroes.length >= 2 && state.heroes[1]!.lives > 0) {
        scene['selectedHeroIdx'] = 1;
      }
    }
    if (e.key === '3') {
      if (state.heroes.length >= 3 && state.heroes[2]!.lives > 0) {
        scene['selectedHeroIdx'] = 2;
      }
    }
    if (e.key === 't' || e.key === 'T') {
      scene['doForge']();
    }
    // B 键进入绑定模式
    if (e.key === 'b' || e.key === 'B') {
      const hero = state.heroes[scene['selectedHeroIdx']];
      if (hero && hero.allWeapons && hero.allWeapons.length > 0) {
        if (state.bindingMode) {
          state.bindingMode = false;
          state.bindingWeaponId = null;
          scene['statusText'].text = '';
        } else {
          // 找第一个有 activeSkill 的武器
          let foundWid: string | null = null;
          for (const wid of hero.allWeapons) {
            const w = gameData.weapons[wid];
            if (w && w.activeSkill) { foundWid = wid; break; }
          }
          if (foundWid) {
            state.bindingMode = true;
            state.bindingWeaponId = foundWid;
            const w2 = gameData.weapons[foundWid];
            scene['statusText'].text = `🔑 为${w2?.name ?? foundWid}按新键...`;
          }
        }
      }
      return;
    }
    // 如果在绑定模式且按的不是功能键，绑定按键
    if (state.bindingMode && state.bindingWeaponId && e.key.length === 1) {
      const key = e.key.toLowerCase();
      // 排除功能键
      if (!['escape','b','f','g','r','q','t','1','2'].includes(key)) {
        const hero = state.heroes[scene['selectedHeroIdx']];
        if (hero) {
          if (!hero.customKeyBinds) (hero as any).customKeyBinds = {};
          hero.customKeyBinds[key] = state.bindingWeaponId;
          const w2 = gameData.weapons[state.bindingWeaponId];
          state.bindingMode = false;
          state.bindingWeaponId = null;
          scene['statusText'].text = `✅ ${w2?.name ?? ''}已绑定到 ${key.toUpperCase()}`;
          setTimeout(() => { if (!state.bindingMode) scene['statusText'].text = ''; }, 1500);
        }
        return;
      }
      // 按了功能键，取消绑定模式
      if (key === 'escape') {
        state.bindingMode = false;
        state.bindingWeaponId = null;
        scene['statusText'].text = '';
        return;
      }
    }
    // 自定义绑定按键触发（非标准功能键）
    if (!['escape','b','f','g','r','q','t','1','2'].includes(e.key.toLowerCase()) && e.key.length === 1) {
      const hero = state.heroes[scene['selectedHeroIdx']];
      if (hero && hero.lives > 0 && !state.bindingMode) {
        const customWid = hero.customKeyBinds?.[e.key.toLowerCase()];
        if (customWid) {
          const at = (state as any).aimTarget;
          const tx = at ? Math.round(at.x / MAZE_CELL) : Math.round(hero.col + 3);
          const ty = at ? Math.round((at.y - MAZE_HUD_H) / MAZE_CELL) : Math.round(hero.row);
          useActiveWeapon(state, hero, gameData, e.key.toLowerCase(), tx, ty);
        }
      }
    }
    if (e.key === 'f' || e.key === 'F') {
      const hero = state.heroes[scene['selectedHeroIdx']];
      if (hero && hero.lives > 0 && hero.allWeapons) {
        // 从所有武器中找狙击枪
        let hasSniper = false;
        for (const wid of hero.allWeapons) {
          const w = gameData.weapons[wid];
          if (w && w.activeSkill === 'sniper') {
            hasSniper = true;
            break;
          }
        }
        if (hasSniper) {
          state.aimingMode = !state.aimingMode;
          console.log(state.aimingMode ? '🔭 开镜' : '🔭 关镜');
        }
      }
    }
    if (e.key === 'g' || e.key === 'G') {
      const hero = state.heroes[scene['selectedHeroIdx']];
      if (hero && hero.lives > 0 && hero.allWeapons) {
        const activeG = hero.activeWeaponSlots?.['g'];
        if (activeG && gameData.weapons[activeG]?.id === 'gatling_gun') {
          gatlingHeld = true;
          return;
        }
      }
      if (!gKeyReleased) return;
      gKeyReleased = false;
      // 原有非加特林的 G 键逻辑
      const hero2 = state.heroes[scene['selectedHeroIdx']];
      if (hero2 && hero2.lives > 0 && hero2.allWeapons) {
        const aimTarget = (state as any).aimTarget;
        const tx = aimTarget ? Math.round(aimTarget.x / MAZE_CELL) : Math.round(hero2.col + 3);
        const ty = aimTarget ? Math.round((aimTarget.y - MAZE_HUD_H) / MAZE_CELL) : Math.round(hero2.row);
        useActiveWeapon(state, hero2, gameData, 'g', tx, ty);
        // 回旋镖动画
        const hasBoomerang = hero2.allWeapons.some((wid: string) => {
          const w = gameData.weapons[wid];
          return w && w.id === 'boomerang';
        });
        if (hasBoomerang) {
          scene.startBoomerangAnim(Math.round(hero2.col), Math.round(hero2.row), tx, ty);
        }
      }
    }
    if (e.key === 'r' || e.key === 'R') {
      const hero = state.heroes[scene['selectedHeroIdx']];
      if (hero && hero.lives > 0) {
        const result = useActiveWeapon(state, hero, gameData, 'r');
        if (result) console.log(result);
      }
    }
    if (e.key === 'q' || e.key === 'Q') {
      const hero = state.heroes[scene['selectedHeroIdx']];
      if (hero && hero.lives > 0) {
        const result = useActiveWeapon(state, hero, gameData, 'q');
        if (result) console.log(result);
        // 刀剑光波特效
        const activeQ = hero.activeWeaponSlots?.['q'];
        if (activeQ) {
          const hcx = hero.col * MAZE_CELL + MAZE_CELL / 2;
          const hcy = MAZE_HUD_H + hero.row * MAZE_CELL + MAZE_CELL / 2;
          const w = gameData.weapons[activeQ];
          if (w) {
            if (w.id === 'xuanyuan_sword') {
              // 轩辕剑：4格白色闪电直线
              const at = (state as any).aimTarget;
              const tox = at ? at.x : hcx + MAZE_CELL * 4;
              console.log('轩辕剑光波! hcx:', hcx, 'hcy:', hcy, 'tox:', tox);
              scene['slashEffects'].push({ x: hcx, y: hcy, w: tox, h: hcy, remainingMs: 400, color: 0xffffff, shape: 'line' });
            } else if (w.id === 'light_sword') {
              // 光剑：金色弧形
              scene['slashEffects'].push({ x: hcx, y: hcy - 20, w: MAZE_CELL * 5, h: 40, remainingMs: 400, color: 0xffd700, shape: 'arc' });
            } else if (w.id === 'thunder_hammer') {
              // 雷神之锤：蓝色冲击波（攻击时触发）
              scene['slashEffects'].push({ x: hcx, y: hcy, w: MAZE_CELL * 3, h: MAZE_CELL * 3, remainingMs: 500, color: 0x4488ff, shape: 'circle' });
            }
          }
        }
      }
    }
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', (e: KeyboardEvent) => {
    if (e.key === 'g' || e.key === 'G') {
      gKeyReleased = true;
      gatlingHeld = false;
    }
  });

  app.ticker.add((ticker) => {
    if (gatlingHeld) {
      const hero = state.heroes[scene['selectedHeroIdx']];
      if (hero && hero.lives > 0 && hero.allWeapons) {
        const activeG = hero.activeWeaponSlots?.['g'];
        if (activeG && gameData.weapons[activeG]?.id === 'gatling_gun') {
          const at = (state as any).aimTarget;
          const tx = at ? Math.round(at.x / MAZE_CELL) : Math.round(hero.col + 3);
          const ty = at ? Math.round((at.y - MAZE_HUD_H) / MAZE_CELL) : Math.round(hero.row);
          // 鼠标周围 2 格内的敌人扣 20 HP
          let hit = false;
          for (const enemy of state.enemies) {
            const ed = Math.abs(enemy.col - tx) + Math.abs(enemy.row - ty);
            if (ed <= 2 && enemy.hp > 0) {
              hit = true;
              enemy.hp -= 20;
              if (enemy.hp <= 0) {
                const idx = state.enemies.indexOf(enemy);
                if (idx >= 0) state.enemies.splice(idx, 1);
              }
            }
          }
          if (hit) {
            // 曳光弹
            for (const enemy of state.enemies) {
              const ed = Math.abs(enemy.col - tx) + Math.abs(enemy.row - ty);
              if (ed <= 2 && enemy.hp > 0) {
                scene['bulletTrails'].push({
                  x1: hero.col * MAZE_CELL + MAZE_CELL / 2,
                  y1: MAZE_HUD_H + hero.row * MAZE_CELL + MAZE_CELL / 2,
                  x2: enemy.col * MAZE_CELL + MAZE_CELL / 2,
                  y2: MAZE_HUD_H + enemy.row * MAZE_CELL + MAZE_CELL / 2,
                  remainingMs: 200, color: 0xff8800, size: 1.5
                });
              }
            }
          }
        }
      }
    }
    scene.update(ticker.deltaMS);
  });

  app.canvas.addEventListener('pointermove', (e: PointerEvent) => {
    const rect = app.canvas.getBoundingClientRect();
    const scaleX = APP_W / rect.width;
    const scaleY = APP_H / rect.height;
    (state as any).aimTarget = { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  });

  app.canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    const rect = app.canvas.getBoundingClientRect();
    const scaleX = APP_W / rect.width;
    const scaleY = APP_H / rect.height;
    scene.onPointer((e.clientX - rect.left) * scaleX, (e.clientY - rect.top) * scaleY);
  });

  app.canvas.addEventListener('contextmenu', (e: Event) => {
    e.preventDefault();
    if (state.aimingMode) {
      const me = e as PointerEvent;
      const rect = app.canvas.getBoundingClientRect();
      const scaleX = APP_W / rect.width;
      const scaleY = APP_H / rect.height;
      scene.onPointer((me.clientX - rect.left) * scaleX, (me.clientY - rect.top) * scaleY);
    }
  });

  return {
    scene,
    destroy: () => {
      window.removeEventListener('keydown', onKey);
      app.ticker.stop();
      mount.destroy();
      app.destroy(true);
    },
  };
}
