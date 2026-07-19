import { Application, Container, Graphics, Text } from 'pixi.js';
import { COLS, ROWS, CELL_W, CELL_H, GRID_W, GRID_H, MIRROR_COLS, ENEMY_COLORS, ROLE_COLORS, UI_THEME } from '../core/constants.ts';
import type { BattleState, GameData, HeroDef } from '../core/types.ts';
import { tickBattle, tryPlaceHero, selectHero, togglePause, toggleShovel, tryShovelHero, getMirrorScores } from '../systems/BattleSimulation.ts';
import { deployCost, getGameMode, isDebugMode, loadSave } from '../app/progress.ts';
import { mountStage } from '../app/ui.ts';

const HUD_H = 72;
const GRID_TOP = HUD_H;
const CARD_H = 54;
const CARD_GAP = 6;

export class BattleScene {
  readonly container = new Container();
  private gridLayer = new Container(); private unitsLayer = new Container(); private fxLayer = new Container();
  private hudLayer = new Container(); private cardContainer = new Container(); private gridGfx = new Graphics();
  private state: BattleState; private config: GameData; private squadDefs: HeroDef[];
  private logicAccum = 0;
  private fundsText!: Text; private sealText!: Text; private waveText!: Text; private timerText!: Text; private statusText!: Text;
  private victoryRewardText: string | null;
  private reverseEnemyCards: { id: string; name: string; emoji: string; remaining: number }[] = [];
  private reverseSelectedEnemy: string | null = null;
  private reversePlaced = 0; private reverseCooldown = 0; private reverseAiTimer = 0;
  public reverseScrollX = 0;
  public reverseMode = false;
  public _scrollC: Container | null = null;

  constructor(config: GameData, state: BattleState, private onExit: () => void, private onVictory: () => void, victoryRewardText: string | null = null, reverseMode = false) {
    this.config = config; this.state = state; this.victoryRewardText = victoryRewardText;
    this.reverseMode = reverseMode;
    this.squadDefs = state.squadHeroIds.map((id) => config.heroes[id]).filter((d): d is HeroDef => !!d);
    if (reverseMode) { this.initReverse(); return; }
    this.build();
  }

  private initReverse(): void {
    this.state.battleFunds = 99999;
    const isMir = getGameMode() === 'mirror' || getGameMode() === 'mirror_debug';
    if (!isMir) {
      this.state.barrier.barriersLeft = 0; this.state.barrier.sealHp = 0;
      const counts: Record<string, number> = {};
      for (const w of this.state.waves) for (const s of w.spawns) {
        const d = this.config.enemies[s.enemyId]; if (!d) continue;
        counts[s.enemyId] = (counts[s.enemyId] ?? 0) + s.count;
      }
      this.reverseEnemyCards = Object.entries(counts).map(([id, c]) => ({ id, name: this.config.enemies[id]!.name, emoji: this.config.enemies[id]!.emoji, remaining: c }));
    }
    if (isMir) { this.placeMirrorAI(); } else { this.placeAI(); }
    this.build();
  }

  // AI 阵型（从左到右 col 0→6）：沈万三 李广 赵云 赵云 赵云 荆轲 荆轲
  // 镜像模式用反转版：荆轲靠中间，沈万三靠右边
  private readonly AI_FORMATION = ['shen_wansan','li_guang','zhao_yun','zhao_yun','zhao_yun','jing_ke','jing_ke'];
  private readonly AI_FORMATION_MIRROR = ['jing_ke','jing_ke','zhao_yun','zhao_yun','zhao_yun','li_guang','shen_wansan'];

  private placeAI(): void {
    const getCost = (id: string) => deployCost(this.config.heroes[id]!);
    const getLv = (id: string) => isDebugMode() ? 10 : (loadSave().ownedHeroes.find((h) => h.heroId === id)?.level ?? 10);

    for (let row = 0; row < ROWS; row++) {
      for (let ci = 0; ci < this.AI_FORMATION.length; ci++) {
        const id = this.AI_FORMATION[ci]!;
        const col = ci;
        if (this.state.heroes.some((h) => h.row === row && h.col === col)) continue;
        const cost = getCost(id);
        if (this.state.battleFunds < cost) continue;
        if (!this.state.squadHeroIds.includes(id)) this.state.squadHeroIds.push(id);
        if (!this.state.heroLevels[id]) this.state.heroLevels[id] = getLv(id);
        const r = tryPlaceHero(this.state, id, row, col);
        if (r === 'ok') this.state.battleFunds -= cost;
      }
    }
  }

