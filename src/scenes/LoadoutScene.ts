import { Container, Graphics, Text } from 'pixi.js';
import type { PlayerSave } from '../core/types.ts';
import { gameData } from '../data/loadData.ts';
import { deployCost } from '../app/progress.ts';
import { getAllyDescription, getCategoryLabel } from '../data/heroGuide.ts';
import { ROLE_COLORS, UI_THEME } from '../core/constants.ts';
import { drawParchmentBg, makeButton, STAGE_H, STAGE_W } from '../app/ui.ts';
import type { HeroDef } from '../core/types.ts';

const SCROLL_TOP = 150;
const SCROLL_BOTTOM = 108;
const CARD_H = 88;
const CARD_GAP = 10;

export class LoadoutScene {
  readonly container = new Container();
  private selected = new Set<string>();
  private readonly pool: { def: HeroDef; level: number }[];
  private readonly maxSquad: number;
  private countText!: Text;
  private scrollContent = new Container();
  private scrollY = 0;
  private maxScroll = 0;
  private detachWheel: (() => void) | null = null;

  constructor(
    levelId: string,
    save: PlayerSave,
    maxSquadSize: number,
    onConfirm: (heroIds: string[]) => void,
    onBack: () => void,
  ) {
    const level = gameData.levels[levelId];
    const levelName = level?.name ?? (levelId === 'maze' ? '🏛️ 迷宫探索' : levelId);
    this.maxSquad = maxSquadSize;
    this.pool = save.ownedHeroes
      .map((o) => {
        const def = gameData.heroes[o.heroId];
        return def ? { def, level: o.level } : null;
      })
      .filter((x): x is { def: HeroDef; level: number } => !!x);

    const producer = this.pool.find((p) => p.def.id === 'tun_tian');
    if (producer) this.selected.add(producer.def.id);
    else if (this.pool.length > 0) this.selected.add(this.pool[0]!.def.id);

    this.build(levelName, onConfirm, onBack);
  }

  attachWheel(canvas: HTMLCanvasElement): void {
    this.detachWheel?.();
    const handler = (e: WheelEvent) => {
      if (this.maxScroll <= 0) return;
      e.preventDefault();
      this.scrollY = Math.max(0, Math.min(this.maxScroll, this.scrollY + e.deltaY));
      this.scrollContent.y = SCROLL_TOP - this.scrollY;
    };
    canvas.addEventListener('wheel', handler, { passive: false });
    this.detachWheel = () => canvas.removeEventListener('wheel', handler);
  }

  destroy(): void {
    this.detachWheel?.();
  }

