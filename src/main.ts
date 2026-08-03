import { HomeScene } from './scenes/HomeScene.ts';
import { ModeSelectScene } from './scenes/ModeSelectScene.ts';
import { LevelSelectScene } from './scenes/LevelSelectScene.ts';
import { HeroRosterScene } from './scenes/HeroRosterScene.ts';
import { LoadoutScene } from './scenes/LoadoutScene.ts';
import { GardenScene } from './scenes/GardenScene.ts';
import { createBattleApp } from './scenes/BattleScene.ts';
import { createMazeApp } from './scenes/MazeScene.ts';
import { createMazeState } from './systems/MazeSystem.ts';
import { createParkourApp } from './scenes/ParkourScene.ts';
import { createPixiApp, mountStage } from './app/ui.ts';
import {
  loadSave,
  loadGameMode,
  resetSave,
  setGameMode,
  markLevelComplete,
  type GameMode,
} from './app/progress.ts';
import { gameData, getUnlockHeroName } from './data/loadData.ts';
import { initSimulation, createBattleState } from './systems/BattleSimulation.ts';
import { generateEndlessWaves } from './systems/SpecialModes.ts';
import type { PlayerSave } from './core/types.ts';
import type { Application } from 'pixi.js';
import { getGameMode } from './app/progress.ts';

type SceneName = 'mode' | 'home' | 'levels' | 'heroes' | 'loadout' | 'battle' | 'garden';

const appRoot = document.querySelector<HTMLDivElement>('#app')!;

initSimulation(gameData);

let menuApp: Application | null = null;
let battleDestroy: (() => void) | null = null;
let save: PlayerSave;
let heroScene: HeroRosterScene | null = null;
let levelScene: LevelSelectScene | null = null;
let loadoutScene: LoadoutScene | null = null;
let modeScene: ModeSelectScene | null = null;
let pendingLevelId: string | null = null;

loadGameMode();
save = loadSave();

function heroLevelsMap(s: PlayerSave): Record<string, number> {
  return Object.fromEntries(s.ownedHeroes.map((h) => [h.heroId, h.level]));
}

function enterMode(mode: GameMode): void {
  save = setGameMode(mode);
  void showMenuScene('home');
}

async function showMenuScene(name: SceneName, levelId?: string): Promise<void> {
  battleDestroy?.();
  battleDestroy = null;
  heroScene?.destroy();
  heroScene = null;
  levelScene?.destroy();
  levelScene = null;
  loadoutScene?.destroy();
  loadoutScene = null;

  if (!menuApp) {
    menuApp = await createPixiApp();
    mountStage(appRoot, menuApp);
  }
  menuApp.stage.removeChildren();

  if (name === 'battle') {
    menuApp.ticker.stop();
    menuApp.canvas.style.display = 'none';
    await startBattle(levelId!);
    return;
  }

  menuApp.canvas.style.display = 'block';
  menuApp.ticker.start();

  let container;
  switch (name) {
    case 'mode':
      modeScene = new ModeSelectScene((mode) => enterMode(mode));
      if (menuApp.canvas) modeScene.attachWheel(menuApp.canvas);
      container = modeScene.container;
      break;
    case 'home':
      container = new HomeScene(
        () => {
          const mode = getGameMode();
          if (mode === 'maze' || mode === 'maze_debug') {
            void showMenuScene('loadout', 'maze');
          } else if (mode === 'parkour' || mode === 'parkour_debug') {
            void showMenuScene('loadout', 'parkour');
          } else {
            void showMenuScene('levels');
          }
        },
        () => void showMenuScene('heroes'),
        () => {
          save = resetSave();
          void showMenuScene('home');
        },
        () => void showMenuScene('mode'),
        () => void showMenuScene('garden'),
      ).container;
      break;
    case 'garden':
      container = new GardenScene(
        save,
        (next) => { save = next; },
        () => void showMenuScene('home'),
      ).container;
      break;
    case 'levels':
      levelScene = new LevelSelectScene(
        save,
        (id) => {
          pendingLevelId = id;
          void showMenuScene('loadout', id);
        },
        () => void showMenuScene('home'),
      );
      if (menuApp.canvas) levelScene.attachWheel(menuApp.canvas);
      container = levelScene.container;
      break;
    case 'heroes':
      heroScene = new HeroRosterScene(
        save,
        (next) => {
          save = next;
        },
        () => void showMenuScene('home'),
      );
      if (menuApp.canvas) heroScene.attachWheel(menuApp.canvas);
      container = heroScene.container;
      break;
    case 'loadout': {
      const lid = levelId ?? pendingLevelId;
      if (!lid) {
        void showMenuScene('levels');
        return;
      }
      // 迷宫模式用合成关卡
      const isMaze = lid === 'maze';
      const isParkour = lid === 'parkour';
      const level = isMaze
        ? { id: 'maze', name: '迷宫探索', order: 0, description: '', rewardSilver: 200, unlockHeroId: undefined, recommendedLevel: 1, startingBattleFunds: 0, maxSquadSize: 3, waveSetId: '', durationMs: 99999999, barrier: { sealHp: 0, barriersLeft: 0 } }
        : isParkour
        ? { id: 'parkour', name: '跑酷', order: 0, description: '', rewardSilver: 0, unlockHeroId: undefined, recommendedLevel: 1, startingBattleFunds: 0, maxSquadSize: 1, waveSetId: '', durationMs: 99999999, barrier: { sealHp: 0, barriersLeft: 0 } }
        : gameData.levels[lid]!;
      loadoutScene = new LoadoutScene(
        lid,
        save,
        level.maxSquadSize,
        (squad) => {
          if (isMaze) {
            void startMaze(squad);
          } else if (isParkour) {
            void startParkour(squad);
          } else {
            void startBattle(lid, squad);
          }
        },
        () => void showMenuScene(isMaze || isParkour ? 'home' : 'levels'),
      );
      if (menuApp.canvas) loadoutScene.attachWheel(menuApp.canvas);
      container = loadoutScene.container;
      break;
    }
    default:
      return;
  }

  menuApp.stage.addChild(container);
}

