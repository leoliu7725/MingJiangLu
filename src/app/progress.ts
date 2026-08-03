import type { HeroDef, OwnedHero, PlayerSave } from '../core/types.ts';
import { MAX_HERO_LEVEL } from '../core/constants.ts';
import { getHero, getLevelsInOrder, gameData } from '../data/loadData.ts';

export type GameMode = 'standard' | 'debug' | 'fusion' | 'fusion_debug' | 'endless' | 'endless_debug' | 'speed' | 'speed_debug' | 'mirror' | 'mirror_debug' | 'reverse' | 'reverse_debug' | 'maze' | 'maze_debug' | 'parkour' | 'parkour_debug';

const MODE_KEY = 'mingjianglu_game_mode';
const STANDARD_SAVE_KEY = 'mingjianglu_save_standard_v3';
const DEBUG_SAVE_KEY = 'mingjianglu_save_debug_v3';
const LEGACY_SAVE_KEY = 'mingjianglu_save_v2';

const DEBUG_SILVER = 999_999;

/** 开局仅拥有产费后勤 + 廉价步兵 */
export const INITIAL_HERO_IDS = ['tun_tian', 'qin_soldier', 'meng_tian'] as const;

let currentMode: GameMode = 'standard';

function allHeroesOwned(): OwnedHero[] {
  return Object.keys(gameData.heroes).map((heroId) => ({ heroId, level: 1 }));
}

function allLevelIds(): string[] {
  return getLevelsInOrder().map((l) => l.id);
}

const DEFAULT_STANDARD_SAVE: PlayerSave = {
  silver: 80,
  ownedHeroes: INITIAL_HERO_IDS.map((id) => ({ heroId: id, level: 1 })),
  completedLevels: [],
  unlockedLevels: ['level_1'],
};

const DEFAULT_DEBUG_SAVE: PlayerSave = {
  silver: DEBUG_SILVER,
  ownedHeroes: allHeroesOwned(),
  completedLevels: [],
  unlockedLevels: allLevelIds(),
};

function saveKey(): string {
  return isDebugMode() ? DEBUG_SAVE_KEY : STANDARD_SAVE_KEY;
}

function defaultSave(): PlayerSave {
  const base = isDebugMode() ? DEFAULT_DEBUG_SAVE : DEFAULT_STANDARD_SAVE;
  return { ...base, ownedHeroes: [...base.ownedHeroes] };
}

function reconcileOwnedHeroes(owned: OwnedHero[], completedLevels: string[]): OwnedHero[] {
  const unlocked = new Set<string>(INITIAL_HERO_IDS);
  for (const lvl of getLevelsInOrder()) {
    if (completedLevels.includes(lvl.id) && lvl.unlockHeroId) {
      unlocked.add(lvl.unlockHeroId);
    }
  }

  const kept = owned.filter((h) => unlocked.has(h.heroId));
  const result = [...kept];
  for (const id of INITIAL_HERO_IDS) {
    if (!result.some((h) => h.heroId === id)) {
      result.unshift({ heroId: id, level: 1 });
    }
  }
  return result;
}

function migrateLegacySave(): void {
  try {
    const legacy = localStorage.getItem(LEGACY_SAVE_KEY);
    if (!legacy || localStorage.getItem(STANDARD_SAVE_KEY)) return;
    localStorage.setItem(STANDARD_SAVE_KEY, legacy);
  } catch {
    /* ignore */
  }
}

export function loadGameMode(): GameMode {
  try {
    const raw = localStorage.getItem(MODE_KEY);
    const validModes: GameMode[] = ['standard','debug','fusion','fusion_debug','endless','endless_debug','speed','speed_debug','mirror','mirror_debug','reverse','reverse_debug','maze','maze_debug','parkour','parkour_debug'];
    currentMode = validModes.includes(raw as GameMode) ? raw as GameMode : 'standard';
  } catch {
    currentMode = 'standard';
  }
  return currentMode;
}

export function getGameMode(): GameMode {
  return currentMode;
}

export function setGameMode(mode: GameMode): PlayerSave {
  currentMode = mode;
  localStorage.setItem(MODE_KEY, mode);
  return loadSave();
}

export function isDebugMode(): boolean {
  return currentMode.endsWith('_debug') || currentMode === 'debug';
}

export function isFusionMode(): boolean {
  return currentMode === 'fusion' || currentMode === 'fusion_debug';
}