  private build(levelName: string, onConfirm: (heroIds: string[]) => void, onBack: () => void): void {
    drawParchmentBg(this.container);

    const title = new Text({
      text: '编队',
      style: { fontFamily: 'serif', fontSize: 34, fill: UI_THEME.gold, fontWeight: 'bold' },
    });
    title.anchor.set(0.5);
    title.position.set(STAGE_W / 2, 48);
    this.container.addChild(title);

    const sub = new Text({
      text: `${levelName}  ·  选择最多 ${this.maxSquad} 名英雄出战`,
      style: { fontFamily: 'serif', fontSize: 14, fill: UI_THEME.parchment },
    });
    sub.anchor.set(0.5);
    sub.position.set(STAGE_W / 2, 82);
    this.container.addChild(sub);

    this.countText = new Text({
      text: '',
      style: { fontFamily: 'monospace', fontSize: 13, fill: UI_THEME.parchment },
    });
    this.countText.anchor.set(0.5);
    this.countText.position.set(STAGE_W / 2, 108);
    this.container.addChild(this.countText);

    const tip = new Text({
      text: '滚轮浏览英雄 · 点击卡片选中/取消',
      style: { fontFamily: 'monospace', fontSize: 11, fill: UI_THEME.inkMuted },
    });
    tip.anchor.set(0.5);
    tip.position.set(STAGE_W / 2, 128);
    this.container.addChild(tip);

    const scrollH = STAGE_H - SCROLL_TOP - SCROLL_BOTTOM;
    const mask = new Graphics();
    mask.rect(32, SCROLL_TOP, STAGE_W - 64, scrollH).fill(0xffffff);
    this.container.addChild(mask);

    this.scrollContent = new Container();
    this.scrollContent.mask = mask;
    this.container.addChild(this.scrollContent);

    const CARD_W = STAGE_W - 80;
    let y = 0;
    for (const { def, level } of this.pool) {
      this.scrollContent.addChild(this.makeCard(def, level, 40, y, CARD_W, CARD_H));
      y += CARD_H + CARD_GAP;
    }

    const contentH = this.pool.length * (CARD_H + CARD_GAP) - CARD_GAP;
    this.maxScroll = Math.max(0, contentH - scrollH);
    this.scrollContent.y = SCROLL_TOP;

    this.container.addChild(
      makeButton('开始战斗', STAGE_W / 2 - 130, STAGE_H - 88, 160, 44, UI_THEME.cinnabar, () => {
        if (this.selected.size === 0) return;
        onConfirm(this.getSelectedIds());
      }),
    );
    this.container.addChild(makeButton('返回', STAGE_W / 2 + 40, STAGE_H - 88, 90, 44, 0x4a3a30, onBack));

    this.refreshCount();
  }

  private makeCard(
    def: HeroDef,
    level: number,
    x: number,
    y: number,
    w: number,
    h: number,
  ): Container {
    const card = new Container();
    card.position.set(x, y);
    card.eventMode = 'static';
    card.cursor = 'pointer';

    const bg = new Graphics();
    card.addChild(bg);

    const emoji = new Text({ text: def.emoji, style: { fontSize: 28 } });
    emoji.position.set(12, 12);
    card.addChild(emoji);

    const name = new Text({
      text: `${def.name} Lv.${level}`,
      style: { fontFamily: 'serif', fontSize: 16, fill: UI_THEME.parchment, fontWeight: 'bold' },
    });
    name.position.set(52, 10);
    card.addChild(name);

    const meta = new Text({
      text: `${getCategoryLabel(def.role)} · 出战 ${deployCost(def)} 战费`,
      style: { fontFamily: 'monospace', fontSize: 11, fill: UI_THEME.gold },
    });
    meta.position.set(52, 32);
    card.addChild(meta);

    const desc = new Text({
      text: getAllyDescription(def, level),
      style: {
        fontFamily: 'serif',
        fontSize: 10,
        fill: UI_THEME.inkMuted,
        wordWrap: true,
        wordWrapWidth: w - 90,
      },
    });
    desc.position.set(52, 50);
    card.addChild(desc);

    const check = new Text({
      text: '✓',
      style: { fontSize: 22, fill: UI_THEME.jade, fontWeight: 'bold' },
    });
    check.position.set(w - 36, 10);
    check.visible = false;
    card.addChild(check);

    const paint = () => {
      const on = this.selected.has(def.id);
      bg.clear();
      bg.roundRect(0, 0, w, h, 8).fill({ color: ROLE_COLORS[def.role], alpha: on ? 0.45 : 0.2 });
      if (on) bg.roundRect(0, 0, w, h, 8).stroke({ color: UI_THEME.jade, width: 2 });
      check.visible = on;
    };
    paint();

    card.on('pointerdown', () => {
      if (this.selected.has(def.id)) {
        this.selected.delete(def.id);
      } else if (this.selected.size < this.maxSquad) {
        this.selected.add(def.id);
      }
      paint();
      this.refreshCount();
    });

    return card;
  }

  private refreshCount(): void {
    this.countText.text = `已选 ${this.selected.size} / ${this.maxSquad}`;
  }

  getSelectedIds(): string[] {
    return this.pool.filter((p) => this.selected.has(p.def.id)).map((p) => p.def.id);
  }
}
