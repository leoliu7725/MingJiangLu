import { Application, Container, Graphics, Text } from 'pixi.js';
import type { MazeState } from '../core/types.ts';
import {
  MAZE_COLS, MAZE_ROWS, MAZE_CELL, MAZE_W, MAZE_H,
  MAZE_HUD_H, MAZE_HERO_VISION, MAZE_MINIMAP_CELL,
  WEAPON_QUALITY_LABELS,
  UI_THEME,
} from '../core/constants.ts';
import {
  tickMaze, moveMazeHero, getMazeHeroStats, getWeapon,
  tryForge,
} from '../systems/MazeSystem.ts';
import { mountStage } from '../app/ui.ts';
import { gameData } from '../data/loadData.ts';

const INFO_H = 90;
const APP_W = MAZE_W;
const APP_H = MAZE_HUD_H + MAZE_H + INFO_H;

export class MazeScene {
  readonly container = new Container();
  private mazeLayer = new Container();
  private fogLayer = new Container();
  private unitLayer = new Container();
  private itemLayer = new Container();
  private fxLayer = new Container();
  private hudLayer = new Container();
  private infoLayer = new Container();

  private state: MazeState;
  private selectedHeroIdx = 0;
  private logicAccum = 0;

  // HUD texts
  private livesText!: Text;
  private timerText!: Text;
  private statusText!: Text;
  private weaponText!: Text;

  // Cell graphics cache
  private cellGfx: Graphics[][] = [];
  private fogGfx: Graphics[][] = [];

  // Minimap
  private minimapGfx!: Graphics;
  private minimapLayer = new Container();

  constructor(
    state: MazeState,
    private onExit: () => void,
    private onVictory: () => void,
  ) {
    this.state = state;
    this.build();
  }

  private build(): void {
    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, APP_W, APP_H).fill({ color: 0x1a1410 });
    this.container.addChild(bg);

    // HUD背景
    const hudBg = new Graphics();
    hudBg.rect(0, 0, APP_W, MAZE_HUD_H).fill({ color: UI_THEME.hudBg, alpha: 0.95 });
    hudBg.rect(0, MAZE_HUD_H - 2, APP_W, 2).stroke({ color: UI_THEME.gold, width: 2 });
    this.hudLayer.addChild(hudBg);

    this.livesText = new Text({
      text: '', style: { fontFamily: 'monospace', fontSize: 15, fill: 0xff5252, fontWeight: 'bold' },
    });
    this.livesText.position.set(8, 8);
    this.hudLayer.addChild(this.livesText);

    this.timerText = new Text({
      text: '', style: { fontFamily: 'monospace', fontSize: 13, fill: UI_THEME.parchment },
    });
    this.timerText.position.set(8, 30);
    this.hudLayer.addChild(this.timerText);

    this.weaponText = new Text({
      text: '', style: { fontFamily: 'monospace', fontSize: 12, fill: UI_THEME.gold },
    });
    this.weaponText.position.set(APP_W / 2 - 100, 8);
    this.hudLayer.addChild(this.weaponText);

    // 退出按钮
    const exitBtn = new Text({
      text: '✕ 退出', style: { fontFamily: 'serif', fontSize: 14, fill: UI_THEME.cinnabar },
    });
    exitBtn.position.set(APP_W - 70, 10);
    exitBtn.eventMode = 'static';
    exitBtn.cursor = 'pointer';
    exitBtn.on('pointertap', () => this.onExit());
    this.hudLayer.addChild(exitBtn);

    // 锻造按钮
    const forgeBtn = new Text({
      text: '🔧 锻造', style: { fontFamily: 'serif', fontSize: 13, fill: UI_THEME.gold },
    });
    forgeBtn.position.set(APP_W - 70, 34);
    forgeBtn.eventMode = 'static';
    forgeBtn.cursor = 'pointer';
    forgeBtn.on('pointertap', () => {
      const hero = this.state.heroes[this.selectedHeroIdx];
      if (!hero) return;
      const result = tryForge(this.state, hero, gameData);
      if (result) {
        this.statusText.text = result;
        setTimeout(() => { if (this.state.phase === 'playing') this.statusText.text = ''; }, 2000);
      }
    });
    this.hudLayer.addChild(forgeBtn);

