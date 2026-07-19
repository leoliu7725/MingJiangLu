import { Container, Graphics, Text } from 'pixi.js';
import type { HeroDef, PlayerSave, SkillDef } from '../core/types.ts';
import { gameData } from '../data/loadData.ts';
import { deployCost, isDebugMode, tryUpgradeHero, upgradeCost } from '../app/progress.ts';
import { formatUpgradePreview, getHeroBattleStats } from '../core/heroStats.ts';
import { drawParchmentBg, makeButton, STAGE_H, STAGE_W } from '../app/ui.ts';
import { MAX_HERO_LEVEL, ROLE_LABELS, UI_THEME } from '../core/constants.ts';

export class HeroRosterScene {
  readonly container = new Container();
  private save: PlayerSave;
  private scrollContent = new Container();
  private scrollY = 0;
  private maxScroll = 0;
  private readonly onSaveChange: (save: PlayerSave) => void;
  private readonly onBack: () => void;
  private detachWheel: (() => void) | null = null;

  constructor(save: PlayerSave, onSaveChange: (save: PlayerSave) => void, onBack: () => void) {
    this.save = save;
    this.onSaveChange = onSaveChange;
    this.onBack = onBack;
    this.rebuild();
  }

  attachWheel(canvas: HTMLCanvasElement): void {
    this.detachWheel?.();
    const handler = (e: WheelEvent) => {
      if (this.maxScroll <= 0) return;
      e.preventDefault();
      this.scrollY = Math.max(0, Math.min(this.maxScroll, this.scrollY + e.deltaY));
      this.scrollContent.y = 128 - this.scrollY;
    };
    canvas.addEventListener('wheel', handler, { passive: false });
    this.detachWheel = () => canvas.removeEventListener('wheel', handler);
  }

  destroy(): void {
    this.detachWheel?.();
  }

  private rebuild(): void {
    const savedScrollY = this.scrollY;
    this.container.removeChildren();
    this.scrollY = savedScrollY;
    this.build();
    // 升级后 maxScroll 可能变化，clamp 防止溢出
    this.scrollY = Math.max(0, Math.min(this.maxScroll, this.scrollY));
    this.scrollContent.y = 128 - this.scrollY;
  }

  private build(): void {
    drawParchmentBg(this.container);

    const title = new Text({
      text: '我的英雄',
      style: { fontFamily: 'serif', fontSize: 36, fill: UI_THEME.gold, fontWeight: 'bold' },
    });
    title.anchor.set(0.5);
    title.position.set(STAGE_W / 2, 52);
    this.container.addChild(title);

    const silver = new Text({
      text: isDebugMode() ? '铜钱：∞（调试）' : `铜钱：${this.save.silver}`,
      style: { fontFamily: 'monospace', fontSize: 15, fill: UI_THEME.gold },
    });
    silver.anchor.set(0.5);
    silver.position.set(STAGE_W / 2, 88);
    this.container.addChild(silver);

    const hint = new Text({
      text: '滚轮浏览 · 点击「升级」消耗铜钱提升等级与技能',
      style: { fontFamily: 'monospace', fontSize: 11, fill: UI_THEME.inkMuted },
    });
    hint.anchor.set(0.5);
    hint.position.set(STAGE_W / 2, 112);
    this.container.addChild(hint);

    const mask = new Graphics();
    const scrollTop = 128;
    const scrollH = STAGE_H - 200;
    mask.rect(32, scrollTop, STAGE_W - 64, scrollH).fill(0xffffff);
    this.container.addChild(mask);

    this.scrollContent = new Container();
    this.scrollContent.mask = mask;
    this.container.addChild(this.scrollContent);

    const CARD_H = 216;
    const GAP = 12;
    this.save.ownedHeroes.forEach((owned, i) => {
      const def = gameData.heroes[owned.heroId];
      if (!def) return;
      this.scrollContent.addChild(this.makeHeroCard(def, owned.level, 40, i * (CARD_H + GAP)));
    });

    const contentH = this.save.ownedHeroes.length * (CARD_H + GAP);
    this.maxScroll = Math.max(0, contentH - scrollH);
    this.scrollContent.y = scrollTop;

    this.container.addChild(makeButton('← 返回首页', 48, STAGE_H - 56, 140, 40, 0x4a3a30, this.onBack));
  }