  // 镜像模式：AI占右半场(cols 7-13)，荆轲靠中间迎敌
  private placeMirrorAI(): void {
    if (this.state.elapsedMs < 60000) return; // 1分钟后开始
    const getLv = (id: string) => isDebugMode() ? 10 : (loadSave().ownedHeroes.find((h) => h.heroId === id)?.level ?? 10);
    for (let row = 0; row < ROWS; row++) {
      for (let ci = 0; ci < this.AI_FORMATION_MIRROR.length; ci++) {
        const id = this.AI_FORMATION_MIRROR[ci]!;
        const col = 7 + ci;
        if (col >= MIRROR_COLS) break;
        if (this.state.heroes.some((h) => h.row === row && h.col === col)) continue;
        if (!this.state.squadHeroIds.includes(id)) this.state.squadHeroIds.push(id);
        if (!this.state.heroLevels[id]) this.state.heroLevels[id] = getLv(id);
        tryPlaceHero(this.state, id, row, col);
      }
    }
  }

  private checkDeadHeroes(): void {
    const getCost = (id: string) => deployCost(this.config.heroes[id]!);
    const getLv = (id: string) => isDebugMode() ? 10 : (loadSave().ownedHeroes.find((h) => h.heroId === id)?.level ?? 10);
    for (let row = 0; row < ROWS; row++) {
      for (let ci = 0; ci < this.AI_FORMATION.length; ci++) {
        const id = this.AI_FORMATION[ci]!;
        const col = ci;
        if (!this.state.heroes.some((h) => h.row === row && h.col === col)) {
          const cost = getCost(id);
          if (this.state.battleFunds < cost) continue;
          if (!this.state.squadHeroIds.includes(id)) this.state.squadHeroIds.push(id);
          if (!this.state.heroLevels[id]) this.state.heroLevels[id] = getLv(id);
          const r = tryPlaceHero(this.state, id, row, col);
          if (r === 'ok') this.state.battleFunds -= cost;
        }
      }
    }
  }

  private spawnReverseEnemy(defId: string, row: number): void {
    const def = this.config.enemies[defId]!;
    this.state.enemies.push({
      uid: `rv_${Date.now()}_${Math.random()}`, defId, row,
      x: COLS * CELL_W - 10, hp: def.maxHp, maxHp: def.maxHp,
      defense: def.defense, speed: def.speed, damage: def.damage, barrierDamage: def.barrierDamage,
      statuses: [], mechanic: {}, skillCooldowns: {}, attackingHeroId: null, attackingEnemyId: null,
    } as any);
  }

