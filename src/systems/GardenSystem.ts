/**
 * 后花园系统：挂机产铜钱+经验
 */
import type { PlayerSave } from '../core/types.ts';
import { gameData } from '../data/loadData.ts';
import { deployCost } from '../app/progress.ts';

export interface GardenSlot {
  heroId: string;
  placedAt: number; // Date.now()
}

export interface GardenState {
  slots: (GardenSlot | null)[]; // max 6 slots
  maxSlots: number;
  lastCollectAt: number;
  wateredUntil: number; // 0 = not watered
  fertilizerUntil: number;
}

const STORAGE_KEY = 'mingjianglu_garden';

export function loadGarden(): GardenState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as GardenState;
  } catch {}
  return { slots: [null, null, null, null, null, null], maxSlots: 3, lastCollectAt: Date.now(), wateredUntil: 0, fertilizerUntil: 0 };
}

export function saveGarden(state: GardenState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/** 计算离线收益并应用 */
export function collectOfflineEarnings(garden: GardenState, save: PlayerSave): { xpGained: Record<string, number>; copperGained: number; leveledUp: string[] } {
  const now = Date.now();
  let elapsedMs = now - garden.lastCollectAt;
  // 上限8小时
  elapsedMs = Math.min(elapsedMs, 8 * 3600 * 1000);
  const elapsedMin = elapsedMs / 60000;

  const xpGained: Record<string, number> = {};
  let copperGained = 0;
  const leveledUp: string[] = [];

  for (let i = 0; i < garden.maxSlots; i++) {
    const slot = garden.slots[i];
    if (!slot) continue;
    const hero = gameData.heroes[slot.heroId];
    if (!hero) continue;

    // 计算收益倍率
    let mult = 1;
    if (now < garden.wateredUntil) mult *= 2;
    if (now < garden.fertilizerUntil) mult *= 4;

    // XP
    const xpPerMin = deployCost(hero) / 10;
    const xp = Math.floor(xpPerMin * elapsedMin * mult);
    xpGained[slot.heroId] = (xpGained[slot.heroId] ?? 0) + xp;

    // 铜钱
    const owned = save.ownedHeroes.find((h) => h.heroId === slot.heroId);
    const level = owned?.level ?? 1;
    const copperPerMin = level * 2;
    copperGained += Math.floor(copperPerMin * elapsedMin * mult);

    // 自动升级
    const xpNeeded = 100 * level;
    if (xp >= xpNeeded && owned) {
      owned.level = Math.min(10, owned.level + 1);
      leveledUp.push(hero.name);
    }
  }

  garden.lastCollectAt = now;
  save.silver += copperGained;
  saveGarden(garden);
  return { xpGained, copperGained, leveledUp };
}

/** 浇水：1小时双倍 */
export function waterGarden(garden: GardenState): void {
  garden.wateredUntil = Date.now() + 3600 * 1000;
  saveGarden(garden);
}

/** 施肥：30分钟4倍，花费铜钱 */
export function fertilizeGarden(garden: GardenState, save: PlayerSave, cost: number): boolean {
  if (save.silver < cost) return false;
  save.silver -= cost;
  garden.fertilizerUntil = Date.now() + 1800 * 1000;
  saveGarden(garden);
  return true;
}