  private makeHeroCard(def: HeroDef, level: number, x: number, y: number): Container {
    const card = new Container();
    card.position.set(x, y);

    const w = STAGE_W - 80;
    const h = 204;

    const bg = new Graphics();
    bg.roundRect(0, 0, w, h, 10).fill({ color: UI_THEME.cardBg, alpha: 0.95 });
    bg.roundRect(0, 0, w, h, 10).stroke({ color: UI_THEME.border, width: 2 });
    card.addChild(bg);

    const emoji = new Text({ text: def.emoji, style: { fontSize: 36 } });
    emoji.position.set(16, 14);
    card.addChild(emoji);

    const name = new Text({
      text: `${def.name}  Lv.${level}`,
      style: { fontFamily: 'serif', fontSize: 20, fill: UI_THEME.parchment, fontWeight: 'bold' },
    });
    name.position.set(68, 12);
    card.addChild(name);

    const title = new Text({
      text: `${def.title} · ${ROLE_LABELS[def.role]}`,
      style: { fontFamily: 'serif', fontSize: 13, fill: UI_THEME.gold },
    });
    title.position.set(68, 38);
    card.addChild(title);

    const deploy = new Text({
      text: `出战费用：${deployCost(def)} 战费（局内，与等级无关）`,
      style: { fontFamily: 'monospace', fontSize: 12, fill: UI_THEME.jade },
    });
    deploy.position.set(68, 60);
    card.addChild(deploy);

    const battleStats = getHeroBattleStats(def, level);
    const statParts: string[] = [`生命 ${battleStats.maxHp}`];
    if (battleStats.attack > 0) statParts.push(`攻击 ${battleStats.attack}`);
    if (battleStats.fundPerTick !== null) statParts.push(`产费 ${battleStats.fundPerTick}`);
    if (battleStats.poisonDps !== null) statParts.push(`毒 ${battleStats.poisonDps}/秒`);
    if (battleStats.thornsPerSec !== null) statParts.push(`反伤 ${battleStats.thornsPerSec}`);
    if (battleStats.healAmount !== null) statParts.push(`治疗 ${battleStats.healAmount}`);
    if (battleStats.trapDamage !== null) statParts.push(`陷阱 ${battleStats.trapDamage}`);
    if (battleStats.defenseBreak !== null) statParts.push(`破甲 ${battleStats.defenseBreak}`);
    const statsLine = new Text({
      text: statParts.join(' · '),
      style: { fontFamily: 'monospace', fontSize: 11, fill: UI_THEME.parchment },
    });
    statsLine.position.set(68, 78);
    card.addChild(statsLine);

    const bio = new Text({
      text: def.bio,
      style: {
        fontFamily: 'serif',
        fontSize: 11,
        fill: UI_THEME.inkMuted,
        wordWrap: true,
        wordWrapWidth: w - 90,
      },
    });
    bio.position.set(68, 96);
    card.addChild(bio);

    const skillsY = 134;
    const unlocked = def.skills.filter((s) => s.unlockLevel <= level);
    const locked = def.skills.filter((s) => s.unlockLevel > level);

    card.addChild(this.skillLine('已解锁技能', unlocked, 16, skillsY, w - 32, false));
    if (locked.length > 0) {
      const lockedDisplay: SkillDef[] = locked.map((s) => ({
        ...s,
        name: `${s.name} (Lv.${s.unlockLevel})`,
      }));
      card.addChild(this.skillLine('未解锁', lockedDisplay, 16, skillsY + 34, w - 32, true));
    }

    const preview = formatUpgradePreview(def, level);
    if (preview) {
      const previewText = new Text({
        text: preview,
        style: { fontFamily: 'monospace', fontSize: 10, fill: UI_THEME.gold },
      });
      previewText.position.set(16, h - 58);
      card.addChild(previewText);
    }

    if (level < MAX_HERO_LEVEL) {
      const cost = upgradeCost(def, level);
      const canAfford = isDebugMode() || this.save.silver >= cost;
      const btn = makeButton(
        `升级 (${cost})`,
        w - 120,
        h - 44,
        100,
        32,
        canAfford ? UI_THEME.cinnabar : 0x4a3a30,
        () => {
          const next = tryUpgradeHero(this.save, def.id);
          if (!next) return;
          this.save = next;
          this.onSaveChange(next);
          this.rebuild();
        },
      );
      btn.alpha = canAfford ? 1 : 0.5;
      card.addChild(btn);
    } else {
      const maxTag = new Text({
        text: '已满级',
        style: { fontFamily: 'serif', fontSize: 12, fill: UI_THEME.gold },
      });
      maxTag.position.set(w - 80, h - 36);
      card.addChild(maxTag);
    }

    return card;
  }

  private skillLine(
    label: string,
    skills: SkillDef[],
    x: number,
    y: number,
    wrapW: number,
    muted: boolean,
  ): Container {
    const row = new Container();
    row.position.set(x, y);

    const head = new Text({
      text: `${label}：`,
      style: {
        fontFamily: 'serif',
        fontSize: 11,
        fill: muted ? UI_THEME.inkMuted : UI_THEME.parchment,
        fontWeight: 'bold',
      },
    });
    row.addChild(head);

    const body = skills.map((s) => `${s.name}—${s.description}`).join('；');
    const text = new Text({
      text: body || '无',
      style: {
        fontFamily: 'serif',
        fontSize: 10,
        fill: muted ? UI_THEME.inkMuted : 0xc9b896,
        wordWrap: true,
        wordWrapWidth: wrapW,
        lineHeight: 14,
      },
    });
    text.position.set(0, 16);
    row.addChild(text);

    return row;
  }
}