  private build(): void {
    const cols = this.state.grid[0]?.length ?? COLS;
    const w = cols * CELL_W;
    const bg = new Graphics(); bg.rect(0, 0, w, GRID_TOP + GRID_H + 120).fill({ color: 0x2a3828 }); this.container.addChild(bg);
    const mountains = new Graphics(); mountains.rect(0, 0, w, GRID_TOP).fill({ color: 0x1a2830, alpha: 0.85 }); this.container.addChild(mountains);
    this.gridLayer.y = GRID_TOP; this.gridLayer.addChild(this.gridGfx, this.unitsLayer, this.fxLayer);
    this.container.addChild(this.gridLayer, this.hudLayer);
    this.drawGrid();

    // 镜像模式：楚河汉界（14列中间）
    const isMirrorMode = getGameMode() === 'mirror' || getGameMode() === 'mirror_debug';
    if (isMirrorMode) {
      const midX = 7 * CELL_W;
      const divider = new Graphics();
      divider.rect(midX - 2, GRID_TOP, 4, GRID_H).fill({ color: 0xff0000, alpha: 0.6 });
      this.container.addChild(divider);
      const label = new Text({ text: '楚河汉界', style: { fontSize: 10, fill: 0xff5252 } });
      label.anchor.set(0.5); label.position.set(midX, GRID_TOP + GRID_H / 2); this.container.addChild(label);
      // 左右标签
      const leftLbl = new Text({ text: '我方', style: { fontSize: 11, fill: 0x6abf69 } });
      leftLbl.position.set(4, GRID_TOP + 4); this.container.addChild(leftLbl);
      const rightLbl = new Text({ text: '敌方(AI)', style: { fontSize: 11, fill: 0xe57373 } });
      rightLbl.position.set(midX + 4, GRID_TOP + 4); this.container.addChild(rightLbl);
    }

    const hudBg = new Graphics(); hudBg.rect(0, 0, GRID_W, HUD_H).fill({ color: UI_THEME.hudBg, alpha: 0.95 }); hudBg.rect(0, HUD_H - 2, GRID_W, 2).stroke({ color: UI_THEME.gold, width: 2 }); this.hudLayer.addChild(hudBg);
    this.fundsText = new Text({ text: '', style: { fontFamily: 'monospace', fontSize: 15, fill: UI_THEME.fundsGold } }); this.fundsText.position.set(12, 12);
    this.sealText = new Text({ text: '', style: { fontFamily: 'monospace', fontSize: 13, fill: UI_THEME.parchment } }); this.sealText.position.set(12, 38);
    this.timerText = new Text({ text: '', style: { fontFamily: 'monospace', fontSize: 12, fill: UI_THEME.inkMuted } }); this.timerText.position.set(200, 14);
    this.waveText = new Text({ text: '', style: { fontFamily: 'monospace', fontSize: 12, fill: UI_THEME.cinnabar } }); this.waveText.position.set(200, 36);

    // Shovel button
    const shovelBtn = new Text({ text: '🪏', style: { fontSize: 20 } }); shovelBtn.position.set(370, 10); shovelBtn.eventMode = 'static'; shovelBtn.cursor = 'pointer';
    shovelBtn.on('pointertap', () => { toggleShovel(this.state); shovelBtn.style.fill = this.state.shovelMode ? 0xff5252 : 0xffffff; }); this.hudLayer.addChild(shovelBtn);

    this.statusText = new Text({ text: '', style: { fontFamily: 'serif', fontSize: 22, fill: UI_THEME.parchment, fontWeight: 'bold' } });
    this.statusText.anchor.set(0.5); this.statusText.position.set(w / 2, GRID_TOP + GRID_H / 2); this.container.addChild(this.statusText);
    this.hudLayer.addChild(this.fundsText, this.sealText, this.timerText, this.waveText);

    // Hero cards (or enemy cards in reverse mode)
    this.cardContainer.position.set(0, GRID_TOP + GRID_H); this.container.addChild(this.cardContainer);
    const cardBg = new Graphics(); cardBg.rect(0, GRID_TOP + GRID_H, w, 110).fill({ color: UI_THEME.hudBg, alpha: 0.95 }); this.container.addChild(cardBg);
    const rv = getGameMode() === 'reverse' || getGameMode() === 'reverse_debug';
    if (rv) {
      const mask2 = new Graphics(); mask2.rect(0, GRID_TOP + GRID_H, GRID_W, 100).fill(0xffffff); this.container.addChild(mask2);
      const scrollC = new Container(); scrollC.mask = mask2; this.container.addChild(scrollC);
      this._scrollC = scrollC;
      scrollC.position.set(-this.reverseScrollX, GRID_TOP + GRID_H);
      let lastX = 4;
      this.reverseEnemyCards.forEach((card) => {
        if (card.remaining <= 0) return;
        const x = lastX; lastX += 74; const c = new Container(); c.position.set(x, 4);
        const bg2 = new Graphics(); bg2.roundRect(0, 0, 68, 90, 4).fill({ color: ENEMY_COLORS[card.id] ?? 0x555555, alpha: 0.9 }); c.addChild(bg2);
        if (this.reverseSelectedEnemy === card.id) { const hl = new Graphics(); hl.roundRect(0, 0, 68, 90, 4).stroke({ color: 0xffd700, width: 3 }); c.addChild(hl); }
        const em2 = new Text({ text: card.emoji, style: { fontSize: 20 } }); em2.position.set(22, 6); c.addChild(em2);
        const ct = new Text({ text: `×${card.remaining}`, style: { fontSize: 12, fill: 0xffffff, fontWeight: 'bold' } }); ct.position.set(24, 60); c.addChild(ct);
        c.eventMode = 'static'; c.cursor = 'pointer';
        const eid = card.id;
        c.on('pointertap', () => { this.reverseSelectedEnemy = this.reverseSelectedEnemy === eid ? null : eid; this.build(); });
        scrollC.addChild(c);
      });
    } else {
      this.squadDefs.forEach((def, idx) => {
        const x = 8 + idx * (96 + CARD_GAP); const card = new Container(); card.position.set(x, 8);
        const bg2 = new Graphics(); bg2.roundRect(0, 0, 96, CARD_H, 6).fill({ color: UI_THEME.cardBg, alpha: 0.9 }); card.addChild(bg2);
        const emoji = new Text({ text: def.emoji, style: { fontSize: 22 } }); emoji.position.set(8, 2); card.addChild(emoji);
        const name = new Text({ text: def.name, style: { fontFamily: 'serif', fontSize: 12, fill: UI_THEME.parchment, fontWeight: 'bold' } }); name.position.set(38, 4); card.addChild(name);
        const cost = new Text({ text: `${deployCost(def)}费`, style: { fontSize: 11, fill: UI_THEME.gold } }); cost.position.set(8, 34); card.addChild(cost);
        card.eventMode = 'static'; card.cursor = 'pointer';
        card.on('pointertap', () => selectHero(this.state, this.state.selectedHeroDefId === def.id ? null : def.id));
        this.cardContainer.addChild(card);
      });
    }
  }