    this.statusText = new Text({
      text: '', style: { fontFamily: 'serif', fontSize: 16, fill: UI_THEME.parchment, fontWeight: 'bold' },
    });
    this.statusText.anchor.set(0.5);
    this.statusText.position.set(APP_W / 2, MAZE_HUD_H + MAZE_H / 2);
    this.container.addChild(this.statusText);

    // 迷宫层
    this.mazeLayer.position.set(0, MAZE_HUD_H);
    this.fogLayer.position.set(0, MAZE_HUD_H);
    this.itemLayer.position.set(0, MAZE_HUD_H);
    this.unitLayer.position.set(0, MAZE_HUD_H);
    this.fxLayer.position.set(0, MAZE_HUD_H);

    // 画迷宫
    this.drawMaze();

    // 小地图
    this.minimapLayer.position.set(APP_W - MAZE_COLS * MAZE_MINIMAP_CELL - 4, MAZE_HUD_H + 4);
    this.drawMinimap();

    // 信息栏
    const infoBg = new Graphics();
    infoBg.rect(0, MAZE_HUD_H + MAZE_H, APP_W, INFO_H).fill({ color: UI_THEME.hudBg, alpha: 0.95 });
    infoBg.rect(0, MAZE_HUD_H + MAZE_H, APP_W, 2).stroke({ color: UI_THEME.gold, width: 2 });
    this.infoLayer.addChild(infoBg);

    this.buildHeroInfo();