export function loadSave(): PlayerSave {
  migrateLegacySave();
  try {
    const raw = localStorage.getItem(saveKey());
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as PlayerSave;

    if (isDebugMode()) {
      const ownedMap = new Map((parsed.ownedHeroes ?? []).map((h) => [h.heroId, h]));
      for (const heroId of Object.keys(gameData.heroes)) {
        if (!ownedMap.has(heroId)) ownedMap.set(heroId, { heroId, level: 1 });
      }
      return {
        silver: DEBUG_SILVER,
        ownedHeroes: [...ownedMap.values()],
        completedLevels: parsed.completedLevels ?? [],
        unlockedLevels: allLevelIds(),
      };
    }

    const completedLevels = parsed.completedLevels ?? [];
    return {
      silver: parsed.silver ?? DEFAULT_STANDARD_SAVE.silver,
      ownedHeroes: reconcileOwnedHeroes(parsed.ownedHeroes ?? [], completedLevels),
      completedLevels,
      unlockedLevels: parsed.unlockedLevels?.length
        ? parsed.unlockedLevels
        : [...DEFAULT_STANDARD_SAVE.unlockedLevels],
    };
  } catch {
    return defaultSave();
  }
}

export function saveGame(save: PlayerSave): void {
  const toWrite =
    isDebugMode()
      ? { ...save, silver: DEBUG_SILVER, unlockedLevels: allLevelIds() }
      : save;
  localStorage.setItem(saveKey(), JSON.stringify(toWrite));
}

export function getOwnedHero(save: PlayerSave, heroId: string): OwnedHero | undefined {
  return save.ownedHeroes.find((h) => h.heroId === heroId);
}

export function isLevelUnlocked(save: PlayerSave, levelId: string): boolean {
  if (isDebugMode()) return true;
  return save.unlockedLevels.includes(levelId);
}

export function upgradeCost(def: HeroDef, currentLevel: number): number {
  if (currentLevel >= MAX_HERO_LEVEL) return 0;
  return def.upgradeCostPerLevel * currentLevel;
}

/** 局内战费放置费用，与英雄等级无关（升级只花铜钱） */
export function deployCost(def: HeroDef): number {
  return def.baseDeployCost;
}

export function tryUpgradeHero(save: PlayerSave, heroId: string): PlayerSave | null {
  const def = getHero(heroId);
  const owned = getOwnedHero(save, heroId);
  if (!def || !owned || owned.level >= MAX_HERO_LEVEL) return null;

  if (!isDebugMode()) {
    const cost = upgradeCost(def, owned.level);
    if (save.silver < cost) return null;
  }

  const next: PlayerSave = {
    ...save,
    silver: isDebugMode() ? DEBUG_SILVER : save.silver - upgradeCost(def, owned.level),
    ownedHeroes: save.ownedHeroes.map((h) =>
      h.heroId === heroId ? { ...h, level: h.level + 1 } : h,
    ),
  };
  saveGame(next);
  return next;
}

export function resetSave(): PlayerSave {
  const fresh = defaultSave();
  saveGame(fresh);
  return fresh;
}

export function markLevelComplete(save: PlayerSave, levelId: string): PlayerSave {
  if (isDebugMode()) {
    const alreadyDone = save.completedLevels.includes(levelId);
    const next: PlayerSave = {
      ...save,
      silver: DEBUG_SILVER,
      completedLevels: alreadyDone ? [...save.completedLevels] : [...save.completedLevels, levelId],
      unlockedLevels: allLevelIds(),
      ownedHeroes: allHeroesOwned().map((h) => {
        const existing = save.ownedHeroes.find((o) => o.heroId === h.heroId);
        return existing ?? h;
      }),
    };
    saveGame(next);
    return next;
  }

  const level = gameData.levels[levelId];
  const alreadyDone = save.completedLevels.includes(levelId);
  const next: PlayerSave = {
    ...save,
    completedLevels: alreadyDone ? [...save.completedLevels] : [...save.completedLevels, levelId],
    silver: save.silver + (alreadyDone ? 0 : (level?.rewardSilver ?? 0)),
    unlockedLevels: [...save.unlockedLevels],
    ownedHeroes: [...save.ownedHeroes],
  };

  if (!alreadyDone && level?.unlockHeroId) {
    const heroId = level.unlockHeroId;
    if (!next.ownedHeroes.some((h) => h.heroId === heroId)) {
      next.ownedHeroes.push({ heroId, level: 1 });
    }
  }

  const ordered = getLevelsInOrder();
  const idx = ordered.findIndex((l) => l.id === levelId);
  const nextLevel = ordered[idx + 1];
  if (nextLevel && !next.unlockedLevels.includes(nextLevel.id)) {
    next.unlockedLevels.push(nextLevel.id);
  }

  saveGame(next);
  return next;
}
