import { Application, Container, Graphics, Text } from 'pixi.js';
import { UI_THEME } from '../core/constants.ts';

export const STAGE_W = 768;
export const STAGE_H = 720;

export function mountStage(parent: HTMLElement, app: Application): { destroy: () => void } {
  const shell = document.createElement('div');
  shell.className = 'stage-shell';
  shell.appendChild(app.canvas);
  parent.replaceChildren(shell);
  return {
    destroy: () => {
      shell.remove();
    },
  };
}

export function makeButton(
  label: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number,
  onClick: () => void,
): Container {
  const btn = new Container();
  btn.position.set(x, y);
  btn.eventMode = 'static';
  btn.cursor = 'pointer';

  const g = new Graphics();
  g.roundRect(0, 0, w, h, 8).fill({ color: fill, alpha: 0.92 });
  g.roundRect(0, 0, w, h, 8).stroke({ color: UI_THEME.gold, width: 2 });
  btn.addChild(g);

  const t = new Text({
    text: label,
    style: {
      fontFamily: 'serif',
      fontSize: 18,
      fill: UI_THEME.parchment,
      fontWeight: 'bold',
    },
  });
  t.anchor.set(0.5);
  t.position.set(w / 2, h / 2);
  btn.addChild(t);

  btn.on('pointerdown', onClick);
  return btn;
}

export function drawParchmentBg(container: Container): void {
  const bg = new Graphics();
  bg.rect(0, 0, STAGE_W, STAGE_H).fill({ color: UI_THEME.canvasBg });
  container.addChild(bg);

  const scroll = new Graphics();
  scroll.roundRect(24, 24, STAGE_W - 48, STAGE_H - 48, 12).fill({ color: 0x2a1f18 });
  scroll.roundRect(24, 24, STAGE_W - 48, STAGE_H - 48, 12).stroke({ color: UI_THEME.border, width: 3 });
  container.addChild(scroll);
}

export async function createPixiApp(): Promise<Application> {
  const app = new Application();
  await app.init({
    width: STAGE_W,
    height: STAGE_H,
    backgroundColor: UI_THEME.canvasBg,
    antialias: false,
  });
  return app;
}