    this.container.addChild(this.mazeLayer, this.fogLayer, this.itemLayer, this.unitLayer, this.fxLayer, this.minimapLayer, this.hudLayer, this.infoLayer);
  }

  private drawMaze(): void {
    this.mazeLayer.removeChildren();
    this.cellGfx = [];
    this.fogGfx = [];

    for (let r = 0; r < MAZE_ROWS; r++) {
      const rowGfx: Graphics[] = [];
      const fogRow: Graphics[] = [];
      for (let c = 0; c < MAZE_COLS; c++) {
        const cell = this.state.maze[r]![c]!;
        const g = new Graphics();
        if (cell.type === 'wall') {
          g.rect(c * MAZE_CELL, r * MAZE_CELL, MAZE_CELL, MAZE_CELL)
            .fill({ color: 0x3e2f1c });
          g.rect(c * MAZE_CELL + 1, r * MAZE_CELL + 1, MAZE_CELL - 2, MAZE_CELL - 2)
            .fill({ color: 0x2a1f14 });
        } else {
          g.rect(c * MAZE_CELL, r * MAZE_CELL, MAZE_CELL, MAZE_CELL)
            .fill({ color: 0x4a3828 });
          g.rect(c * MAZE_CELL + 1, r * MAZE_CELL + 1, MAZE_CELL - 2, MAZE_CELL - 2)
            .fill({ color: 0x3a2a1a });
        }
        this.mazeLayer.addChild(g);
        rowGfx.push(g);

        // 迷雾层
        const fog = new Graphics();
        fog.rect(c * MAZE_CELL, r * MAZE_CELL, MAZE_CELL, MAZE_CELL)
          .fill({ color: 0x000000, alpha: 0.95 });
        this.fogLayer.addChild(fog);
        fogRow.push(fog);
      }
      this.cellGfx.push(rowGfx);
      this.fogGfx.push(fogRow);
    }
  }

  private drawMinimap(): void {
    this.minimapLayer.removeChildren();
    this.minimapGfx = new Graphics();

    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        const cell = this.state.maze[r]![c]!;
        const color = cell.type === 'wall' ? 0x3e2f1c : (cell.revealed ? 0x8d6e63 : 0x1a1410);
        this.minimapGfx.rect(
          c * MAZE_MINIMAP_CELL,
          r * MAZE_MINIMAP_CELL,
          MAZE_MINIMAP_CELL,
          MAZE_MINIMAP_CELL,
        ).fill({ color });
      }
    }

    // 标记特殊位置
    for (const spawn of this.state.playerSpawns) {
      this.minimapGfx.rect(
        spawn.col * MAZE_MINIMAP_CELL,
        spawn.row * MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
      ).fill({ color: 0x6abf69 });
    }
    for (const spawn of this.state.enemySpawns) {
      this.minimapGfx.rect(
        spawn.col * MAZE_MINIMAP_CELL,
        spawn.row * MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
      ).fill({ color: 0xff5252 });
    }
    if (this.state.forgePos) {
      this.minimapGfx.rect(
        this.state.forgePos.col * MAZE_MINIMAP_CELL,
        this.state.forgePos.row * MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
      ).fill({ color: 0xffd700 });
    }

    this.minimapLayer.addChild(this.minimapGfx);
  }

  private buildHeroInfo(): void {
    this.infoLayer.removeChildren();
    // 重新加背景
    const infoBg = new Graphics();
    infoBg.rect(0, MAZE_HUD_H + MAZE_H, APP_W, INFO_H).fill({ color: UI_THEME.hudBg, alpha: 0.95 });
    infoBg.rect(0, MAZE_HUD_H + MAZE_H, APP_W, 2).stroke({ color: UI_THEME.gold, width: 2 });
    this.infoLayer.addChild(infoBg);

    for (let i = 0; i < this.state.heroes.length; i++) {
      const hero = this.state.heroes[i]!;
      const heroDef = gameData.heroes[hero.defId];
      if (!heroDef) continue;

      const x = 8 + i * 250;
      const isSelected = i === this.selectedHeroIdx;
      const box = new Graphics();
      box.roundRect(x, MAZE_HUD_H + MAZE_H + 4, 240, INFO_H - 8, 4)
        .fill({ color: isSelected ? 0x3a2a1a : 0x2a1f18, alpha: 0.9 });
      if (isSelected) {
        box.roundRect(x, MAZE_HUD_H + MAZE_H + 4, 240, INFO_H - 8, 4)
          .stroke({ color: UI_THEME.gold, width: 2 });
      }
      this.infoLayer.addChild(box);

      const emoji = new Text({
        text: heroDef.emoji,
        style: { fontSize: 22 },
      });
      emoji.position.set(x + 8, MAZE_HUD_H + MAZE_H + 8);
      this.infoLayer.addChild(emoji);

      const name = new Text({
        text: heroDef.name,
        style: { fontFamily: 'serif', fontSize: 14, fill: UI_THEME.parchment, fontWeight: 'bold' },
      });
      name.position.set(x + 36, MAZE_HUD_H + MAZE_H + 8);
      this.infoLayer.addChild(name);

      const stats = getMazeHeroStats(hero, gameData);
      const weapon = getWeapon(hero.weaponId, gameData);
      const armor = getWeapon(hero.armorId, gameData);

      const hpText = new Text({
        text: `❤️${Math.floor(hero.hp)}/${stats.maxHp}  🗡️${stats.attackDamage}  👟${hero.lives}`,
        style: { fontFamily: 'monospace', fontSize: 10, fill: UI_THEME.parchment },
      });
      hpText.position.set(x + 8, MAZE_HUD_H + MAZE_H + 32);
      this.infoLayer.addChild(hpText);

      const wpText = new Text({
        text: `武:${weapon ? `${weapon.emoji}${weapon.name}` : '无'} 防:${armor ? `${armor.emoji}${armor.name}` : '无'}`,
        style: { fontFamily: 'monospace', fontSize: 10, fill: weapon ? UI_THEME.gold : UI_THEME.inkMuted },
      });
      wpText.position.set(x + 8, MAZE_HUD_H + MAZE_H + 46);
      this.infoLayer.addChild(wpText);

      // 选中
      const selectText = new Text({
        text: isSelected ? '✓ 当前' : '点击切换',
        style: { fontFamily: 'monospace', fontSize: 10, fill: isSelected ? UI_THEME.gold : UI_THEME.inkMuted },
      });
      selectText.position.set(x + 8, MAZE_HUD_H + MAZE_H + 60);
      selectText.eventMode = 'static';
      selectText.cursor = 'pointer';
      const heroIdx = i;
      selectText.on('pointertap', () => {
        this.selectedHeroIdx = heroIdx;
        this.buildHeroInfo();
      });
      this.infoLayer.addChild(selectText);
    }

    // 快捷键提示
    const hint = new Text({
      text: `点击迷宫移动 | 1/2切换英雄 | F锻造 | 靠近物品自动拾取`,
      style: { fontFamily: 'monospace', fontSize: 10, fill: UI_THEME.inkMuted },
    });
    hint.position.set(8, MAZE_HUD_H + MAZE_H + INFO_H - 14);
    this.infoLayer.addChild(hint);
  }

  private updateFog(): void {
    // 更新迷雾可见性
    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        const cell = this.state.maze[r]![c]!;
        // 检查是否在任何英雄的视野内
        let inVision = false;
        for (const hero of this.state.heroes) {
          if (hero.lives <= 0) continue;
          const dist = Math.abs(hero.col - c) + Math.abs(hero.row - r);
          if (dist <= MAZE_HERO_VISION) {
            inVision = true;
            break;
          }
        }

        if (inVision) {
          cell.revealed = true;
          cell.visited = true;
        }

        const fog = this.fogGfx[r]?.[c];
        if (fog) {
          if (cell.revealed && inVision) {
            fog.alpha = 0;
          } else if (cell.visited) {
            fog.alpha = 0.6;
          } else {
            fog.alpha = 1;
          }
          fog.visible = cell.type === 'path' || !cell.revealed;
          // 对墙始终不完全遮盖
          if (cell.type === 'wall' && cell.visited) {
            fog.alpha = 0;
          }
        }
      }
    }
  }

  update(dtMs: number): void {
    if (this.state.phase !== 'playing') {
      this.statusText.text = this.state.phase === 'victory' ? '胜利! 点击继续' : '失败! 点击返回';
      return;
    }

    this.logicAccum += dtMs;
    while (this.logicAccum >= 50) {
      tickMaze(this.state, 50, gameData);
      this.logicAccum -= 50;
    }

    // 更新HUD
    const totalLives = this.state.heroes.reduce((s, h) => s + Math.max(0, h.lives), 0);
    this.livesText.text = `❤️ 总命: ${totalLives}`;
    const sec = Math.floor(this.state.elapsedMs / 1000);
    const min = Math.floor(sec / 60);
    this.timerText.text = `⏱ ${min}:${(sec % 60).toString().padStart(2, '0')}`;

    const selectedHero = this.state.heroes[this.selectedHeroIdx];
    if (selectedHero) {
      const weapon = getWeapon(selectedHero.weaponId, gameData);
      const armor = getWeapon(selectedHero.armorId, gameData);
      const parts: string[] = [];
      if (weapon) parts.push(`${weapon.emoji}${weapon.name}[${WEAPON_QUALITY_LABELS[weapon.quality]}]`);
      if (armor) parts.push(`${armor.emoji}${armor.name}[${WEAPON_QUALITY_LABELS[armor.quality]}]`);
      this.weaponText.text = parts.join(' ') || '未装备';
    }

    this.updateFog();
    this.drawUnits();
    this.drawItems();
    this.updateMinimap();

    // 检查游戏结束
    if (this.state.phase !== 'playing') {
      this.statusText.text = '全军覆没! 点击返回';
    }
  }

  private drawItems(): void {
    this.itemLayer.removeChildren();

    for (const item of this.state.items) {
      if (item.pickedUp) continue;
      if (!this.state.maze[item.row]?.[item.col]?.revealed) continue;

      let emoji = '📦';
      switch (item.type) {
        case 'supply_crate': emoji = '📦'; break;
        case 'airdrop': emoji = '🪂'; break;
        case 'health_pack': emoji = '❤️'; break;
        case 'weapon_crate': emoji = '🔫'; break;
        case 'forge': emoji = '🔧'; break;
      }

      const t = new Text({
        text: emoji,
        style: { fontSize: 16 },
      });
      t.position.set(item.col * MAZE_CELL + 8, item.row * MAZE_CELL + 8);
      this.itemLayer.addChild(t);

      // 脉冲效果
      const pulse = Math.sin(this.state.elapsedMs / 300) * 0.3 + 0.7;
      t.alpha = pulse;

      // 如果是空投，画信号圈
      if (item.type === 'airdrop') {
        const circle = new Graphics();
        circle.circle(
          item.col * MAZE_CELL + MAZE_CELL / 2,
          item.row * MAZE_CELL + MAZE_CELL / 2,
          MAZE_CELL / 2 + 2,
        ).stroke({ color: 0x42a5f5, width: 2, alpha: pulse });
        this.itemLayer.addChild(circle);
      }
    }

    // 锻造台
    if (this.state.forgePos) {
      const fp = this.state.forgePos;
      if (this.state.maze[fp.row]?.[fp.col]?.revealed) {
        const forgeEmoji = new Text({
          text: '🔧',
          style: { fontSize: 20 },
        });
        forgeEmoji.position.set(fp.col * MAZE_CELL + 6, fp.row * MAZE_CELL + 6);
        this.itemLayer.addChild(forgeEmoji);

        // 标签
        const label = new Text({
          text: '锻造台',
          style: { fontFamily: 'monospace', fontSize: 8, fill: 0xffd700 },
        });
        label.position.set(fp.col * MAZE_CELL, fp.row * MAZE_CELL + MAZE_CELL - 12);
        this.itemLayer.addChild(label);
      }
    }
  }

  private drawUnits(): void {
    this.unitLayer.removeChildren();

    // 重生点标记
    for (const spawn of this.state.playerSpawns) {
      if (this.state.maze[spawn.row]?.[spawn.col]?.revealed) {
        const marker = new Graphics();
        marker.rect(spawn.col * MAZE_CELL, spawn.row * MAZE_CELL, MAZE_CELL, MAZE_CELL)
          .stroke({ color: 0x6abf69, width: 2, alpha: 0.6 });
        this.unitLayer.addChild(marker);
        const label = new Text({
          text: '重生',
          style: { fontFamily: 'monospace', fontSize: 8, fill: 0x6abf69 },
        });
        label.position.set(spawn.col * MAZE_CELL + 2, spawn.row * MAZE_CELL + 2);
        this.unitLayer.addChild(label);
      }
    }

    // 英雄
    for (const hero of this.state.heroes) {
      if (hero.lives <= 0) continue;
      // 只有可见时才渲染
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
      const g = new Graphics();
      const cx = hero.col * MAZE_CELL + MAZE_CELL / 2;
      const cy = hero.row * MAZE_CELL + MAZE_CELL / 2;
      const radius = MAZE_CELL / 2 - 3;

      g.circle(cx, cy, radius).fill({ color: 0x6abf69, alpha: 0.9 });
      if (isSelected) {
        g.circle(cx, cy, radius + 2).stroke({ color: 0xffd700, width: 2 });
        // 显示移动路径
        if (hero.movePath.length > 0) {
          const pathGfx = new Graphics();
          pathGfx.moveTo(hero.col * MAZE_CELL + MAZE_CELL / 2, hero.row * MAZE_CELL + MAZE_CELL / 2);
          for (const wp of hero.movePath.slice(0, 5)) {
            pathGfx.lineTo(wp.col * MAZE_CELL + MAZE_CELL / 2, wp.row * MAZE_CELL + MAZE_CELL / 2);
          }
          pathGfx.stroke({ color: 0xffd700, width: 2, alpha: 0.6 });
          this.unitLayer.addChild(pathGfx);
        }
      }
      this.unitLayer.addChild(g);

      const emoji = new Text({
        text: heroDef.emoji,
        style: { fontSize: 18 },
      });
      emoji.anchor.set(0.5);
      emoji.position.set(cx, cy - 4);
      this.unitLayer.addChild(emoji);

      // HP条
      const stats = getMazeHeroStats(hero, gameData);
      const hpW = (MAZE_CELL - 8) * hero.hp / stats.maxHp;
      const hpBar = new Graphics();
      hpBar.rect(hero.col * MAZE_CELL + 4, hero.row * MAZE_CELL + MAZE_CELL - 8, Math.max(1, hpW), 3)
        .fill({ color: 0x6abf69 });
      this.unitLayer.addChild(hpBar);

      // 命数标记
      const livesMarker = new Text({
        text: '❤️'.repeat(Math.max(0, hero.lives)),
        style: { fontSize: 7 },
      });
      livesMarker.position.set(hero.col * MAZE_CELL + 2, hero.row * MAZE_CELL + 2);
      this.unitLayer.addChild(livesMarker);
    }

    // 敌人
    for (const enemy of this.state.enemies) {
      const ec = Math.round(enemy.col);
      const er = Math.round(enemy.row);
      if (!this.state.maze[er]?.[ec]?.revealed) continue;

      const cx = enemy.col * MAZE_CELL + MAZE_CELL / 2;
      const cy = enemy.row * MAZE_CELL + MAZE_CELL / 2;

      const g = new Graphics();
      g.circle(cx, cy, MAZE_CELL / 2 - 4).fill({ color: 0xe57373, alpha: 0.9 });
      this.unitLayer.addChild(g);

      const emoji = new Text({
        text: '👹',
        style: { fontSize: 16 },
      });
      emoji.anchor.set(0.5);
      emoji.position.set(cx, cy - 3);
      this.unitLayer.addChild(emoji);

      // HP条
      const hpW = (MAZE_CELL - 8) * enemy.hp / enemy.maxHp;
      const hpBar = new Graphics();
      hpBar.rect(enemy.col * MAZE_CELL + 4, enemy.row * MAZE_CELL + MAZE_CELL - 8, Math.max(1, hpW), 3)
        .fill({ color: 0xe57373 });
      this.unitLayer.addChild(hpBar);

      // 行为标签
      const behaviorEmoji: Record<string, string> = { hunt: '🐺', camp: '🎯', loot: '💰', ambush: '👻' };
      const bLabel = new Text({
        text: behaviorEmoji[enemy.behavior] ?? '?',
        style: { fontSize: 8 },
      });
      bLabel.position.set(enemy.col * MAZE_CELL + 2, enemy.row * MAZE_CELL + 2);
      this.unitLayer.addChild(bLabel);
    }

    // 漂浮文字
    for (const ft of this.state.floatingTexts) {
      const t = new Text({
        text: ft.text,
        style: { fontSize: 12, fill: ft.color, fontWeight: 'bold' },
      });
      const rise = (1200 - ft.remainingMs) / 1200 * 20;
      t.position.set(ft.x, ft.y - rise);
      this.fxLayer.addChild(t);
    }
  }

  private updateMinimap(): void {
    this.minimapGfx.clear();

    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        const cell = this.state.maze[r]![c]!;
        let color: number;
        if (cell.type === 'wall') {
          color = cell.revealed ? 0x3e2f1c : 0x1a1410;
        } else {
          color = cell.revealed ? 0x8d6e63 : 0x1a1410;
        }
        this.minimapGfx.rect(
          c * MAZE_MINIMAP_CELL,
          r * MAZE_MINIMAP_CELL,
          MAZE_MINIMAP_CELL,
          MAZE_MINIMAP_CELL,
        ).fill({ color });
      }
    }

    // 英雄位置
    for (const hero of this.state.heroes) {
      if (hero.lives <= 0) continue;
      this.minimapGfx.rect(
        Math.round(hero.col) * MAZE_MINIMAP_CELL,
        Math.round(hero.row) * MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
      ).fill({ color: 0x6abf69 });
    }

    // 敌人位置
    for (const enemy of this.state.enemies) {
      this.minimapGfx.rect(
        Math.round(enemy.col) * MAZE_MINIMAP_CELL,
        Math.round(enemy.row) * MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
      ).fill({ color: 0xe57373 });
    }

    // 物品位置（只显示已发现的）
    for (const item of this.state.items) {
      if (item.pickedUp) continue;
      if (!this.state.maze[item.row]?.[item.col]?.revealed) continue;
      this.minimapGfx.rect(
        item.col * MAZE_MINIMAP_CELL,
        item.row * MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
      ).fill({ color: 0xffd700 });
    }

    // 锻造台
    if (this.state.forgePos) {
      this.minimapGfx.rect(
        this.state.forgePos.col * MAZE_MINIMAP_CELL,
        this.state.forgePos.row * MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
        MAZE_MINIMAP_CELL,
      ).fill({ color: 0xff9800 });
    }
  }

  // 点击处理
  onPointer(gx: number, gy: number): void {
    if (this.state.phase !== 'playing') {
      if (this.state.phase === 'victory') this.onVictory();
      else this.onExit();
      return;
    }

    const mx = gx;
    const my = gy - MAZE_HUD_H;

    if (my < 0 || my >= MAZE_H || mx < 0 || mx >= MAZE_W) return;

    const col = Math.floor(mx / MAZE_CELL);
    const row = Math.floor(my / MAZE_CELL);

    const hero = this.state.heroes[this.selectedHeroIdx];
    if (!hero || hero.lives <= 0) return;

    // 右键/点击：移动
    moveMazeHero(this.state, hero.uid, col, row);
  }
}