  private onPointer(gx: number, gy: number): void {
    const s = this.state;
    if (s.phase === 'victory') { this.onVictory(); return; }
    if (s.phase === 'defeat') { this.onExit(); return; }
    if (s.phase === 'paused') { togglePause(s); return; }
    // Reverse mode: place enemy
    if (getGameMode() === 'reverse' || getGameMode() === 'reverse_debug') {
      if (this.reverseSelectedEnemy && gy >= GRID_TOP && gy < GRID_TOP + GRID_H && gx >= 0 && gx < GRID_W) {
        if (this.reverseCooldown > 0 || this.reversePlaced >= 5) return;
        const card = this.reverseEnemyCards.find((c) => c.id === this.reverseSelectedEnemy);
        if (!card || card.remaining <= 0) return;
        const row = Math.floor((gy - GRID_TOP) / CELL_H);
        this.spawnReverseEnemy(this.reverseSelectedEnemy, row);
        card.remaining--; this.reversePlaced++;
        if (this.reversePlaced >= 5) this.reverseCooldown = 5000;
        if (card.remaining <= 0) this.reverseSelectedEnemy = null;
      }
      return;
    }
    const lx = gx; const ly = gy - GRID_TOP;
    if (ly < 0 || ly >= GRID_H || lx < 0 || lx >= GRID_W) return;
    const col = Math.floor(lx / CELL_W); const row = Math.floor(ly / CELL_H);
    if (s.shovelMode) { tryShovelHero(s, row, col); return; }
    if (s.selectedHeroDefId) { tryPlaceHero(s, s.selectedHeroDefId, row, col); }
  }

  update(dtMs: number): void {
    const s = this.state;
    if (s.phase === 'playing') {
      // Reverse mode AI
      if (this.reverseMode) {
        if (this.reverseCooldown > 0) { this.reverseCooldown -= dtMs; if (this.reverseCooldown <= 0) { this.reverseCooldown = 0; this.reversePlaced = 0; } }
        this.reverseAiTimer += dtMs;
        if (this.reverseAiTimer > 3000) { this.reverseAiTimer = 0; this.state.battleFunds = 99999; if (getGameMode() === 'mirror' || getGameMode() === 'mirror_debug') { this.placeMirrorAI(); } else { this.placeAI(); this.checkDeadHeroes(); } }
      }
      this.logicAccum += dtMs; while (this.logicAccum >= 50) { tickBattle(s, 50); this.logicAccum -= 50; }
    }
    this.fundsText.text = `战费 ${s.battleFunds}`;
    this.sealText.text = `关隘 ${s.barrier.sealHp}/${s.barrier.maxSealHp}  屏障×${s.barrier.barriersLeft}`;
    const sec = Math.floor(s.elapsedMs / 1000);
    this.timerText.text = `${sec}s / ${Math.floor(s.durationMs / 1000)}s`;
    const ml = getGameMode();
    if (ml === 'mirror' || ml === 'mirror_debug') this.waveText.text = `🪞镜像 ${getMirrorScores()}`;
    else this.waveText.text = ml === 'endless' ? `无尽·波${s.waveIndex}` : ml === 'speed' ? '极速' : `波 ${s.waveIndex}/${s.waves.length}`;
    if (s.phase === 'victory') this.statusText.text = this.victoryRewardText ? `守关成功 · ${this.victoryRewardText} · 点击继续` : '守关成功 · 点击继续';
    else if (s.phase === 'defeat') this.statusText.text = '守关失败 · 点击返回';
    else this.statusText.text = s.phase === 'paused' ? '暂停中 · 点击继续' : '';
    this.drawUnits();
  }

