import { Application, Container, Graphics, Text } from 'pixi.js';
import { COLS, ROWS, CELL_W, CELL_H, GRID_W, GRID_H, ENEMY_COLORS } from '../core/constants.ts';
import type { BattleState, GameData } from '../core/types.ts';
import { tickBattle, tryPlaceHero } from '../systems/BattleSimulation.ts';
import { mountStage } from '../app/ui.ts';
import { isDebugMode, loadSave } from '../app/progress.ts';

export class ReverseScene {
  readonly container = new Container();
  gridGfx = new Graphics();
  unitGfx = new Graphics();
  private state: BattleState;
  private config: GameData;
  private enemyCards: { id: string; name: string; emoji: string; remaining: number }[] = [];
  private selectedEnemyId: string | null = null;
  private placedCount = 0;
  private cooldownMs = 0;
  private logicAccum = 0;
  private aiTimer = 0;
  private readonly MAX_BURST = 5;
  private readonly COOLDOWN = 5000;

  constructor(config: GameData, state: BattleState, private onExit: () => void) {
    this.config = config;
    this.state = state;
    state.barrier.barriersLeft = 0; state.barrier.sealHp = 0;
    state.battleFunds = 99999;
    // Pool enemies from waves
    const counts: Record<string, number> = {};
    for (const w of state.waves) for (const s of w.spawns) {
      const d = config.enemies[s.enemyId]; if (!d) continue;
      if (!counts[s.enemyId]) counts[s.enemyId] = 0; counts[s.enemyId]! += s.count;
    }
    this.enemyCards = Object.entries(counts).map(([id, c]) => ({ id, name: config.enemies[id]!.name, emoji: config.enemies[id]!.emoji, remaining: c }));
    // AI pre-places heroes
    this.placeAIHeroes(3);
  }

  private placeAIHeroes(count: number): void {
    const allIds = Object.keys(this.config.heroes).filter((h) => {
      const d = this.config.heroes[h]!;
      return !this.state.heroes.some((x) => x.defId === h) && (d.combat.blocks || (d.combat.attackDamage ?? 0) > 10);
    });
    for (let i = 0; i < count; i++) {
      if (allIds.length === 0) break;
      const hid = allIds.splice(Math.floor(Math.random() * allIds.length), 1)[0]!;
      const row = Math.floor(Math.random() * ROWS);
      const col = 0;
      this.state.squadHeroIds.push(hid);
      this.state.heroLevels[hid] = isDebugMode() ? 10 : (loadSave().ownedHeroes.find((h) => h.heroId === hid)?.level ?? 10);
      tryPlaceHero(this.state, hid, row, col);
    }
  }

  private spawnEnemy(defId: string, row: number): void {
    const def = this.config.enemies[defId]!;
    this.state.enemies.push({
      uid: `rev_${Date.now()}_${Math.random()}`, defId, row,
      x: COLS * CELL_W - 10, hp: def.maxHp, maxHp: def.maxHp,
      defense: def.defense, speed: def.speed, damage: def.damage, barrierDamage: def.barrierDamage,
      statuses: [], mechanic: {}, skillCooldowns: {}, attackingHeroId: null, attackingEnemyId: null,
    } as any);
  }

  private onPointer(gx: number, gy: number): void {
    const cardTop = GRID_H + 10;
    if (gy > cardTop) {
      // Clicked enemy card
      const cardIdx = Math.floor(gx / 80);
      if (cardIdx >= 0 && cardIdx < this.enemyCards.length && this.enemyCards[cardIdx]!.remaining > 0) {
        if (this.selectedEnemyId === this.enemyCards[cardIdx]!.id) { this.selectedEnemyId = null; }
        else { this.selectedEnemyId = this.enemyCards[cardIdx]!.id; }
      }
      return;
    }
    // Clicked grid - place selected enemy
    if (this.selectedEnemyId && gy >= 0 && gy < GRID_H && gx >= 0 && gx < GRID_W) {
      if (this.cooldownMs > 0 || this.placedCount >= this.MAX_BURST) return;
      const card = this.enemyCards.find((c) => c.id === this.selectedEnemyId);
      if (!card || card.remaining <= 0) return;
      const row = Math.floor(gy / CELL_H);
      this.spawnEnemy(this.selectedEnemyId, row);
      card.remaining--; this.placedCount++;
      if (this.placedCount >= this.MAX_BURST) this.cooldownMs = this.COOLDOWN;
      if (card.remaining <= 0) this.selectedEnemyId = null;
    }
  }

  update(dtMs: number): void {
    if (this.state.phase !== 'playing') return;
    if (this.cooldownMs > 0) { this.cooldownMs -= dtMs; if (this.cooldownMs <= 0) { this.cooldownMs = 0; this.placedCount = 0; } }
    this.aiTimer += dtMs;
    if (this.aiTimer > 5000 && this.state.heroes.length < 5) { this.aiTimer = 0; this.placeAIHeroes(1); }
    this.logicAccum += dtMs;
    while (this.logicAccum >= 50) { tickBattle(this.state, 50); this.logicAccum -= 50; }
    this.render();
  }