export async function createMazeApp(
  parent: HTMLElement,
  state: MazeState,
  onExit: () => void,
  onVictory: () => void,
): Promise<{ destroy: () => void; scene: MazeScene }> {
  const scene = new MazeScene(state, onExit, onVictory);
  const app = new Application();
  await app.init({
    width: APP_W,
    height: APP_H,
    backgroundColor: UI_THEME.canvasBg,
    antialias: false,
  });
  const mount = mountStage(parent, app);
  app.stage.addChild(scene.container);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') onExit();
    if (e.key === '1') { scene['selectedHeroIdx'] = 0; scene['buildHeroInfo'](); }
    if (e.key === '2') { scene['selectedHeroIdx'] = 1; scene['buildHeroInfo'](); }
    if (e.key === 'f' || e.key === 'F') {
      const hero = state.heroes[scene['selectedHeroIdx']];
      if (hero) {
        const result = tryForge(state, hero, gameData);
        if (result) {
          scene['statusText'].text = result;
          setTimeout(() => { if (state.phase === 'playing') scene['statusText'].text = ''; }, 2000);
        }
      }
    }
  };
  window.addEventListener('keydown', onKey);

  app.ticker.add((ticker) => {
    scene.update(ticker.deltaMS);
  });

  app.canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    const rect = app.canvas.getBoundingClientRect();
    scene.onPointer(e.clientX - rect.left, e.clientY - rect.top);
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
