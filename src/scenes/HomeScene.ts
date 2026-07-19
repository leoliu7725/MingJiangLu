import { Container, Graphics, Text } from 'pixi.js';
import { getGameMode, isDebugMode, type GameMode } from '../app/progress.ts';
import { drawParchmentBg, makeButton, STAGE_H, STAGE_W } from '../app/ui.ts';
import { UI_THEME } from '../core/constants.ts';

export class HomeScene {
  readonly container = new Container();

  constructor(
    private onLevels: () => void,
    private onHeroes: () => void,
    private onReset: () => void,
    private onSwitchMode: () => void,
    private onGarden?: () => void,
  ) {
    this.build();
  }

  private build(): void {
    const mode = getGameMode();
    drawParchmentBg(this.container);

    const title = new Text({
      text: '名将录',
      style: {
        fontFamily: 'serif',
        fontSize: 52,
        fill: UI_THEME.gold,
        fontWeight: 'bold',
      },
    });
    title.anchor.set(0.5);
    title.position.set(STAGE_W / 2, 110);
    this.container.addChild(title);

    const sub = new Text({
      text: '华夏英杰 · 守土安民',
      style: { fontFamily: 'serif', fontSize: 18, fill: UI_THEME.parchment },
    });
    sub.anchor.set(0.5);
    sub.position.set(STAGE_W / 2, 156);
    this.container.addChild(sub);

    const modeBadge = new Text({
      text: modeLabel(mode),
      style: {
        fontFamily: 'monospace',
        fontSize: 13,
        fill: isDebugMode() ? UI_THEME.debug : UI_THEME.jade,
      },
    });
    modeBadge.anchor.set(0.5);
    modeBadge.position.set(STAGE_W / 2, 188);
    this.container.addChild(modeBadge);

    const deco = new Graphics();
    deco.moveTo(180, 220).lineTo(STAGE_W - 180, 220).stroke({ color: UI_THEME.border, width: 2 });
    this.container.addChild(deco);

    this.container.addChild(makeButton('闯关', STAGE_W / 2 - 110, 280, 220, 52, UI_THEME.cinnabar, this.onLevels));
    this.container.addChild(makeButton('我的英雄', STAGE_W / 2 - 110, 352, 220, 52, UI_THEME.jade, this.onHeroes));
    if (this.onGarden) this.container.addChild(makeButton('🌻 后花园', STAGE_W / 2 - 110, 424, 220, 44, 0x4caf50, this.onGarden));

    this.container.addChild(
      makeButton('切换模式', STAGE_W / 2 - 110, 496, 220, 44, 0x4a3a30, this.onSwitchMode),
    );

    this.container.addChild(
      makeButton('重置存档', STAGE_W / 2 - 90, 558, 180, 40, 0x3a2a22, this.onReset),
    );

    const hint = new Text({
      text: isDebugMode()
        ? '调试：全英雄/关卡/铜钱 · 战费仍按正常规则'
        : '开局仅屯田吏、秦锐士 · 通关逐关解锁名将',
      style: { fontFamily: 'monospace', fontSize: 11, fill: UI_THEME.inkMuted },
    });
    hint.anchor.set(0.5);
    hint.position.set(STAGE_W / 2, STAGE_H - 40);
    this.container.addChild(hint);
  }
}

function modeLabel(mode: GameMode): string {
  return mode === 'debug' ? '【调试模式】' : '【标准模式】';
}