  private drawGrid(): void { this.gridGfx.clear(); const cols = this.state.grid[0]?.length ?? COLS; for (let r = 0; r < ROWS; r++) { for (let c = 0; c < cols; c++) { this.gridGfx.rect(c * CELL_W, r * CELL_H, CELL_W, CELL_H).stroke({ color: UI_THEME.gridLine, width: 1 }); } } }

  private drawUnits(): void {
    this.unitsLayer.removeChildren(); this.fxLayer.removeChildren();
    for (const dish of this.state.dishes) { const g = new Graphics(); g.roundRect(dish.col * CELL_W + 10, dish.row * CELL_H + 14, CELL_W - 20, CELL_H - 28, 6).fill({ color: 0xffcc80, alpha: 0.9 }); this.unitsLayer.addChild(g); const em = new Text({ text: '🍜', style: { fontSize: 22 } }); em.position.set(dish.col * CELL_W + 18, dish.row * CELL_H + 16); this.unitsLayer.addChild(em); }
    for (const hazard of this.state.hazards) { const g = new Graphics(); g.rect(hazard.col * CELL_W + 4, hazard.row * CELL_H + 4, CELL_W - 8, CELL_H - 8).fill({ color: 0x558b2f, alpha: 0.35 }); this.unitsLayer.addChild(g); }
    for (const marker of this.state.deathMarkers) { const g = new Graphics(); g.circle(marker.col * CELL_W + CELL_W / 2, marker.row * CELL_H + CELL_H / 2, 10).fill({ color: 0x5d4037, alpha: 0.55 }); this.unitsLayer.addChild(g); }
    for (const trap of this.state.traps) { const g = new Graphics(); g.roundRect(trap.col * CELL_W + 12, trap.row * CELL_H + 18, CELL_W - 24, CELL_H - 36, 6).fill({ color: 0xffab91, alpha: 0.85 }); g.roundRect(trap.col * CELL_W + 12, trap.row * CELL_H + 18, CELL_W - 24, CELL_H - 36, 6).stroke({ color: 0xffab91, width: 2 }); this.unitsLayer.addChild(g); const em = new Text({ text: '🪤', style: { fontSize: 20 } }); em.position.set(trap.col * CELL_W + 20, trap.row * CELL_H + 20); this.unitsLayer.addChild(em); }
    for (const hero of this.state.heroes) {
      const def = this.config.heroes[hero.defId]!; let color: number = ROLE_COLORS[def.role];
      if (hero.statuses.some((s) => s.type === 'silenced' && s.remainingMs > 0)) color = 0x7e57c2;
      else if (hero.statuses.some((s) => s.type === 'agitated' && s.remainingMs > 0)) color = 0xab47bc;
      else if (hero.statuses.some((s) => s.type === 'blind' && s.remainingMs > 0)) color = 0x546e7a;
      else if (hero.statuses.some((s) => s.type === 'poison' && s.remainingMs > 0)) color = 0x66bb6a;
      const g = new Graphics(); g.roundRect(hero.col * CELL_W + 6, hero.row * CELL_H + 8, CELL_W - 12, CELL_H - 16, 6).fill({ color, alpha: 0.85 }); this.unitsLayer.addChild(g);
      const em = new Text({ text: def.emoji, style: { fontSize: 26 } }); em.position.set(hero.col * CELL_W + 14, hero.row * CELL_H + 12); this.unitsLayer.addChild(em);
      const hpW = ((CELL_W - 16) * hero.hp) / hero.maxHp; const hp = new Graphics(); hp.rect(hero.col * CELL_W + 8, hero.row * CELL_H + CELL_H - 12, Math.max(1, hpW), 4).fill({ color: UI_THEME.hpHero }); this.unitsLayer.addChild(hp);
    }
    for (const enemy of this.state.enemies) {
      const def = this.config.enemies[enemy.defId]; let color = ENEMY_COLORS[enemy.defId] ?? 0xe57373;
      if (enemy.statuses.some((s) => s.type === 'charmed' && s.remainingMs > 0)) color = UI_THEME.charmed;
      else if (enemy.statuses.some((s) => s.type === 'frozen' && s.remainingMs > 0)) color = 0x81d4fa;
      else if (enemy.statuses.some((s) => s.type === 'poison' && s.remainingMs > 0)) color = 0x66bb6a;
      else if (enemy.statuses.some((s) => s.type === 'enraged' && s.remainingMs > 0)) color = 0xff5252;
      const stealth = def?.mechanic === 'stealth_scout' && enemy.mechanic.stealth;
      const g = new Graphics(); g.roundRect(enemy.x - 4, enemy.row * CELL_H + 10, CELL_W - 16, CELL_H - 20, 4).fill({ color, alpha: stealth ? 0.35 : 0.9 }); this.unitsLayer.addChild(g);
      const em = new Text({ text: def?.emoji ?? '👹', style: { fontSize: 20 } }); em.alpha = stealth ? 0.45 : 1; em.position.set(enemy.x, enemy.row * CELL_H + 14); this.unitsLayer.addChild(em);
      if (enemy.mechanic.stationed) { const bar = new Graphics(); bar.rect(enemy.x - 6, enemy.row * CELL_H + CELL_H - 8, CELL_W - 8, 3).fill({ color: 0xffd54f }); this.unitsLayer.addChild(bar); }
    }
    // Minions
    for (const m of this.state.minions) { const g = new Graphics(); g.roundRect(m.x - 4, m.row * CELL_H + 10, CELL_W - 16, CELL_H - 20, 4).fill({ color: 0xbcaaa4, alpha: 0.85 }); this.unitsLayer.addChild(g); const em = new Text({ text: '🗿', style: { fontSize: 18 } }); em.position.set(m.x, m.row * CELL_H + 14); this.unitsLayer.addChild(em); const hpW2 = ((CELL_W - 16) * m.hp) / m.maxHp; const hp2 = new Graphics(); hp2.rect(m.x - 4, m.row * CELL_H + CELL_H - 8, Math.max(1, hpW2), 3).fill({ color: 0x6abf69 }); this.unitsLayer.addChild(hp2); }
    // Walls
    for (const wall of this.state.walls) { const g2 = new Graphics(); g2.rect(wall.col * CELL_W + 2, wall.row * CELL_H + 2, CELL_W - 4, CELL_H - 4).fill({ color: 0x8d6e63, alpha: 0.8 }); this.unitsLayer.addChild(g2); }
    // Floating text
    for (const ft of this.state.floatingTexts) { const t = new Text({ text: ft.text, style: { fontSize: 13, fill: ft.color, fontWeight: 'bold' } }); t.position.set(ft.x, ft.y); this.fxLayer.addChild(t); }
  }
}

