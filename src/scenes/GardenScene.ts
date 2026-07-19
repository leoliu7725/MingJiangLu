import { Container, Graphics, Text } from 'pixi.js';
import type { PlayerSave } from '../core/types.ts';
import { gameData } from '../data/loadData.ts';
import { drawParchmentBg, makeButton, STAGE_H, STAGE_W } from '../app/ui.ts';
import { UI_THEME } from '../core/constants.ts';
import { loadGarden, saveGarden, collectOfflineEarnings, waterGarden, fertilizeGarden, type GardenState } from '../systems/GardenSystem.ts';

export class GardenScene {
  readonly container = new Container();
  private garden: GardenState;
  private save: PlayerSave;
  private readonly onSaveChange: (save: PlayerSave) => void;
  private readonly onBack: () => void;
  private heroPickTarget = -1;
  private pickScrollX = 0;
  private pickMaxScroll = 0;

  constructor(save: PlayerSave, onSaveChange: (save: PlayerSave) => void, onBack: () => void) {
    this.save = save;
    this.onSaveChange = onSaveChange;
    this.onBack = onBack;
    const result = collectOfflineEarnings(loadGarden(), save);
    this.garden = loadGarden();
    if (result.copperGained > 0 || result.leveledUp.length > 0) onSaveChange(save);
    this.build();
  }