async function startBattle(levelId: string, squad?: string[]): Promise<void> {
  if (menuApp) {
    menuApp.ticker.stop();
    menuApp.destroy(true);
    menuApp = null;
  }

  const level = gameData.levels[levelId];
  if (!level) return;

  const alreadyDone = save.completedLevels.includes(levelId);
  const unlockHero = getUnlockHeroName(level);
  const heroOwned = level.unlockHeroId
    ? save.ownedHeroes.some((h) => h.heroId === level.unlockHeroId)
    : false;
  let victoryRewardText: string | null = null;
  if (!alreadyDone) {
    const parts: string[] = [];
    if (level.rewardSilver > 0) parts.push(`+${level.rewardSilver}铜钱`);
    if (unlockHero && !heroOwned) parts.push(`获${unlockHero}`);
    victoryRewardText = parts.length > 0 ? parts.join(' ') : null;
  }

  const squadIds =
    squad ??
    save.ownedHeroes.slice(0, level.maxSquadSize).map((h) => h.heroId);

  const state = createBattleState(gameData, levelId, squadIds, heroLevelsMap(save));
  const mode = getGameMode();
  const isReverse = mode === 'reverse' || mode === 'reverse_debug' || mode === 'mirror' || mode === 'mirror_debug';

  // 镜像模式：5条命(每5杀扣1)，无限战费，全部英雄全屏射程
  if (mode === 'mirror' || mode === 'mirror_debug') {
    state.barrier = { sealHp: 5, maxSealHp: 5, barriersLeft: 0 };
    state.battleFunds = 99999;
  }

  // 特殊模式覆盖
  if (mode === 'endless') {
    state.waves = generateEndlessWaves(1);
    state.durationMs = 99999999;
    state.battleFunds = 300;
  }
  if (mode === 'speed') {
    state.durationMs = 180000;
    state.battleFunds = 400;
  }

  const { destroy } = await createBattleApp(
    appRoot,
    gameData,
    state,
    () => {
      destroy();
      battleDestroy = null;
      void showMenuScene('levels');
    },
    () => {
      save = markLevelComplete(save, levelId);
      destroy();
      battleDestroy = null;
      void showMenuScene('levels');
    },
    victoryRewardText,
    isReverse,
  );
  battleDestroy = destroy;
}

async function startMaze(squad: string[]): Promise<void> {
  if (menuApp) {
    menuApp.ticker.stop();
    menuApp.destroy(true);
    menuApp = null;
  }

  const heroLevels = heroLevelsMap(save);
  const state = createMazeState(squad, heroLevels, gameData);
  console.log('[Maze] State created, heroes:', state.heroes.length, 'enemies:', state.enemies.length, 'phase:', state.phase);

  try {
    const { destroy } = await createMazeApp(
      appRoot,
      state,
      () => { destroy(); void showMenuScene('home'); },
      () => { destroy(); void showMenuScene('home'); },
    );
    battleDestroy = destroy;
    console.log('[Maze] Maze app created successfully');
  } catch (e) {
    console.error('[Maze] Failed:', e);
    void showMenuScene('home');
  }
}

async function startParkour(squad: string[]): Promise<void> {
  if (menuApp) {
    menuApp.ticker.stop();
    menuApp.destroy(true);
    menuApp = null;
  }

  const heroId = squad[0]!;

  try {
    const { destroy } = await createParkourApp(
      appRoot,
      heroId,
      () => { destroy(); void showMenuScene('home'); },
      () => { destroy(); void showMenuScene('home'); },
    );
    battleDestroy = destroy;
    console.log('[Parkour] Parkour app created successfully');
  } catch (e) {
    console.error('[Parkour] Failed:', e);
    void showMenuScene('home');
  }
}

void showMenuScene('mode');

(window as unknown as { resetMingJiangLu?: () => void }).resetMingJiangLu = () => {
  save = resetSave();
  void showMenuScene('home');
};

export { save, loadSave };
