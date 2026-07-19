import { Container, Graphics, Text } from 'pixi.js';
import type { PlayerSave } from '../core/types.ts';
import { getLevelsInOrder, getUnlockHeroName } from '../data/loadData.ts';
import { isDebugMode, isLevelUnlocked } from '../app/progress.ts';
import { drawParchmentBg, makeButton, STAGE_W, STAGE_H } from '../app/ui.ts';
import { UI_THEME } from '../core/constants.ts';

export class LevelSelectScene {
  readonly container = new Container();
  private scrollContent = new Container();
  private scrollY = 0;
  private maxScroll = 0;
  private detachWheel: (() => void) | null = null;

  constructor(
    save: PlayerSave,
    onPickLevel: (levelId: string) => void,
    onBack: () => void,
  ) {
    this.build(save, onPickLevel, onBack);
  }

  attachWheel(canvas: HTMLCanvasElement): void {
    this.detachWheel?.();
    const handler = (e: WheelEvent) => {
      if (this.maxScroll <= 0) return;
      e.preventDefault();
      this.scrollY = Math.max(0, Math.min(this.maxScroll, this.scrollY + e.deltaY));
      this.scrollContent.y = 140 - this.scrollY;
    };
    canvas.addEventListener('wheel', handler, { passive: false });
    this.detachWheel = () => canvas.removeEventListener('wheel', handler);
  }

  destroy(): void {
    this.detachWheel?.();
  }

  private build(save: PlayerSave, onPickLevel: (levelId: string) => void, onBack: () => void): void {
    drawParchmentBg(this.container);

    const title = new Text({
      text: '闯关',
      style: { fontFamily: 'serif', fontSize: 36, fill: UI_THEME.gold, fontWeight: 'bold' },
    });
    title.anchor.set(0.5);
    title.position.set(STAGE_W / 2, 56);
    this.container.addChild(title);

    const silver = new Text({
      text: isDebugMode() ? '铜钱：∞（调试）' : `铜钱：${save.silver}`,
      style: { fontFamily: 'monospace', fontSize: 15, fill: UI_THEME.gold },
    });
    silver.anchor.set(0.5);
    silver.position.set(STAGE_W / 2, 92);
    this.container.addChild(silver);

    const tip = new Text({
      text: '通关逐关解锁名将 · 滚轮浏览关卡',
      style: { fontFamily: 'monospace', fontSize: 11, fill: UI_THEME.inkMuted },
    });
    tip.anchor.set(0.5);
    tip.position.set(STAGE_W / 2, 118);
    this.container.addChild(tip);

    const mask = new Graphics();
    const scrollTop = 140;
    const scrollH = STAGE_H - 220;
    mask.rect(32, scrollTop, STAGE_W - 64, scrollH).fill(0xffffff);
    this.container.addChild(mask);

    this.scrollContent = new Container();
    this.scrollContent.mask = mask;
    this.container.addChild(this.scrollContent);

    const levels = getLevelsInOrder();
    const rowH = 118;
    levels.forEach((level, i) => {
      const unlocked = isLevelUnlocked(save, level.id);
      const completed = save.completedLevels.includes(level.id);
      const y = i * rowH;
      const unlockHero = getUnlockHeroName(level);
      const heroOwned = level.unlockHeroId
        ? save.ownedHeroes.some((h) => h.heroId === level.unlockHeroId)
        : false;

      const card = new Container();
      card.position.set(48, y);
      if (unlocked) {
        card.eventMode = 'static';
        card.cursor = 'pointer';
      }

      const bg = new Graphics();
      bg.roundRect(0, 0, STAGE_W - 96, 102, 10).fill({
        color: unlocked ? UI_THEME.cardBg : 0x1a1210,
        alpha: unlocked ? 0.95 : 0.6,
      });
      bg.roundRect(0, 0, STAGE_W - 96, 102, 10).stroke({
        color: completed ? UI_THEME.jade : UI_THEME.border,
        width: 2,
      });
      card.addChild(bg);

      const num = new Text({
        text: completed ? '★' : `${i + 1}`,
        style: { fontFamily: 'serif', fontSize: 26, fill: UI_THEME.gold },
      });
      num.position.set(20, 18);
      card.addChild(num);

      const name = new Text({
        text: level.name,
        style: {
          fontFamily: 'serif',
          fontSize: 20,
          fill: unlocked ? UI_THEME.parchment : UI_THEME.inkMuted,
          fontWeight: 'bold',
        },
      });
      name.position.set(68, 14);
      card.addChild(name);

      const desc = new Text({
        text: level.description,
        style: {
          fontFamily: 'serif',
          fontSize: 12,
          fill: UI_THEME.inkMuted,
          wordWrap: true,
          wordWrapWidth: STAGE_W - 200,
        },
      });
      desc.position.set(68, 42);
      card.addChild(desc);

      let metaText = unlocked
        ? `奖励 ${level.rewardSilver} 铜钱`
        : '🔒 通关上一关解锁';
      if (unlocked && unlockHero) {
        metaText += heroOwned ? ` · 已获得${unlockHero}` : ` · 首通得${unlockHero}`;
      }

      const meta = new Text({
        text: metaText,
        style: { fontFamily: 'monospace', fontSize: 11, fill: UI_THEME.gold },
      });
      meta.position.set(68, 76);
      card.addChild(meta);

      if (unlocked) {
        card.on('pointerdown', () => onPickLevel(level.id));
      }

      this.scrollContent.addChild(card);
    });

    const contentH = levels.length * rowH;
    this.maxScroll = Math.max(0, contentH - scrollH);
    this.scrollContent.y = scrollTop;

    this.container.addChild(makeButton('← 返回首页', 48, STAGE_H - 64, 140, 40, 0x4a3a30, onBack));
  }
}