  private build(): void {
    this.container.removeChildren();
    drawParchmentBg(this.container);
    const title = new Text({ text: '🌻 后花园', style: { fontFamily: 'serif', fontSize: 36, fill: UI_THEME.gold, fontWeight: 'bold' } });
    title.anchor.set(0.5); title.position.set(STAGE_W / 2, 40); this.container.addChild(title);
    const copper = new Text({ text: `💰 ${this.save.silver}`, style: { fontFamily: 'monospace', fontSize: 15, fill: UI_THEME.gold } });
    copper.anchor.set(0.5); copper.position.set(STAGE_W / 2, 75); this.container.addChild(copper);

    const now = Date.now();
    const watered = now < this.garden.wateredUntil;
    const fertilized = now < this.garden.fertilizerUntil;
    const mult = (watered ? 2 : 1) * (fertilized ? 4 : 1);
    const multText = new Text({ text: `×${mult} ${watered?'💧':''}${fertilized?'🧪':''}`, style: { fontSize: 12, fill: UI_THEME.gold } });
    multText.anchor.set(0.5); multText.position.set(STAGE_W / 2, 98); this.container.addChild(multText);

    this.container.addChild(makeButton('💧 浇水(1h×2)', 40, 120, 140, 32, 0x29b6f6, () => { waterGarden(this.garden); this.build(); }));
    this.container.addChild(makeButton('🧪 施肥(30m×4·500💰)', 200, 120, 180, 32, 0x8bc34a, () => {
      if (fertilizeGarden(this.garden, this.save, 500)) { this.onSaveChange(this.save); this.build(); }
    }));

    // Garden slots
    const slotW = 130; const slotH = 130; const gap = 12;
    const startX = (STAGE_W - (3 * slotW + 2 * gap)) / 2;
    for (let i = 0; i < this.garden.maxSlots; i++) {
      const x = startX + (i % 3) * (slotW + gap);
      const y = 162 + Math.floor(i / 3) * (slotH + gap);
      const slot = this.garden.slots[i];
      const card = new Container(); card.position.set(x, y);
      const bg = new Graphics();
      bg.roundRect(0, 0, slotW, slotH, 8).fill({ color: slot ? 0x2a3a28 : 0x1a2818, alpha: 0.9 });
      bg.roundRect(0, 0, slotW, slotH, 8).stroke({ color: slot ? UI_THEME.gold : UI_THEME.border, width: 2 });
      card.addChild(bg);
      if (slot) {
        const def = gameData.heroes[slot.heroId];
        if (def) {
          const em = new Text({ text: def.emoji, style: { fontSize: 32 } }); em.position.set(8, 6); card.addChild(em);
          const nm = new Text({ text: def.name, style: { fontFamily: 'serif', fontSize: 14, fill: UI_THEME.parchment, fontWeight: 'bold' } }); nm.position.set(52, 10); card.addChild(nm);
          const owned = this.save.ownedHeroes.find((h) => h.heroId === slot.heroId);
          const lv = owned?.level ?? 1;
          const lvText = new Text({ text: `Lv.${lv}`, style: { fontSize: 12, fill: UI_THEME.gold } }); lvText.position.set(52, 30); card.addChild(lvText);
          const rate = new Text({ text: `💰${lv*2}/min`, style: { fontSize: 10, fill: UI_THEME.jade } }); rate.position.set(8, 60); card.addChild(rate);
          const t = new Text({ text: `🕐${Math.floor((Date.now()-slot.placedAt)/60000)}min`, style: { fontSize: 9, fill: UI_THEME.inkMuted } }); t.position.set(8, 76); card.addChild(t);
          card.eventMode = 'static'; card.cursor = 'pointer';
          const idx = i;
          card.on('pointertap', () => { this.garden.slots[idx] = null; saveGarden(this.garden); this.build(); });
        }
      } else {
        const add = new Text({ text: '+', style: { fontSize: 36, fill: UI_THEME.inkMuted } }); add.anchor.set(0.5); add.position.set(slotW/2, slotH/2-10); card.addChild(add);
        const lbl = new Text({ text: '点击选英雄', style: { fontSize: 10, fill: UI_THEME.inkMuted } }); lbl.anchor.set(0.5); lbl.position.set(slotW/2, slotH/2+22); card.addChild(lbl);
        card.eventMode = 'static'; card.cursor = 'pointer';
        const idx = i;
        card.on('pointertap', () => { this.heroPickTarget = idx; this.pickScrollX = 0; this.build(); });
      }
      this.container.addChild(card);
    }

    // Hero picker with horizontal scroll
    if (this.heroPickTarget >= 0) {
      const pickY = STAGE_H - 110;
      const pickBg = new Graphics();
      pickBg.rect(0, pickY - 4, STAGE_W, 100).fill({ color: 0x0d0d0d, alpha: 0.97 });
      pickBg.rect(0, pickY - 6, STAGE_W, 2).stroke({ color: UI_THEME.gold, width: 2 });
      this.container.addChild(pickBg);

      const mask2 = new Graphics();
      mask2.rect(8, pickY, STAGE_W - 48, 88).fill(0xffffff);
      this.container.addChild(mask2);

      const pickContent = new Container();
      pickContent.mask = mask2;
      this.container.addChild(pickContent);

      const ownedHeroes = this.save.ownedHeroes;
      pickContent.position.set(8 - this.pickScrollX, pickY);
      let ox = 0;
      for (const oh of ownedHeroes) {
        const def = gameData.heroes[oh.heroId];
        if (!def) continue;
        const btn = new Container(); btn.position.set(ox, 0);
        const g = new Graphics(); g.roundRect(0, 0, 72, 84, 6).fill({ color: 0x2a1f18 }); btn.addChild(g);
        const em = new Text({ text: def.emoji, style: { fontSize: 24 } }); em.position.set(20, 4); btn.addChild(em);
        const nm = new Text({ text: def.name, style: { fontSize: 9, fill: UI_THEME.parchment } }); nm.anchor.set(0.5); nm.position.set(36, 44); btn.addChild(nm);
        const lv = new Text({ text: `Lv.${oh.level}`, style: { fontSize: 10, fill: UI_THEME.gold } }); lv.anchor.set(0.5); lv.position.set(36, 58); btn.addChild(lv);
        btn.eventMode = 'static'; btn.cursor = 'pointer';
        const hid = oh.heroId;
        btn.on('pointertap', () => {
          this.garden.slots[this.heroPickTarget] = { heroId: hid, placedAt: Date.now() };
          saveGarden(this.garden); this.heroPickTarget = -1; this.build();
        });
        pickContent.addChild(btn);
        ox += 80;
      }
      this.pickMaxScroll = Math.max(0, ox - (STAGE_W - 56));

      // Close button
      const closeBtn = new Text({ text: '✕', style: { fontSize: 22, fill: 0xff5252 } });
      closeBtn.position.set(STAGE_W - 40, pickY); closeBtn.eventMode = 'static'; closeBtn.cursor = 'pointer';
      closeBtn.on('pointertap', () => { this.heroPickTarget = -1; this.build(); });
      this.container.addChild(closeBtn);

      // Arrow hints
      if (this.pickScrollX < this.pickMaxScroll) {
        const rarr = new Text({ text: '▶', style: { fontSize: 16, fill: UI_THEME.gold } });
        rarr.position.set(STAGE_W - 50, pickY + 35); rarr.eventMode = 'static'; rarr.cursor = 'pointer';
        rarr.on('pointertap', () => { this.pickScrollX = Math.min(this.pickMaxScroll, this.pickScrollX + 200); this.build(); });
        this.container.addChild(rarr);
      }
      if (this.pickScrollX > 0) {
        const larr = new Text({ text: '◀', style: { fontSize: 16, fill: UI_THEME.gold } });
        larr.position.set(8, pickY + 35); larr.eventMode = 'static'; larr.cursor = 'pointer';
        larr.on('pointertap', () => { this.pickScrollX = Math.max(0, this.pickScrollX - 200); this.build(); });
        this.container.addChild(larr);
      }
    }

    this.container.addChild(makeButton('← 返回首页', 48, STAGE_H - 50, 140, 36, 0x4a3a30, () => { saveGarden(this.garden); this.onBack(); }));
  }
}
