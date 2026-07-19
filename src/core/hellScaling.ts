/** 地狱难度：按关卡序号缩放敌军出场属性 */
export interface HellScale {
  hp: number;
  damage: number;
  defense: number;
  speed: number;
  barrier: number;
}

export function levelOrderFromId(levelId: string): number {
  const m = /^level_(\d+)$/.exec(levelId);
  return m ? Number(m[1]) : 1;
}

export function getHellScale(levelOrder: number): HellScale {
  if (levelOrder <= 5) {
    return { hp: 2.4, damage: 1.9, defense: 1.35, speed: 1.12, barrier: 1.35 };
  }
  if (levelOrder <= 10) {
    return { hp: 3.1, damage: 2.35, defense: 1.52, speed: 1.18, barrier: 1.55 };
  }
  if (levelOrder <= 14) {
    return { hp: 4.2, damage: 2.85, defense: 1.68, speed: 1.24, barrier: 1.75 };
  }
  if (levelOrder <= 18) {
    return { hp: 5.2, damage: 3.35, defense: 1.82, speed: 1.28, barrier: 2.0 };
  }
  if (levelOrder <= 22) {
    return { hp: 6.4, damage: 3.85, defense: 1.95, speed: 1.32, barrier: 2.2 };
  }
  return { hp: 7.5, damage: 4.25, defense: 2.1, speed: 1.36, barrier: 2.4 };
}

export const HELL_STARTING_FUNDS_MULT = 0.62;
