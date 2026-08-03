import { Container, Graphics, Text } from 'pixi.js';
import type { GameMode } from '../app/progress.ts';
import { drawParchmentBg, STAGE_H, STAGE_W } from '../app/ui.ts';
import { UI_THEME } from '../core/constants.ts';

export class ModeSelectScene {
  readonly container = new Container();
  private scrollContent = new Container();
  private scrollY = 0;
  private maxScroll = 0;
  private detachWheel: (() => void) | null = null;

  constructor(onPick: (mode: GameMode) => void) { this.build(onPick); }

  attachWheel(canvas: HTMLCanvasElement): void {
    this.detachWheel?.();
    const handler = (e: WheelEvent) => {
      if (this.maxScroll <= 0) return;
      e.preventDefault();
      this.scrollY = Math.max(0, Math.min(this.maxScroll, this.scrollY + e.deltaY));
      this.scrollContent.y = 92 - this.scrollY;
    };
    canvas.addEventListener('wheel', handler, { passive: false });
    this.detachWheel = () => canvas.removeEventListener('wheel', handler);
  }

  destroy(): void { this.detachWheel?.(); }

  private build(onPick: (mode: GameMode) => void): void {
    drawParchmentBg(this.container);
    const title = new Text({ text: '名将录', style: { fontFamily: 'serif', fontSize: 36, fill: UI_THEME.gold, fontWeight: 'bold' } });
    title.anchor.set(0.5); title.position.set(STAGE_W / 2, 44); this.container.addChild(title);
    const sub = new Text({ text: '选择游戏模式（滚轮浏览）', style: { fontFamily: 'serif', fontSize: 14, fill: UI_THEME.parchment } });
    sub.anchor.set(0.5); sub.position.set(STAGE_W / 2, 76); this.container.addChild(sub);

    const mask = new Graphics();
    mask.rect(20, 92, STAGE_W - 40, STAGE_H - 140).fill(0xffffff);
    this.container.addChild(mask);
    this.scrollContent = new Container();
    this.scrollContent.mask = mask;
    this.container.addChild(this.scrollContent);

    const modes: { label: string; desc: string; color: number; mode: GameMode }[] = [
      { label: '标准模式', desc: '逐关解锁 · 铜钱通关获得', color: UI_THEME.jade, mode: 'standard' },
      { label: '调试模式', desc: '全解锁 · 无限铜钱', color: UI_THEME.debug, mode: 'debug' },
      { label: '🔄 标准融合', desc: '同格堆叠等级', color: 0xff9800, mode: 'fusion' },
      { label: '🔄 调试融合', desc: '全解锁+无限钱+融合', color: UI_THEME.cinnabar, mode: 'fusion_debug' },
      { label: '🌊 无尽', desc: '无限波次 · 看你能扛几波', color: 0x29b6f6, mode: 'endless' },
      { label: '🌊 无尽·调试', desc: '全英雄+无限钱+无尽', color: 0x4fc3f7, mode: 'endless_debug' },
      { label: '⏱️ 极速', desc: '3分钟 · 杀敌加秒', color: 0xff7043, mode: 'speed' },
      { label: '⏱️ 极速·调试', desc: '全英雄+无限钱+极速', color: 0xff8a65, mode: 'speed_debug' },
      { label: '🔄 镜像对战', desc: '你的英雄 vs AI同英雄', color: 0xce93d8, mode: 'mirror' },
      { label: '🔄 镜像·调试', desc: '全英雄+无限钱+镜像', color: 0xe1bee7, mode: 'mirror_debug' },
      { label: '🔀 反向塔防', desc: '你买敌军 · AI防守', color: 0xef5350, mode: 'reverse' },
      { label: '🔀 反向·调试', desc: '全敌军+无限放+反向', color: 0xff8a80, mode: 'reverse_debug' },
      { label: '🏛️ 迷宫探索', desc: '1-2个英雄·A*寻路敌军·捡武器', color: 0x8d6e63, mode: 'maze' },
      { label: '🏛️ 迷宫·调试', desc: '全英雄+无限武器+迷宫', color: 0xa1887f, mode: 'maze_debug' },
      { label: '🏃 跑酷', desc: '硬核跳跃·躲刺过坑·冲终点', color: 0x4caf50, mode: 'parkour' },
      { label: '🏃 跑酷·调试', desc: '全英雄+跑酷', color: 0x81c784, mode: 'parkour_debug' },
    ];

    const cardH = 62; const gap = 6;
    modes.forEach((m, i) => {
      const card = new Container(); card.position.set(56, i * (cardH + gap));
      const w = STAGE_W - 112; const h = cardH;
      const bg = new Graphics(); bg.roundRect(0, 0, w, h, 6).fill({ color: UI_THEME.cardBg, alpha: 0.95 }); bg.roundRect(0, 0, w, h, 6).stroke({ color: m.color, width: 2 });
      card.addChild(bg);
      const head = new Text({ text: m.label, style: { fontFamily: 'serif', fontSize: 16, fill: m.color, fontWeight: 'bold' } }); head.position.set(14, 8); card.addChild(head);
      const body = new Text({ text: m.desc, style: { fontFamily: 'monospace', fontSize: 10, fill: UI_THEME.parchment } }); body.position.set(14, 32); card.addChild(body);
      const enter = new Text({ text: '→', style: { fontSize: 16, fill: UI_THEME.gold } }); enter.position.set(w - 28, h - 22); card.addChild(enter);
      card.eventMode = 'static'; card.cursor = 'pointer';
      card.on('pointerdown', () => onPick(m.mode));
      this.scrollContent.addChild(card);
    });

    const contentH = modes.length * (cardH + gap);
    this.maxScroll = Math.max(0, contentH - (STAGE_H - 140));
    this.scrollContent.y = 92;

    const hint = new Text({ text: '所有模式独立存档，可随时切换', style: { fontFamily: 'monospace', fontSize: 10, fill: UI_THEME.inkMuted } });
    hint.anchor.set(0.5); hint.position.set(STAGE_W / 2, STAGE_H - 22); this.container.addChild(hint);
  }
}