export async function createBattleApp(parent: HTMLElement, config: GameData, state: BattleState, onExit: () => void, onVictory: () => void, victoryRewardText: string | null = null, reverseMode = false): Promise<{ destroy: () => void; scene: BattleScene }> {
  const scene = new BattleScene(config, state, onExit, onVictory, victoryRewardText, reverseMode);
  const isMirror = state.grid[0]!.length === MIRROR_COLS;
  const appW = isMirror ? MIRROR_COLS * CELL_W : GRID_W;
  const app = new Application(); await app.init({ width: appW, height: GRID_TOP + GRID_H + 120, backgroundColor: UI_THEME.canvasBg, antialias: false });
  const mount = mountStage(parent, app); app.stage.addChild(scene.container);
  const onKey = (e: KeyboardEvent) => { if (e.key === 'p' || e.key === 'P' || e.key === ' ') { e.preventDefault(); togglePause(state); } if (e.key === 'Escape') onExit(); };
  window.addEventListener('keydown', onKey);
  app.ticker.add((ticker) => { scene.update(ticker.deltaMS); });
  app.canvas.addEventListener('pointerdown', (e: PointerEvent) => { const rect = app.canvas.getBoundingClientRect(); scene['onPointer'](e.clientX - rect.left, e.clientY - rect.top); });
  app.canvas.addEventListener('wheel', (e: WheelEvent) => { e.preventDefault(); if (scene.reverseMode) { scene.reverseScrollX = Math.max(0, scene.reverseScrollX + (e.deltaX || e.deltaY)); if (scene._scrollC) scene._scrollC.position.x = -scene.reverseScrollX; } });
  return { scene, destroy: () => { window.removeEventListener('keydown', onKey); app.ticker.stop(); mount.destroy(); app.destroy(true); } };
}