  private render(): void {
    this.container.removeChildren();
    this.gridGfx.clear(); this.unitGfx.clear();
    // Grid
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) this.gridGfx.rect(c * CELL_W, r * CELL_H, CELL_W, CELL_H).stroke({ color: 0x5a4a38, width: 1 });
    this.container.addChild(this.gridGfx);
    // Heroes - proper rendering with emoji + HP bar
    for (const h of this.state.heroes) {
      const def = this.config.heroes[h.defId];
      if (!def) continue;
      const g = new Graphics(); g.roundRect(h.col * CELL_W + 4, h.row * CELL_H + 4, CELL_W - 8, CELL_H - 8, 4).fill({ color: 0x6abf69, alpha: 0.7 });
      this.container.addChild(g);
      const em = new Text({ text: def.emoji, style: { fontSize: 20 } }); em.position.set(h.col * CELL_W + 16, h.row * CELL_H + 6); this.container.addChild(em);
      const nm = new Text({ text: def.name, style: { fontSize: 9, fill: 0xffffff } }); nm.position.set(h.col * CELL_W + 4, h.row * CELL_H + 30); this.container.addChild(nm);
      const hpW = Math.max(1, ((CELL_W - 12) * h.hp) / h.maxHp);
      const hpBar = new Graphics(); hpBar.rect(h.col * CELL_W + 6, h.row * CELL_H + CELL_H - 8, hpW, 3).fill({ color: 0x6abf69 }); this.container.addChild(hpBar);
    }
    // Enemies - proper emoji rendering
    for (const e of this.state.enemies) {
      const def = this.config.enemies[e.defId];
      const color = ENEMY_COLORS[e.defId] ?? 0xe57373;
      const g = new Graphics(); g.roundRect(e.x - 4, e.row * CELL_H + 4, CELL_W - 16, CELL_H - 8, 4).fill({ color, alpha: 0.85 }); this.container.addChild(g);
      if (def) { const et = new Text({ text: def.emoji, style: { fontSize: 16 } }); et.position.set(e.x + 2, e.row * CELL_H + 6); this.container.addChild(et); }
      const hpW2 = Math.max(1, ((CELL_W - 20) * e.hp) / e.maxHp);
      const hpb = new Graphics(); hpb.rect(e.x - 4, e.row * CELL_H + CELL_H - 6, hpW2, 2).fill({ color: 0xe05555 }); this.container.addChild(hpb);
    }
    // Minions
    for (const m of this.state.minions) { const g = new Graphics(); g.roundRect(m.x - 4, m.row * CELL_H + 4, CELL_W - 16, CELL_H - 8, 4).fill({ color: 0xbcaaa4, alpha: 0.85 }); this.container.addChild(g); const et = new Text({ text: '🗿', style: { fontSize: 14 } }); et.position.set(m.x + 4, m.row * CELL_H + 6); this.container.addChild(et); }
    // Enemy cards at bottom (scrollable)
    const cardY = GRID_H + 10;
    for (let i = 0; i < this.enemyCards.length; i++) {
      const card = this.enemyCards[i]!;
      if (card.remaining <= 0) continue;
      const x = 4 + i * 74; const y = cardY;
      const alpha = this.cooldownMs > 0 ? 0.4 : (this.selectedEnemyId === card.id ? 1 : 0.8);
      const bg = new Graphics(); bg.roundRect(x, y, 68, 90, 4).fill({ color: ENEMY_COLORS[card.id] ?? 0x555555, alpha }); this.container.addChild(bg);
      if (this.selectedEnemyId === card.id) { const hl = new Graphics(); hl.roundRect(x, y, 68, 90, 4).stroke({ color: 0xffd700, width: 3 }); this.container.addChild(hl); }
      const em2 = new Text({ text: card.emoji, style: { fontSize: 20 } }); em2.position.set(x + 22, y + 6); this.container.addChild(em2);
      const nm2 = new Text({ text: card.name.slice(0, 4), style: { fontSize: 8, fill: 0xffffff } }); nm2.position.set(x + 6, y + 40); this.container.addChild(nm2);
      const ct2 = new Text({ text: `×${card.remaining}`, style: { fontSize: 12, fill: 0xffffff, fontWeight: 'bold' } }); ct2.position.set(x + 22, y + 60); this.container.addChild(ct2);
    }
    // HUD
    const cd = this.cooldownMs > 0 ? `冷却${Math.ceil(this.cooldownMs / 1000)}s` : `${this.placedCount}/${this.MAX_BURST}`;
    const cdText = new Text({ text: cd, style: { fontSize: 13, fill: this.cooldownMs > 0 ? 0xff5252 : 0x6abf69 } }); cdText.position.set(GRID_W - 80, cardY + 30); this.container.addChild(cdText);
    const exitBtn = new Text({ text: '✕退出', style: { fontSize: 13, fill: 0xff5252 } }); exitBtn.position.set(GRID_W - 50, 2); exitBtn.eventMode = 'static'; exitBtn.cursor = 'pointer';
    exitBtn.on('pointertap', () => this.onExit()); this.container.addChild(exitBtn);
    this.container.addChild(this.unitGfx);
  }
}

export async function createReverseApp(parent: HTMLElement, config: GameData, state: BattleState, onExit: () => void) {
  const scene = new ReverseScene(config, state, onExit);
  const app = new Application(); await app.init({ width: GRID_W, height: GRID_H + 120, backgroundColor: 0x1a1410, antialias: false });
  const mount = mountStage(parent, app);
  const c = new Container(); c.addChild(scene.gridGfx, scene.unitGfx); app.stage.addChild(c);
  app.ticker.add((t) => scene.update(t.deltaMS));
  app.canvas.addEventListener('pointerdown', (e: PointerEvent) => { const rect = app.canvas.getBoundingClientRect(); scene['onPointer'](e.clientX - rect.left, e.clientY - rect.top); });
  return { destroy: () => { app.ticker.stop(); mount.destroy(); app.destroy(true); } };
}
