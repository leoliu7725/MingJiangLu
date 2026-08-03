import type {
  GameData, MazeState, MazeCell, MazeHeroUnit, MazeEnemyUnit,
  MazeItem, WeaponDef,
} from '../core/types.ts';
import {
  MAZE_COLS, MAZE_ROWS, MAZE_CELL, MAZE_HERO_MAX_LIVES,
  MAZE_HERO_SPEED, MAZE_ENEMY_SPEED, MAZE_AIRDROP_INTERVAL_MS,
  MAZE_RESPAWN_INVINCIBLE_MS, MAZE_ATTACK_RANGE,
  SUPPLY_DROP_TABLE, AIRDROP_DROP_TABLE,
} from '../core/constants.ts';
import { isDebugMode } from '../app/progress.ts';

// ========== 迷宫生成 (Recursive Backtracker) ==========

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

export function generateMaze(cols: number, rows: number): MazeCell[][] {
  // 初始全部是墙
  const maze: MazeCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: MazeCell[] = [];
    for (let c = 0; c < cols; c++) {
      row.push({ type: 'wall', col: c, row: r, revealed: false, visited: false });
    }
    maze.push(row);
  }

  // 多个起点挖迷宫
  const directions = [
    { dc: 0, dr: -2 }, { dc: 2, dr: 0 },
    { dc: 0, dr: 2 }, { dc: -2, dr: 0 },
  ];

  const startPoints = [{ c: 1, r: 1 }, { c: cols - 2, r: 1 }, { c: 1, r: rows - 2 }, { c: cols - 2, r: rows - 2 }];
  for (const sp of startPoints) {
    maze[sp.r]![sp.c]!.type = 'path';
    const localStack = [{ c: sp.c, r: sp.r }];
    while (localStack.length > 0) {
      const current = localStack[localStack.length - 1]!;
      const neighbors = shuffle(
        directions
          .map((d) => ({ c: current.c + d.dc, r: current.r + d.dr }))
          .filter((n) => n.c > 0 && n.c < cols - 1 && n.r > 0 && n.r < rows - 1 && maze[n.r]![n.c]!.type === 'wall'),
      );

      if (neighbors.length === 0) {
        localStack.pop();
      } else {
        const next = neighbors[0]!;
        // 打通当前格和下一格之间的墙
        const midC = current.c + (next.c - current.c) / 2;
        const midR = current.r + (next.r - current.r) / 2;
        maze[next.r]![next.c]!.type = 'path';
        maze[midR]![midC]!.type = 'path';
        localStack.push(next);
      }
    }
  }

  // 在迷宫中间区域创建几个"房间"（开阔区域）
  const rooms = [
    { c: Math.floor(cols / 4), r: Math.floor(rows / 3), w: 3, h: 2 },
    { c: Math.floor(cols * 3 / 4) - 2, r: Math.floor(rows / 3), w: 3, h: 2 },
    { c: Math.floor(cols / 2) - 1, r: Math.floor(rows / 2) - 1, w: 3, h: 3 },
    { c: Math.floor(cols / 4), r: Math.floor(rows * 2 / 3), w: 3, h: 2 },
    { c: Math.floor(cols * 3 / 4) - 2, r: Math.floor(rows * 2 / 3), w: 3, h: 2 },
    // 新增
    { c: Math.floor(cols / 2) - 1, r: 1, w: 3, h: 2 },
    { c: Math.floor(cols / 2) - 1, r: rows - 3, w: 3, h: 2 },
    { c: 1, r: Math.floor(rows / 2) - 1, w: 2, h: 3 },
    { c: cols - 3, r: Math.floor(rows / 2) - 1, w: 2, h: 3 },
  ];

  for (const room of rooms) {
    for (let dr = 0; dr < room.h; dr++) {
      for (let dc = 0; dc < room.w; dc++) {
        const cr = room.r + dr;
        const cc = room.c + dc;
        if (cr > 0 && cr < rows - 1 && cc > 0 && cc < cols - 1) {
          maze[cr]![cc]!.type = 'path';
        }
      }
    }
  }

  // 额外打通一些墙，制造回路（避免迷宫太死）
  for (let i = 0; i < Math.floor(cols * rows * 0.18); i++) {
    const r = 1 + Math.floor(Math.random() * (rows - 2));
    const c = 1 + Math.floor(Math.random() * (cols - 2));
    if (maze[r]![c]!.type === 'wall') {
      // 检查是否至少有两个相邻是通道
      const adjPaths = directions
        .map((d) => ({ c: c + d.dc / 2, r: r + d.dr / 2 }))
        .filter((n) => {
          const nc = Math.round(n.c);
          const nr = Math.round(n.r);
          return nc >= 0 && nc < cols && nr >= 0 && nr < rows && maze[nr]![nc]!.type === 'path';
        }).length;
      if (adjPaths >= 2) {
        maze[r]![c]!.type = 'path';
      }
    }
  }

  // 再随机打通更多墙创建分支（复杂度提升）
  for (let i = 0; i < Math.floor(cols * rows * 0.06); i++) {
    const r = 1 + Math.floor(Math.random() * (rows - 2));
    const c = 1 + Math.floor(Math.random() * (cols - 2));
    if (maze[r]![c]!.type === 'wall') {
      maze[r]![c]!.type = 'path';
    }
  }

  // 第三轮随机破墙（进一步提升复杂度）
  for (let i = 0; i < Math.floor(cols * rows * 0.05); i++) {
    const r = 1 + Math.floor(Math.random() * (rows - 2));
    const c = 1 + Math.floor(Math.random() * (cols - 2));
    if (maze[r]![c]!.type === 'wall') {
      maze[r]![c]!.type = 'path';
    }
  }

  return maze;
}

function isWalkable(maze: MazeCell[][], col: number, row: number): boolean {
  if (col < 0 || col >= (maze[0]?.length ?? MAZE_COLS) || row < 0 || row >= maze.length) return false;
  return maze[row]![col]!.type === 'path';
}

// ========== A* 寻路 ==========

interface AStarNode {
  col: number;
  row: number;
  g: number;
  h: number;
  f: number;
  parent: AStarNode | null;
}

function heuristic(c1: number, r1: number, c2: number, r2: number): number {
  return Math.abs(c1 - c2) + Math.abs(r1 - r2);
}

export function findPath(
  maze: MazeCell[][],
  fromCol: number,
  fromRow: number,
  toCol: number,
  toRow: number,
): { col: number; row: number }[] {
  const startCol = Math.round(fromCol);
  const startRow = Math.round(fromRow);
  const endCol = Math.round(toCol);
  const endRow = Math.round(toRow);

  if (!isWalkable(maze, endCol, endRow)) {
    // 找最近的可通行格
    let best: { col: number; row: number } | null = null;
    let bestDist = Infinity;
    for (let dr = -3; dr <= 3; dr++) {
      for (let dc = -3; dc <= 3; dc++) {
        const nc = endCol + dc;
        const nr = endRow + dr;
        if (isWalkable(maze, nc, nr)) {
          const d = heuristic(startCol, startRow, nc, nr);
          if (d < bestDist) { bestDist = d; best = { col: nc, row: nr }; }
        }
      }
    }
    if (!best) return [];
    return findPath(maze, fromCol, fromRow, best.col, best.row);
  }

  const openSet: AStarNode[] = [];
  const closedSet = new Set<string>();
  const key = (c: number, r: number) => `${c},${r}`;

  const startNode: AStarNode = {
    col: startCol, row: startRow, g: 0,
    h: heuristic(startCol, startRow, endCol, endRow),
    f: 0, parent: null,
  };
  startNode.f = startNode.g + startNode.h;
  openSet.push(startNode);

  while (openSet.length > 0) {
    // 找f最小的
    let bestIdx = 0;
    for (let i = 1; i < openSet.length; i++) {
      if (openSet[i]!.f < openSet[bestIdx]!.f) bestIdx = i;
    }
    const current = openSet.splice(bestIdx, 1)[0]!;

    if (current.col === endCol && current.row === endRow) {
      // 重构路径
      const path: { col: number; row: number }[] = [];
      let node: AStarNode | null = current;
      while (node) {
        path.unshift({ col: node.col, row: node.row });
        node = node.parent;
      }
      return path;
    }

    closedSet.add(key(current.col, current.row));

    const neighbors = [
      { dc: 0, dr: -1 }, { dc: 1, dr: 0 },
      { dc: 0, dr: 1 }, { dc: -1, dr: 0 },
    ];

    for (const dir of neighbors) {
      const nc = current.col + dir.dc;
      const nr = current.row + dir.dr;
      if (!isWalkable(maze, nc, nr) || closedSet.has(key(nc, nr))) continue;

      const g = current.g + 1;
      const existing = openSet.find((n) => n.col === nc && n.row === nr);
      if (existing) {
        if (g < existing.g) {
          existing.g = g;
          existing.f = g + existing.h;
          existing.parent = current;
        }
      } else {
        const h = heuristic(nc, nr, endCol, endRow);
        openSet.push({ col: nc, row: nr, g, h, f: g + h, parent: current });
      }
    }
  }

  return [];
}

// ========== 武器效果计算 ==========

export function getWeapon(defId: string | null, gameData: GameData): WeaponDef | null {
  if (!defId) return null;
  return gameData.weapons[defId] ?? null;
}

export function getMazeHeroStats(hero: MazeHeroUnit, gameData: GameData): {
  attackDamage: number;
  attackRange: number;
  attackIntervalMs: number;
  maxHp: number;
  speed: number;
  critChance: number;
  critMult: number;
  aoeRange: number;
  lifesteal: number;
  reflectRatio: number;
  splitShot: number;
  splitShotRatio: number;
  chainLightningCount: number;
  chainLightningDamage: number;
  poisonDps: number;
  burnDps: number;
  executeMult: number;
  bounceCount: number;
  bounceDmgRatio: number;
  wallBreak: boolean;
} {
  const heroDef = gameData.heroes[hero.defId];
  let atk = heroDef?.combat.attackDamage ?? 30;
  let range = MAZE_ATTACK_RANGE;
  let interval = heroDef?.combat.attackIntervalMs ?? 1000;
  let hp = hero.maxHp;
  let speed = MAZE_HERO_SPEED;
  let critChance = 0;
  let critMult = 2.0;
  let aoeRange = 0;
  let lifesteal = 0;
  let reflectRatio = 0;
  let splitShot = 0;
  let splitShotRatio = 0.7;
  let chainLightningCount = 0;
  let chainLightningDamage = 200;
  let poisonDps = 0;
  let burnDps = 0;
  let executeMult = 1;
  let bounceCount = 0;
  let bounceDmgRatio = 0.7;
  let wallBreak = false;

  const weapon = getWeapon(hero.weaponId, gameData);
  const armor = getWeapon(hero.armorId, gameData);

  // 收集所有武器和防具
  const allEquipDefs: (WeaponDef | null)[] = [];
  for (const wid of hero.allWeapons) {
    allEquipDefs.push(getWeapon(wid, gameData));
  }
  for (const aid of hero.allArmors) {
    allEquipDefs.push(getWeapon(aid, gameData));
  }
  // 也包含 weaponId/armorId（向后兼容）
  if (weapon && !hero.allWeapons.includes(hero.weaponId!)) allEquipDefs.push(weapon);
  if (armor && !hero.allArmors.includes(hero.armorId!)) allEquipDefs.push(armor);

  for (const item of allEquipDefs) {
    if (!item) continue;
    if (item.attackBonus) atk += item.attackBonus;
    if (item.attackSpeedMult) interval = Math.round(interval / item.attackSpeedMult);
    if (item.rangeBonus) range += item.rangeBonus;
    if (item.hpBonus) hp += item.hpBonus;
    if (item.speedMult) speed *= item.speedMult;
    if (item.critChance) critChance += item.critChance;
    if (item.critMult) critMult = item.critMult;
    if (item.aoeRange) aoeRange = item.aoeRange;
    if (item.lifesteal) lifesteal += item.lifesteal;
    if (item.reflectRatio) reflectRatio += item.reflectRatio;

    // 特殊效果
    if (item.specialEffect === 'split_shot') {
      splitShot = 3;
      if (item.specialValue) splitShotRatio = item.specialValue;
    }
    if (item.specialEffect === 'chain_lightning') {
      chainLightningCount = 4;
      if (item.specialValue && item.specialValue > 10) chainLightningDamage = item.specialValue;
    }
    if (item.specialEffect === 'poison' && item.specialValue) {
      poisonDps = item.specialValue;
    }
    if (item.specialEffect === 'burn' && item.specialValue) {
      burnDps = item.specialValue;
    }
    if (item.specialEffect === 'execute' && item.specialValue && item.specialValue > 1) {
      executeMult = item.specialValue;
    }
    if (item.specialEffect === 'bounce') {
      bounceCount = 1;
    }
    if (item.specialEffect === 'wall_break') {
      wallBreak = true;
    }
  }

  return { attackDamage: Math.max(1, atk), attackRange: range, attackIntervalMs: Math.max(100, interval), maxHp: hp, speed, critChance, critMult, aoeRange, lifesteal, reflectRatio, splitShot, splitShotRatio, chainLightningCount, chainLightningDamage, poisonDps, burnDps, executeMult, bounceCount, bounceDmgRatio, wallBreak };
}

// ========== 创建迷宫状态 ==========

export function createMazeState(
  heroIds: string[],
  heroLevels: Record<string, number>,
  gameData: GameData,
): MazeState {
  const maze = generateMaze(MAZE_COLS, MAZE_ROWS);

  // 找可通行的位置
  const pathCells: { col: number; row: number }[] = [];
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      if (maze[r]![c]!.type === 'path') {
        pathCells.push({ col: c, row: r });
      }
    }
  }

  const randomPathCell = (): { col: number; row: number } => {
    return pathCells[Math.floor(Math.random() * pathCells.length)]!;
  };

  const state: MazeState = {
    phase: 'playing',
    maze,
    cols: MAZE_COLS,
    rows: MAZE_ROWS,
    heroes: [],
    enemies: [],
    items: [],
    elapsedMs: 0,
    eventTimer: MAZE_AIRDROP_INTERVAL_MS,
    activeEvents: [],
    playerSpawns: [],
    enemySpawns: [],
    forgePos: null,
    floatingTexts: [],
    nextUid: 1,
    pickingHeroes: false,
    availableHeroIds: heroIds,
    selectedMazeHeroes: [],
    extractionOpen: false,
    extractionPos: { col: MAZE_COLS - 2, row: Math.floor(MAZE_ROWS / 2) },
    supplyPoints: [],
    heroesExtracted: 0,
    enemiesExtracted: 0,
    lootWeapons: [],
    lootArmors: [],
    activeCooldowns: {},
    aimingMode: false,
    aimTarget: null,
    enemyAim: [],
    dimension: 'main',
    returnPos: null,
    realmCells: null,
    realmItems: null,
    realmEnemies: null,
    gambleCells: null,
    gambleExtractionPoints: null,
    portals: [],
    realmLootedWeapons: [],
    activeHeroUid: null,
    realmLockedAirdrop: null,
    bindingMode: false,
    bindingWeaponId: null,
    rollingRocks: [],
    minions: [],
    pendingEnemies: [],
    enemySpawnTimer: 60000,
  };

  const uid = () => state.nextUid++;

  // 放置玩家重生点（左上和右下）
  const p1 = { col: 1, row: 1 };
  const p2 = { col: MAZE_COLS - 2, row: MAZE_ROWS - 2 };
  // 确保是通道
  maze[p1.row]![p1.col]!.type = 'path';
  maze[p2.row]![p2.col]!.type = 'path';
  // 清理周围
  for (const p of [p1, p2]) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const cr = p.row + dr;
        const cc = p.col + dc;
        if (cr >= 0 && cr < MAZE_ROWS && cc >= 0 && cc < MAZE_COLS) {
          maze[cr]![cc]!.type = 'path';
        }
      }
    }
  }
  state.playerSpawns = [p1, p2];

  // 放置敌方重生点（右上和左下）
  const e1 = { col: MAZE_COLS - 2, row: 1 };
  const e2 = { col: 1, row: MAZE_ROWS - 2 };
  maze[e1.row]![e1.col]!.type = 'path';
  maze[e2.row]![e2.col]!.type = 'path';
  for (const p of [e1, e2]) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const cr = p.row + dr;
        const cc = p.col + dc;
        if (cr >= 0 && cr < MAZE_ROWS && cc >= 0 && cc < MAZE_COLS) {
          maze[cr]![cc]!.type = 'path';
        }
      }
    }
  }
  state.enemySpawns = [e1, e2];

  // 确保撤离点周围是通路
  const ep = state.extractionPos!;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const cr = ep.row + dr;
      const cc = ep.col + dc;
      if (cr >= 0 && cr < MAZE_ROWS && cc >= 0 && cc < MAZE_COLS) {
        maze[cr]![cc]!.type = 'path';
      }
    }
  }

  // 放置补给站（远离重生点和撤离点至少 8 格）
  const allSpawns = [...state.playerSpawns, ...state.enemySpawns, ep];
  const supplyCount = 4;
  const supplyCandidates = pathCells.filter((pc) => {
    return allSpawns.every((s) => distance(pc.col, pc.row, s.col, s.row) >= 8);
  });
  for (let i = 0; i < supplyCount; i++) {
    if (supplyCandidates.length === 0) break;
    const idx = Math.floor(Math.random() * supplyCandidates.length);
    const chosen = supplyCandidates.splice(idx, 1)[0]!;
    state.supplyPoints.push({ col: chosen.col, row: chosen.row, used: false });
  }

  // 放置锻造台（地图中央附近）
  const forgePos = pathCells.find((c) => heuristic(c.col, c.row, Math.floor(MAZE_COLS / 2), Math.floor(MAZE_ROWS / 2)) < 3) ?? randomPathCell();
  state.forgePos = { col: forgePos.col, row: forgePos.row };

  // 放置物资箱（分散在迷宫各处）
  const crateCount = 12;
  const usedPositions = new Set<string>();
  usedPositions.add(`${state.playerSpawns[0]!.col},${state.playerSpawns[0]!.row}`);
  usedPositions.add(`${state.playerSpawns[1]!.col},${state.playerSpawns[1]!.row}`);
  usedPositions.add(`${state.enemySpawns[0]!.col},${state.enemySpawns[0]!.row}`);
  usedPositions.add(`${state.enemySpawns[1]!.col},${state.enemySpawns[1]!.row}`);

  for (let i = 0; i < crateCount; i++) {
    let pos = randomPathCell();
    for (let tries = 0; tries < 20; tries++) {
      if (!usedPositions.has(`${pos.col},${pos.row}`)) break;
      pos = randomPathCell();
    }
    usedPositions.add(`${pos.col},${pos.row}`);
    state.items.push({
      uid: `crate_${uid()}`,
      col: pos.col,
      row: pos.row,
      type: 'supply_crate',
      pickedUp: false,
    });
  }

  // 放置血包
  for (let i = 0; i < 6; i++) {
    let pos = randomPathCell();
    for (let tries = 0; tries < 20; tries++) {
      if (!usedPositions.has(`${pos.col},${pos.row}`)) break;
      pos = randomPathCell();
    }
    usedPositions.add(`${pos.col},${pos.row}`);
    state.items.push({
      uid: `hp_${uid()}`,
      col: pos.col,
      row: pos.row,
      type: 'health_pack',
      pickedUp: false,
    });
  }

  // 英雄圣物
  const relicPositions: { col: number; row: number }[] = [];
  for (let tries = 0; tries < 30 && relicPositions.length < 3; tries++) {
    const rc = 2 + Math.floor(Math.random() * (MAZE_COLS - 4));
    const rr = 2 + Math.floor(Math.random() * (MAZE_ROWS - 4));
    if (state.maze[rr]![rc]!.type !== 'path') continue;
    if (relicPositions.some(p => Math.abs(p.col - rc) + Math.abs(p.row - rr) < 5)) continue;
    relicPositions.push({ col: rc, row: rr });
  }
  const relics = ['relic_shield', 'relic_speed', 'relic_death'];
  for (let i = 0; i < 3; i++) {
    if (!relicPositions[i]) break;
    state.items.push({
      uid: `relic_${uid()}`,
      col: relicPositions[i]!.col, row: relicPositions[i]!.row,
      type: 'weapon_crate', weaponId: relics[i], pickedUp: false,
    } as any);
  }

  // 创建英雄
  for (let i = 0; i < Math.min(heroIds.length, 3); i++) {
    const heroId = heroIds[i]!;
    const heroDef = gameData.heroes[heroId];
    if (!heroDef) continue;
    const spawn = i < 2 ? state.playerSpawns[i]! : state.playerSpawns[0]!;
    const level = heroLevels[heroId] ?? 1;
    const hpMult = 1 + (level - 1) * 0.15;
    const baseHp = heroDef.maxHp * hpMult;
    const baseAtk = heroDef.combat.attackDamage * hpMult;

    state.heroes.push({
      uid: `hero_${uid()}`,
      defId: heroId,
      col: spawn.col,
      row: spawn.row,
      hp: baseHp,
      maxHp: baseHp,
      attackDamage: baseAtk,
      attackRange: MAZE_ATTACK_RANGE,
      attackIntervalMs: heroDef.combat.attackIntervalMs,
      attackLeftMs: 0,
      speed: MAZE_HERO_SPEED,
      lives: MAZE_HERO_MAX_LIVES,
      maxLives: MAZE_HERO_MAX_LIVES,
      weaponId: null,
      armorId: null,
      allWeapons: [],
      allArmors: [],
      movePath: [],
      moveTimer: 0,
      invincibleUntilMs: 0,
      invisibleUntilMs: 0,
      activeWeaponSlots: {},
      customKeyBinds: {},
      statuses: [],
      skillCooldowns: {},
    });

    // 鲁班开局自带小机器人
    if (heroId === 'luban') {
      state.minions.push({
        uid: `minion_${uid()}`, row: spawn.row, x: spawn.col * MAZE_CELL,
        hp: 50, maxHp: 50, damage: 15, attackIntervalMs: 1200, attackLeftMs: 0, speed: 1.5,
      } as any);
    }
  }

  // 开局自带蓝武器
  const blueWeapons = Object.values(gameData.weapons).filter(w => w.quality === 'blue' && w.type !== 'armor' && !w.enemyOnly);
  if (blueWeapons.length > 0) {
    for (const hero of state.heroes) {
      const rw = blueWeapons[Math.floor(Math.random() * blueWeapons.length)]!;
      hero.allWeapons.push(rw.id);
      if (!hero.weaponId) hero.weaponId = rw.id;
    }
  }

  // 重生点周围多刷2个物资箱
  for (let i = 0; i < 2; i++) {
    const spawn = state.playerSpawns[i % 2]!;
    const c = spawn.col + (Math.random() > 0.5 ? 2 : -2);
    const r = spawn.row + (Math.random() > 0.5 ? 2 : -2);
    if (c > 0 && c < MAZE_COLS - 1 && r > 0 && r < MAZE_ROWS - 1 && state.maze[r]![c]!.type === 'path') {
      state.items.push({
        uid: `start_crate_${uid()}`, col: c, row: r, type: 'supply_crate', pickedUp: false,
      });
    }
  }

  // 创建敌军
  const enemyTypes = Object.keys(gameData.heroes);

  const enemyCount = 15;
  // 品质分配：1传奇 + 2史诗 + 3暗金 + 9传世
  const buildPool = (quality: string) => Object.values(gameData.weapons).filter(w => w.enemyOnly && w.quality === quality);
  const legendaryPool = buildPool('legendary'); // 3把
  const epicPool = buildPool('epic'); // 4把
  const darkgoldPool = buildPool('darkgold'); // 6把
  const normalPool = Object.values(gameData.weapons).filter(w => w.enemyOnly && !['legendary','epic','darkgold'].includes(w.quality)); // 18把

  const assignment: string[] = [];
  // 1个传奇
  for (let i = 0; i < 1 && legendaryPool.length > 0; i++) assignment.push(legendaryPool[Math.floor(Math.random() * legendaryPool.length)]!.id);
  // 2个史诗
  for (let i = 0; i < 2 && epicPool.length > 0; i++) assignment.push(epicPool[Math.floor(Math.random() * epicPool.length)]!.id);
  // 3个暗金
  for (let i = 0; i < 3 && darkgoldPool.length > 0; i++) assignment.push(darkgoldPool[Math.floor(Math.random() * darkgoldPool.length)]!.id);
  // 剩余9个传世
  while (assignment.length < 15 && normalPool.length > 0) assignment.push(normalPool[Math.floor(Math.random() * normalPool.length)]!.id);
  // 兜底
  while (assignment.length < 15) assignment.push(normalPool[0]?.id ?? legendaryPool[0]?.id ?? 'overlord_armor');

  // 随机打乱
  assignment.sort(() => Math.random() - 0.5);

  for (let i = 0; i < enemyCount; i++) {
    const enemyId = enemyTypes[i % enemyTypes.length]!;
    const ed = gameData.heroes[enemyId]!;
    const spawn = state.enemySpawns[i % 2]!;
    const wid = assignment[i]!;
    state.pendingEnemies.push({
      uid: `enemy_${uid()}`, defId: enemyId,
      col: spawn.col + (Math.random() - 0.5) * 4, row: spawn.row + (Math.random() - 0.5) * 4,
      hp: ed.maxHp, maxHp: ed.maxHp, attackDamage: ed.combat.attackDamage,
      attackRange: 2, attackIntervalMs: ed.combat.attackIntervalMs, attackLeftMs: Math.random() * 600,
      speed: MAZE_ENEMY_SPEED * (0.8 + Math.random() * 0.4),
      behavior: 'hunt', movePath: [], moveTimer: 0, targetHeroUid: null, campTarget: null,
      weaponId: wid, armorId: null, statuses: [],
      allWeapons: [], allArmors: [], activeWeaponSlots: {}, customKeyBinds: {}, skillCooldowns: {},
    } as any);
    // 霸王之铠 / 龙王之心 HP 加成
    if (wid === 'overlord_armor') { state.pendingEnemies[i]!.maxHp *= 3; state.pendingEnemies[i]!.hp *= 3; }
    if (wid === 'dragon_king_heart') { state.pendingEnemies[i]!.maxHp *= 5; state.pendingEnemies[i]!.hp *= 5; }
  }

  // 传送门：找两个远离重生点和撤离点 8 格的通路位置
  const portalPositions: { col: number; row: number }[] = [];
  for (let tries = 0; tries < 50 && portalPositions.length < 4; tries++) {
    const pc = 2 + Math.floor(Math.random() * (MAZE_COLS - 4));
    const pr = 2 + Math.floor(Math.random() * (MAZE_ROWS - 4));
    if (state.maze[pr]![pc]!.type !== 'path') continue;
    // 远离重生点
    const tooClose = [...state.playerSpawns, ...state.enemySpawns, state.extractionPos!].some(s => Math.abs(s.col - pc) + Math.abs(s.row - pr) < 8);
    if (tooClose) continue;
    const key = `${pc},${pr}`;
    if (portalPositions.some(p => `${p.col},${p.row}` === key)) continue;
    portalPositions.push({ col: pc, row: pr });
  }
  state.portals = [
    { type: 'realm', col: portalPositions[0]!.col, row: portalPositions[0]!.row, active: false },
    { type: 'realm', col: portalPositions[1]!.col, row: portalPositions[1]!.row, active: false },
    { type: 'gamble', col: portalPositions[2]!.col, row: portalPositions[2]!.row, active: false },
    { type: 'gamble', col: portalPositions[3]!.col, row: portalPositions[3]!.row, active: false },
  ];

  // 滚石陷阱（3个，放在通路位置）
  const rockCandidates = pathCells.filter(pc => {
    const key = `${pc.col},${pc.row}`;
    const nearSpawn = allSpawns.some(s => Math.abs(s.col - pc.col) + Math.abs(s.row - pc.row) < 5);
    return !usedPositions.has(key) && !nearSpawn;
  });
  for (let i = 0; i < 3 && rockCandidates.length > 0; i++) {
    const idx = Math.floor(Math.random() * rockCandidates.length);
    const chosen = rockCandidates.splice(idx, 1)[0]!;
    // 检查滚动方向是否有足够通路
    let dir: 'down' | 'right' = 'down';
    let canRoll = true;
    // 向下检查
    for (let dr = 1; dr <= 6; dr++) {
      const rr = chosen.row + dr;
      if (rr >= MAZE_ROWS || maze[rr]![chosen.col]!.type === 'wall') {
        canRoll = false; break;
      }
    }
    if (!canRoll) {
      // 换向右
      canRoll = true;
      for (let dc = 1; dc <= 6; dc++) {
        const cc = chosen.col + dc;
        if (cc >= MAZE_COLS || maze[chosen.row]![cc]!.type === 'wall') {
          canRoll = false; break;
        }
      }
      dir = 'right';
    }
    if (canRoll) {
      state.rollingRocks.push({ col: chosen.col, row: chosen.row, direction: dir, progress: 0, active: false });
      usedPositions.add(`${chosen.col},${chosen.row}`);
    }
  }

  return state;
}

// ========== 维度切换 ==========

function enterRealm(state: MazeState, hero: MazeHeroUnit, gameData: GameData): void {
  state.dimension = 'realm';
  state.activeHeroUid = hero.uid;
  state.realmLootedWeapons = [];
  // 记录锁定空投位置（英雄回来后能拿）
  state.realmLockedAirdrop = {
    col: state.playerSpawns[0]!.col,
    row: state.playerSpawns[0]!.row,
    weaponIds: [],
  };
  const cols = 8, rows = 8;

  // 生成全通路的小地图
  const cells: MazeCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: MazeCell[] = [];
    for (let c = 0; c < cols; c++) {
      row.push({ type: 'path', col: c, row: r, revealed: true, visited: true });
    }
    cells.push(row);
  }
  state.realmCells = cells;

  // 物资箱（紫色起步）
  state.realmItems = [];
  for (let i = 0; i < 6; i++) {
    state.realmItems.push({
      uid: `realm_item_${state.nextUid++}`,
      col: 1 + Math.floor(Math.random() * 5),
      row: 1 + Math.floor(Math.random() * 5),
      type: 'supply_crate',
      pickedUp: false,
    });
  }

  // 怪物
  state.realmEnemies = [];
  for (let i = 0; i < 3; i++) {
    const enemyIds = Object.keys(gameData.heroes);
    const eid = enemyIds[Math.floor(Math.random() * enemyIds.length)]!;
    const ed = gameData.heroes[eid]!;
    state.realmEnemies.push({
      uid: `realm_enemy_${state.nextUid++}`,
      defId: eid,
      col: 2 + i * 2, row: 4,
      hp: ed.maxHp, maxHp: ed.maxHp,
      attackDamage: ed.combat.attackDamage,
      attackRange: 2, attackIntervalMs: ed.combat.attackIntervalMs,
      attackLeftMs: 0, speed: MAZE_ENEMY_SPEED,
      behavior: 'hunt', movePath: [], moveTimer: 0,
      targetHeroUid: hero.uid, campTarget: null,
      weaponId: null, armorId: null,
      statuses: [],
      skillCooldowns: {},
      allWeapons: [], allArmors: [], activeWeaponSlots: {}, customKeyBinds: {},
    } as MazeEnemyUnit);
  }

  // 英雄移到秘境中心
  hero.col = 4; hero.row = 4;
  hero.movePath = [];
}

function exitRealm(state: MazeState, hero: MazeHeroUnit): void {
  // 退出秘境时自动拾取锁定的空投
  if (state.realmLockedAirdrop && hero) {
    for (const wid of state.realmLockedAirdrop.weaponIds) {
      if (!hero.allWeapons.includes(wid)) {
        hero.allWeapons.push(wid);
      }
    }
    state.realmLockedAirdrop = null;
  }
  state.dimension = 'main';
  state.activeHeroUid = null;
  if (state.returnPos && hero) {
    hero.col = state.returnPos.col;
    hero.row = state.returnPos.row;
  }
  state.returnPos = null;
  state.realmCells = null;
  state.realmItems = null;
  state.realmEnemies = null;
}

function enterGamble(state: MazeState, hero: MazeHeroUnit, _gameData: GameData): void {
  state.dimension = 'gamble';
  state.activeHeroUid = hero.uid;
  const cols = 5, rows = 5;

  const cells: MazeCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: MazeCell[] = [];
    for (let c = 0; c < cols; c++) {
      row.push({ type: 'path', col: c, row: r, revealed: true, visited: true });
    }
    cells.push(row);
  }
  state.gambleCells = cells;

  // 5个撤离点，随机2真3假
  const positions = [0, 1, 2, 3, 4];
  const shuffled = [...positions].sort(() => Math.random() - 0.5);
  const realSet = new Set(shuffled.slice(0, 2));
  state.gambleExtractionPoints = positions.map(i => ({
    col: i, row: 2,
    isReal: realSet.has(i),
    used: false,
  }));

  hero.col = 2; hero.row = 0;
  hero.movePath = [];
}

function exitGamble(state: MazeState, hero: MazeHeroUnit): void {
  state.dimension = 'main';
  state.activeHeroUid = null;
  if (state.returnPos) {
    hero.col = state.returnPos.col;
    hero.row = state.returnPos.row;
  }
  state.returnPos = null;
  state.gambleCells = null;
  state.gambleExtractionPoints = null;
}

// ========== 秘境物品拾取 ==========

function tryPickupRealmItems(state: MazeState, hero: MazeHeroUnit, gameData: GameData): void {
  const hc = Math.round(hero.col);
  const hr = Math.round(hero.row);
  for (const item of state.realmItems!) {
    if (item.pickedUp) continue;
    if (item.col === hc && item.row === hr) {
      item.pickedUp = true;
      const table = [{ quality: 'purple', chance: 0.35 }, { quality: 'red', chance: 0.45 }, { quality: 'gold', chance: 0.20 }];
      const roll = Math.random();
      let cum = 0; let quality = 'purple';
      for (const e of table) { cum += e.chance; if (roll <= cum) { quality = e.quality; break; } }
      const pool = Object.values(gameData.weapons).filter(w => w.quality === quality && w.type !== 'armor' && !w.enemyOnly);
      if (pool.length > 0) {
        const w = pool[Math.floor(Math.random() * pool.length)]!;
        item.weaponId = w.id;
        state.realmLootedWeapons.push(w.id);
        // 记录到锁定空投
        if (state.realmLockedAirdrop) {
          state.realmLockedAirdrop.weaponIds.push(w.id);
        }
        // 金光/红光特效（秘境）
        if (w.quality === 'gold') {
          for (const enemy of state.realmEnemies!) {
            enemy.hp = Math.floor(enemy.hp * 0.5);
            addFloatingText(state, enemy.col, enemy.row, '💛-50%', 0xffd700);
          }
          for (const h of state.heroes) {
            if (h.uid === hero.uid) continue;
            h.hp = Math.floor(h.hp * 0.5);
            if (h.hp <= 0) handleHeroDeath(state, h, gameData);
            addFloatingText(state, h.col, h.row, '💛-50%', 0xffd700);
          }
          addFloatingText(state, item.col, item.row, '🌟金光!', 0xffd700);
        } else if (w.quality === 'red') {
          for (const enemy of state.realmEnemies!) {
            enemy.hp = Math.floor(enemy.hp * 0.7);
            addFloatingText(state, enemy.col, enemy.row, '🔴-30%', 0xff5252);
          }
          for (const h of state.heroes) {
            if (h.uid === hero.uid) continue;
            h.hp = Math.floor(h.hp * 0.7);
            if (h.hp <= 0) handleHeroDeath(state, h, gameData);
            addFloatingText(state, h.col, h.row, '🔴-30%', 0xff5252);
          }
          addFloatingText(state, item.col, item.row, '💥红光!', 0xff5252);
        }
      }
      // 不占背包：直接装备但不替换（如果已有装备则不替换）
      if (item.weaponId && !hero.weaponId) {
        hero.weaponId = item.weaponId;
        const stats = getMazeHeroStats(hero, gameData);
        hero.attackDamage = stats.attackDamage;
        hero.attackRange = stats.attackRange;
        hero.attackIntervalMs = stats.attackIntervalMs;
        hero.maxHp = stats.maxHp;
        hero.hp = Math.min(hero.hp, stats.maxHp);
        hero.speed = stats.speed;
      }
      addFloatingText(state, item.col, item.row, `✨${quality}武器!`, 0xffd700);
    }
  }
}

// ========== 维度 tick ==========

function tickRealm(state: MazeState, dtMs: number, gameData: GameData): void {
  state.elapsedMs += dtMs;
  const hero = state.heroes.find(h => h.uid === state.activeHeroUid);
  if (!hero || hero.lives <= 0) { exitRealm(state, hero!); return; }

  // 检查出口（角落 0,0）
  if (Math.abs(hero.col - 0) <= 1 && Math.abs(hero.row - 0) <= 1) {
    exitRealm(state, hero);
    return;
  }

  // 捡 realmItems
  tryPickupRealmItems(state, hero, gameData);

  // 怪物AI：移向英雄并攻击
  for (const enemy of state.realmEnemies!) {
    const dist = distance(enemy.col, enemy.row, hero.col, hero.row);
    if (dist <= enemy.attackRange) {
      enemy.attackLeftMs -= dtMs;
      if (enemy.attackLeftMs <= 0) {
        enemy.attackLeftMs = Math.max(400, enemy.attackIntervalMs);
        hero.hp -= enemy.attackDamage;
        addFloatingText(state, hero.col, hero.row, `-${enemy.attackDamage}`, 0xff5252);
        if (hero.hp <= 0) handleHeroDeath(state, hero, gameData);
      }
    } else {
      // 简单移动：向英雄靠近
      const dx = hero.col - enemy.col;
      const dy = hero.row - enemy.row;
      const moveSpeed = enemy.speed * dtMs / 1000;
      const mag = Math.sqrt(dx * dx + dy * dy);
      if (mag > 0.1) {
        enemy.col += (dx / mag) * moveSpeed;
        enemy.row += (dy / mag) * moveSpeed;
      }
    }
  }

  // 英雄自动攻击最近的怪物
  hero.attackLeftMs -= dtMs;
  if (hero.attackLeftMs <= 0) {
    hero.attackLeftMs = Math.max(400, hero.attackIntervalMs);
    let best: any = null; let bestD = Infinity;
    for (const e of state.realmEnemies!) {
      const d = Math.abs(e.col - hero.col) + Math.abs(e.row - hero.row);
      if (d <= hero.attackRange && d < bestD) { bestD = d; best = e; }
    }
    if (best) {
      best.hp -= hero.attackDamage;
      if (best.hp <= 0) {
        const idx = state.realmEnemies!.indexOf(best);
        if (idx >= 0) state.realmEnemies!.splice(idx, 1);
      }
    }
  }

  // 30秒自动退出
  // (由外部调用者可自行控制，这里不强制)
}

function tickGamble(state: MazeState, dtMs: number, gameData: GameData): void {
  state.elapsedMs += dtMs;
  const hero = state.heroes.find(h => h.uid === state.activeHeroUid);
  if (!hero || hero.lives <= 0) { exitGamble(state, hero!); return; }

  // 检查撤离点
  for (const ep of state.gambleExtractionPoints!) {
    if (ep.used) continue;
    if (Math.abs(hero.col - ep.col) <= 1 && Math.abs(hero.row - ep.row) <= 1) {
      ep.used = true;
      if (ep.isReal) {
        state.heroesExtracted++;
        if (state.heroesExtracted >= 2) state.phase = 'victory';
        addFloatingText(state, ep.col, ep.row, '✅撤离成功!', 0x00ff00);
      } else {
        hero.hp = 0;
        handleHeroDeath(state, hero, gameData);
        addFloatingText(state, ep.col, ep.row, '💀假撤离!', 0xff0000);
      }
      exitGamble(state, hero);
      return;
    }
  }

  // 检查出口（角落 4,4）
  if (Math.abs(hero.col - 4) <= 1 && Math.abs(hero.row - 4) <= 1) {
    exitGamble(state, hero);
    return;
  }
}

// ========== 游戏更新 ==========

function addFloatingText(state: MazeState, col: number, row: number, text: string, color: number): void {
  state.floatingTexts.push({
    id: `ft_${state.nextUid++}`,
    x: Math.round(col) * MAZE_CELL + MAZE_CELL / 2,
    y: Math.round(row) * MAZE_CELL,
    text,
    color,
    remainingMs: 1200,
  });
}

function distance(c1: number, r1: number, c2: number, r2: number): number {
  return Math.sqrt((c1 - c2) ** 2 + (r1 - r2) ** 2);
}

// 英雄捡东西
function tryPickupItems(state: MazeState, hero: MazeHeroUnit, gameData: GameData): void {
  const hc = Math.round(hero.col);
  const hr = Math.round(hero.row);

  // 传送门交互（仅主世界）
  if (state.dimension === 'main') {
    for (const portal of state.portals) {
      if (!portal.active) continue;
      if (portal.col === hc && portal.row === hr) {
        state.returnPos = { col: hc, row: hr };
        if (portal.type === 'realm') {
          enterRealm(state, hero, gameData);
        } else if (portal.type === 'gamble') {
          enterGamble(state, hero, gameData);
        }
        break;
      }
    }
  }

  for (const item of state.items) {
    if (item.pickedUp) continue;
    if (item.col === hc && item.row === hr) {
      item.pickedUp = true;

      if (isDebugMode() && (item.type === 'supply_crate' || item.type === 'airdrop')) {
        // 死亡掉落的空投已预设装备，调试模式也跳过覆盖
        if (!item.weaponId && !item.armorId) {
          const debugPool = Object.values(gameData.weapons).filter(w => !w.enemyOnly && !w.heroOnly && w.mazeOnly).map(w => w.id);
          item.weaponId = debugPool[Math.floor(Math.random() * debugPool.length)]!;
          const w = gameData.weapons[item.weaponId];
          if (w) addFloatingText(state, item.col, item.row, `${w.emoji}${w.name}(调试)`, 0xffd700);
          item.armorId = null;
        }
      } else {
        switch (item.type) {
        case 'supply_crate':
        case 'airdrop': {
          // 死亡掉落的空投已预设装备(weaponId/armorId)，直接使用，不再随机生成覆盖
          if (item.weaponId || item.armorId) {
            const wp = item.weaponId ? gameData.weapons[item.weaponId] : null;
            const ar = item.armorId ? gameData.weapons[item.armorId] : null;
            if (wp) addFloatingText(state, item.col, item.row, `${wp.emoji}${wp.name}(拾回)`, 0xff9800);
            if (ar) addFloatingText(state, item.col, item.row, `${ar.emoji}${ar.name}(拾回)`, 0xff9800);
          } else {
            // 普通空投/物资箱：随机生成
            const table = item.type === 'airdrop' ? AIRDROP_DROP_TABLE : SUPPLY_DROP_TABLE;
            const roll = Math.random();
            let cum = 0;
            let quality = 'white';
            for (const entry of table) {
              cum += entry.chance;
              if (roll <= cum) { quality = entry.quality; break; }
            }
            // 从武器池中随机抽一个对应品质的
            const pool = Object.values(gameData.weapons).filter((w) => w.quality === quality && w.type !== 'armor' && !w.enemyOnly);
            const armorPool = Object.values(gameData.weapons).filter((w) => w.quality === quality && w.type === 'armor' && !w.enemyOnly);
            if (pool.length > 0 && Math.random() < 0.7) {
              const weapon = pool[Math.floor(Math.random() * pool.length)]!;
              item.weaponId = weapon.id;
              // 金光/红光特效
              if (weapon.quality === 'gold') {
                for (const enemy of state.enemies) {
                  enemy.hp = Math.floor(enemy.hp * 0.5);
                  addFloatingText(state, enemy.col, enemy.row, '💛-50%', 0xffd700);
                }
                for (const h of state.heroes) {
                  if (h.uid === hero.uid) continue;
                  h.hp = Math.floor(h.hp * 0.5);
                  if (h.hp <= 0) handleHeroDeath(state, h, gameData);
                  addFloatingText(state, h.col, h.row, '💛-50%', 0xffd700);
                }
                addFloatingText(state, item.col, item.row, '🌟金光!', 0xffd700);
              } else if (weapon.quality === 'red') {
                for (const enemy of state.enemies) {
                  enemy.hp = Math.floor(enemy.hp * 0.7);
                  addFloatingText(state, enemy.col, enemy.row, '🔴-30%', 0xff5252);
                }
                for (const h of state.heroes) {
                  if (h.uid === hero.uid) continue;
                  h.hp = Math.floor(h.hp * 0.7);
                  if (h.hp <= 0) handleHeroDeath(state, h, gameData);
                  addFloatingText(state, h.col, h.row, '🔴-30%', 0xff5252);
                }
                addFloatingText(state, item.col, item.row, '💥红光!', 0xff5252);
              }
              addFloatingText(state, item.col, item.row, `${weapon.emoji}${weapon.name}`, 0xffd700);
            } else if (armorPool.length > 0) {
              const armor = armorPool[Math.floor(Math.random() * armorPool.length)]!;
              item.armorId = armor.id;
              addFloatingText(state, item.col, item.row, `${armor.emoji}${armor.name}`, 0xffd700);
            }
          }
          break;
        }
        case 'health_pack': {
          const heal = Math.floor(hero.maxHp * 0.4);
          hero.hp = Math.min(hero.maxHp, hero.hp + heal);
          addFloatingText(state, item.col, item.row, `+${heal}HP`, 0x6abf69);
          break;
        }
        case 'weapon_crate': {
          if (item.weaponId) {
            addFloatingText(state, item.col, item.row, `获得武器!`, 0xffd700);
          }
          break;
        }
        case 'forge': {
          // 锻造台交互
          break;
        }
        }
      }

      // 把武器/防具自动装备到英雄身上（叠加而非替换）
      if (item.weaponId) {
        // 无限背包：直接叠加
        if (!hero.allWeapons.includes(item.weaponId)) {
          hero.allWeapons.push(item.weaponId);
          if (!hero.weaponId) hero.weaponId = item.weaponId;
        }
        // 重新计算属性
        const stats = getMazeHeroStats(hero, gameData);
        hero.attackDamage = stats.attackDamage;
        hero.attackRange = stats.attackRange;
        hero.attackIntervalMs = stats.attackIntervalMs;
        hero.maxHp = stats.maxHp;
        hero.hp = Math.min(hero.hp, stats.maxHp);
        hero.speed = stats.speed;
      }
      if (item.armorId) {
        if (!hero.allArmors.includes(item.armorId)) {
          hero.allArmors.push(item.armorId);
          if (!hero.armorId) hero.armorId = item.armorId;
        }
        const stats = getMazeHeroStats(hero, gameData);
        hero.attackDamage = stats.attackDamage;
        hero.attackRange = stats.attackRange;
        hero.attackIntervalMs = stats.attackIntervalMs;
        hero.maxHp = stats.maxHp;
        hero.hp = Math.min(hero.hp, stats.maxHp);
        hero.speed = stats.speed;
      }
    }
  }

  // 补给站拾取
  for (const sp of state.supplyPoints) {
    if (sp.used) continue;
    if (sp.col === hc && sp.row === hr) {
      sp.used = true;
      const teammate = state.heroes.find(h => h.uid !== hero.uid && h.lives > 0);
      if (hero.hp >= hero.maxHp) {
        // 满血：+1 命（最多 6）
        hero.maxLives = Math.min(6, hero.maxLives + 1);
        hero.lives = hero.maxLives;
        hero.hp = hero.maxHp;
        addFloatingText(state, hc, hr, `⬆️${hero.maxLives}命`, 0x00ff00);
      } else {
        hero.hp = hero.maxHp;
        addFloatingText(state, hc, hr, '❤️满血', 0x6abf69);
      }
      // 队友扣 500 HP
      if (teammate) {
        teammate.hp -= 500;
        if (teammate.hp <= 0) {
          teammate.hp = teammate.maxHp;
          teammate.lives--;
          addFloatingText(state, teammate.col, teammate.row, '💀队友补给代价', 0xff5252);
          if (teammate.lives <= 0) handleHeroDeath(state, teammate, gameData);
        }
      }
      break;
    }
  }

  // 敌军捡武器
  for (const enemy of state.enemies) {
    const ec = Math.round(enemy.col);
    const er = Math.round(enemy.row);
    for (const item of state.items) {
      if (item.pickedUp) continue;
      if (item.col === ec && item.row === er) {
        item.pickedUp = true;
        if (item.weaponId) {
          enemy.weaponId = item.weaponId;
          // 重新计算敌人属性
          const weapon = getWeapon(item.weaponId, gameData);
          if (weapon) {
            if (weapon.attackBonus) enemy.attackDamage = (gameData.heroes[enemy.defId]?.combat?.attackDamage ?? 30) + weapon.attackBonus;
            if (weapon.rangeBonus) enemy.attackRange = 2 + weapon.rangeBonus;
            if (weapon.attackSpeedMult) enemy.attackIntervalMs = Math.max(400, Math.round((gameData.heroes[enemy.defId]?.combat?.attackIntervalMs ?? 1000) / weapon.attackSpeedMult));
          }
          addFloatingText(state, item.col, item.row, '👹敌军拾取武器!', 0xff5252);
        }
        if (item.armorId) {
          enemy.armorId = item.armorId;
          const armor = getWeapon(item.armorId, gameData);
          if (armor && armor.hpBonus) {
            enemy.maxHp += armor.hpBonus;
            enemy.hp = Math.min(enemy.hp + armor.hpBonus, enemy.maxHp);
          }
        }
        break;
      }
    }
  }
}

// 更新敌人AI
function updateEnemyAI(state: MazeState, enemy: MazeEnemyUnit, gameData: GameData): void {
  const ec = Math.round(enemy.col);
  const er = Math.round(enemy.row);

  // 队友协作：如果附近有其他敌人也在追英雄，配合攻击
  if (enemy.targetHeroUid) {
    for (const other of state.enemies) {
      if (other.uid === enemy.uid) continue;
      const d = distance(ec, er, Math.round(other.col), Math.round(other.row));
      if (d <= 4 && other.targetHeroUid && other.targetHeroUid !== enemy.targetHeroUid) {
        // 两个敌人追不同英雄 → 都追那个更近的
        const hero1 = state.heroes.find(h => h.uid === enemy.targetHeroUid);
        const hero2 = state.heroes.find(h => h.uid === other.targetHeroUid);
        if (hero1 && hero2) {
          const d1 = distance(ec, er, hero1.col, hero1.row);
          const d2 = distance(ec, er, hero2.col, hero2.row);
          if (d2 < d1) enemy.targetHeroUid = other.targetHeroUid;
        }
      }
    }
  }

  // 帮队友挡枪：如果队友被瞄准，跑去挡在队友和被瞄准的英雄之间
  for (const aim of state.enemyAim) {
    if (aim.enemyUid === enemy.uid) continue;
    const aimedEnemy = state.enemies.find(e => e.uid === aim.enemyUid);
    if (!aimedEnemy) continue;
    const ad = distance(ec, er, Math.round(aimedEnemy.col), Math.round(aimedEnemy.row));
    if (ad <= 3) {
      const targetHero = state.heroes.find(h => h.uid === aim.heroUid);
      if (targetHero) {
        // 挡在队友和被瞄准英雄之间
        const midC = Math.round((aimedEnemy.col + targetHero.col) / 2);
        const midR = Math.round((aimedEnemy.row + targetHero.row) / 2);
        if (isWalkable(state.maze, midC, midR)) {
          enemy.movePath = findPath(state.maze, ec, er, midC, midR);
          return;
        }
      }
    }
  }

  // 最优先：撤离点开启后冲向撤离点
  if (state.extractionOpen && state.extractionPos) {
    const ep = state.extractionPos;
    const distToExtract = distance(ec, er, ep.col, ep.row);
    if (distToExtract <= 1) {
      // 到达撤离点，停下
      enemy.movePath = [];
      return;
    }
    enemy.movePath = findPath(state.maze, ec, er, ep.col, ep.row);
    return;
  }

  // 优先捡身边1格的死亡掉落
  for (const item of state.items) {
    if (item.pickedUp) continue;
    if (item.type !== 'airdrop') continue;
    if (!item.weaponId && !item.armorId) continue;
    if (Math.abs(item.col - ec) <= 1 && Math.abs(item.row - er) <= 1) {
      // 立刻捡
      item.pickedUp = true;
      if (item.weaponId && !enemy.weaponId) enemy.weaponId = item.weaponId;
      if (item.armorId && !enemy.armorId) enemy.armorId = item.armorId;
      addFloatingText(state, item.col, item.row, '👹敌捡走!', 0xff5252);
    }
  }

  // 全知之眼：周围 8 格内的敌人共享视野（把最近英雄设为 target）
  for (const eyeEnemy of state.enemies) {
    if (eyeEnemy.weaponId !== 'all_seeing_eye') continue;
    const eyeCol = Math.round(eyeEnemy.col);
    const eyeRow = Math.round(eyeEnemy.row);
    const dEye = distance(ec, er, eyeCol, eyeRow);
    if (dEye <= 8 && eyeEnemy.targetHeroUid) {
      // 共享目标：如果这个敌人没有目标，设为全知之眼的目标
      if (!enemy.targetHeroUid) {
        const sharedHero = state.heroes.find(h => h.uid === eyeEnemy.targetHeroUid && h.lives > 0);
        if (sharedHero) {
          enemy.targetHeroUid = eyeEnemy.targetHeroUid;
        }
      }
    }
  }

  // 1) 优先：如果有未拾取的空投 → 冲过去抢
  let bestItem: MazeItem | null = null;
  let bestItemDist = Infinity;
  for (const item of state.items) {
    if (item.pickedUp) continue;
    const d = distance(ec, er, item.col, item.row);
    // 空投优先（给更大权重）
    const weight = item.type === 'airdrop' ? d * 0.5 : d;
    if (weight < bestItemDist) {
      bestItemDist = weight;
      bestItem = item;
    }
  }
  if (bestItem && bestItemDist < 30) {
    enemy.movePath = findPath(state.maze, ec, er, bestItem.col, bestItem.row);
    return;
  }

  // 2) 次优先：找最近的英雄，如果在射程内就站着打，不在就追
  let bestHero: MazeHeroUnit | null = null;
  let bestDist = Infinity;
  for (const hero of state.heroes) {
    if (hero.lives <= 0) continue;
    const d = distance(ec, er, hero.col, hero.row);
    if (d < bestDist) { bestDist = d; bestHero = hero; }
  }
  if (bestHero) {
    enemy.targetHeroUid = bestHero.uid;
    if (bestDist <= enemy.attackRange) {
      enemy.movePath = [];
      // 如果敌人有主动武器，尝试瞄准
      if (enemy.weaponId) {
        const ew = getWeapon(enemy.weaponId, gameData);
        if (ew && (ew.activeSkill === 'sniper' || ew.id === 'boomerang')) {
          // 检查是否已经在瞄准这个英雄
          const alreadyAiming = state.enemyAim.find(a => a.enemyUid === enemy.uid && a.heroUid === bestHero!.uid);
          if (!alreadyAiming) {
            // 移除旧的瞄准
            state.enemyAim = state.enemyAim.filter(a => a.enemyUid !== enemy.uid);
            // 开始新瞄准
            state.enemyAim.push({
              enemyUid: enemy.uid,
              heroUid: bestHero.uid,
              targetCol: Math.round(bestHero.col),
              targetRow: Math.round(bestHero.row),
              startMs: state.elapsedMs,
              weaponId: enemy.weaponId,
            });
          }
        }
      }
    } else {
      enemy.movePath = findPath(state.maze, ec, er, Math.round(bestHero.col), Math.round(bestHero.row));
      // 移动时取消瞄准
      state.enemyAim = state.enemyAim.filter(a => a.enemyUid !== enemy.uid);
    }
    return;
  }

  // 3) 都不行就随机游走（不停移动，避免被狙击）
  // 每3秒换个随机目标
  if (!enemy.movePath || enemy.movePath.length === 0) {
    const pathCells: { col: number; row: number }[] = [];
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (state.maze[r]![c]!.type === 'path' && state.maze[r]![c]!.revealed) {
          pathCells.push({ col: c, row: r });
        }
      }
    }
    // 排除重生点
    const spawnSet = new Set([
      ...state.playerSpawns.map(s => `${s.col},${s.row}`),
      ...state.enemySpawns.map(s => `${s.col},${s.row}`),
    ]);
    const validCells = pathCells.filter(c => !spawnSet.has(`${c.col},${c.row}`));
    if (validCells.length > 0) {
      const target = validCells[Math.floor(Math.random() * validCells.length)]!;
      enemy.movePath = findPath(state.maze, ec, er, target.col, target.row);
    }
  }
}

// 处理英雄死亡和重生（无限命制）
function handleHeroDeath(state: MazeState, hero: MazeHeroUnit, gameData: GameData): void {
  // 爆装备：原地掉空投（护甲和扩容背包保留）
  if (hero.weaponId && hero.weaponId !== 'big_backpack') {
    const dropItem: MazeItem = {
      uid: `drop_${state.nextUid++}`,
      col: Math.round(hero.col),
      row: Math.round(hero.row),
      type: 'airdrop',
      weaponId: hero.weaponId,
      armorId: hero.armorId && hero.armorId !== 'big_backpack' ? hero.armorId : null,
      pickedUp: false,
    };
    state.items.push(dropItem);
    const wp = gameData.weapons[hero.weaponId];
    addFloatingText(state, Math.round(hero.col), Math.round(hero.row), `💀${wp?.emoji ?? ''}掉落!`, 0xff9800);
    // 从 allWeapons 中移除掉落的武器
    hero.allWeapons = hero.allWeapons.filter(w => w !== hero.weaponId);
    hero.weaponId = hero.allWeapons[0] ?? null;
    // 移除掉落的防具
    if (hero.armorId && hero.armorId !== 'big_backpack') {
      hero.allArmors = hero.allArmors.filter(a => a !== hero.armorId);
      hero.armorId = hero.allArmors[0] ?? null;
    }
  }

  addFloatingText(state, hero.col, hero.row, `💀阵亡!`, 0xff5252);

  // 在重生点复活（无限命）
  const spawnIdx = state.heroes.indexOf(hero);
  const spawn = state.playerSpawns[spawnIdx % state.playerSpawns.length]!;
  hero.col = spawn.col;
  hero.row = spawn.row;
  hero.hp = hero.maxHp;
  hero.invincibleUntilMs = state.elapsedMs + MAZE_RESPAWN_INVINCIBLE_MS;
  hero.movePath = [];
  // 重置属性
  const heroDef = gameData.heroes[hero.defId];
  if (heroDef) {
    hero.attackDamage = heroDef.combat.attackDamage;
    hero.attackRange = MAZE_ATTACK_RANGE;
    hero.attackIntervalMs = heroDef.combat.attackIntervalMs;
    hero.maxHp = heroDef.maxHp;
    hero.speed = MAZE_HERO_SPEED;
  }
  addFloatingText(state, spawn.col, spawn.row, '🔄重生!', 0x6abf69);
}

// 处理敌人死亡（无限重生制）
function handleEnemyDeath(state: MazeState, enemy: MazeEnemyUnit, gameData: GameData): void {
  // 不死之棺
  if (enemy.weaponId === 'undying_coffin') {
    if (!enemy.mechanic) enemy.mechanic = {};
    const reviveCount = enemy.mechanic.reviveCount ?? 0;
    if (reviveCount < 2) {
      enemy.mechanic.reviveCount = reviveCount + 1;
      enemy.hp = enemy.maxHp;
      // 震退周围英雄
      const ec2 = Math.round(enemy.col);
      const er2 = Math.round(enemy.row);
      for (const hero of state.heroes) {
        if (hero.lives <= 0) continue;
        if (Math.abs(hero.col - ec2) <= 1 && Math.abs(hero.row - er2) <= 1) {
          hero.col += (hero.col > ec2 ? 2 : -2);
          hero.row += (hero.row > er2 ? 2 : -2);
        }
      }
      addFloatingText(state, ec2, er2, '⚰️复活!', 0xffd700);
      return; // 不死，跳过死亡逻辑
    }
  }

  // 创世之碑：不死，变石碑
  if (enemy.weaponId === 'creation_monolith') {
    const ec = Math.round(enemy.col);
    const er = Math.round(enemy.row);
    state.activeEvents.push({ type: 'boss', remainingMs: 10000, col: ec, row: er, radius: 3 });
    addFloatingText(state, ec, er, '🜙石碑形态·10秒', 0xddddff);
    enemy.hp = enemy.maxHp;
    return; // 不死
  }

  addFloatingText(state, enemy.col, enemy.row, '💀击杀!', 0xff9800);

  // 掉落装备（传世武器不掉落）
  if (enemy.weaponId || enemy.armorId) {
    const wp = enemy.weaponId ? gameData.weapons[enemy.weaponId] : null;
    if (!wp?.enemyOnly) {
      state.items.push({
        uid: `edrop_${state.nextUid++}`,
        col: Math.round(enemy.col),
        row: Math.round(enemy.row),
        type: 'airdrop',
        weaponId: enemy.weaponId ?? null,
        armorId: enemy.armorId ?? null,
        pickedUp: false,
      });
      const wpName = wp ? `${wp.emoji}${wp.name}` : '';
      addFloatingText(state, Math.round(enemy.col), Math.round(enemy.row), `👹掉落${wpName}`, 0xff9800);
    }
  }

  // 复仇印记
  if (enemy.weaponId === 'vengeance_mark') {
    const totalDmg = enemy.mechanic?.vengeanceDmg ?? enemy.maxHp;
    // 找击杀者（最后一个攻击他的英雄）
    const killer = state.heroes.find(h => h.uid === enemy.targetHeroUid);
    if (killer && killer.lives > 0) {
      killer.hp -= Math.floor(totalDmg * 1.5);
      addFloatingText(state, Math.round(killer.col), Math.round(killer.row), '💢复仇!', 0xff0000);
      if (killer.hp <= 0) handleHeroDeath(state, killer, gameData);
    }
  }

  const idx = state.enemies.indexOf(enemy);
  if (idx >= 0) state.enemies.splice(idx, 1);

  // 亡语爆炸
  if (enemy.weaponId === 'death_curse') {
    const ec = Math.round(enemy.col);
    const er = Math.round(enemy.row);
    for (const hero of state.heroes) {
      if (hero.lives <= 0) continue;
      if (Math.abs(hero.col - ec) <= 2 && Math.abs(hero.row - er) <= 2) {
        hero.hp = Math.floor(hero.hp * 0.5);
        addFloatingText(state, hero.col, hero.row, '💀-50%', 0xaa00aa);
        if (hero.hp <= 0) handleHeroDeath(state, hero, gameData);
      }
    }
  }

  // 场上最多 15 个敌人
  if (state.enemies.length >= 15) return;

  // 重新生成一个敌人
  const allEnemyIds = Object.keys(gameData.heroes);
  const pool2 = allEnemyIds;
  const enemyId = pool2[Math.floor(Math.random() * pool2.length)]!;
  const enemyDef = gameData.heroes[enemyId]!;
  const spawn = state.enemySpawns[Math.floor(Math.random() * state.enemySpawns.length)]!;

  // 重生敌人按比例分配传世武器
  const buildPool2 = (quality: string) => Object.values(gameData.weapons).filter(w => w.enemyOnly && w.quality === quality);
  const legendaryPool2 = buildPool2('legendary');
  const epicPool2 = buildPool2('epic');
  const darkgoldPool2 = buildPool2('darkgold');
  const normalPool2 = Object.values(gameData.weapons).filter(w => w.enemyOnly && !['legendary','epic','darkgold'].includes(w.quality));
  const roll = Math.random();
  let respawnPool: (typeof gameData.weapons[string])[];
  if (roll < 0.20) respawnPool = legendaryPool2;
  else if (roll < 0.40) respawnPool = epicPool2;
  else if (roll < 0.70) respawnPool = darkgoldPool2;
  else respawnPool = normalPool2;
  const newEnemyWeaponId = respawnPool.length > 0 ? respawnPool[Math.floor(Math.random() * respawnPool.length)]!.id : null;

  const newEnemy: MazeEnemyUnit = {
    uid: `enemy_${state.nextUid++}`,
    defId: enemyId,
    col: spawn.col + (Math.random() - 0.5) * 2,
    row: spawn.row + (Math.random() - 0.5) * 2,
    hp: enemyDef.maxHp,
    maxHp: enemyDef.maxHp,
    attackDamage: enemyDef.combat.attackDamage,
    attackRange: Math.random() < 0.3 ? 3 : 2,
    attackIntervalMs: enemyDef.combat.attackIntervalMs,
    attackLeftMs: Math.random() * 600,
    speed: MAZE_ENEMY_SPEED * (0.8 + Math.random() * 0.4),
    weaponId: newEnemyWeaponId,
    armorId: null,
    behavior: (['hunt', 'camp', 'loot', 'ambush'] as const)[Math.floor(Math.random() * 4)]!,
    movePath: [],
    moveTimer: 0,
    targetHeroUid: null,
    campTarget: null,
    statuses: [],
    skillCooldowns: {},
    allWeapons: [], allArmors: [], activeWeaponSlots: {}, customKeyBinds: {},
  };

  // 霸王之铠 HP×3 / 龙王之心 HP×5
  if (newEnemyWeaponId === 'overlord_armor') {
    newEnemy.hp *= 3;
    newEnemy.maxHp *= 3;
  }
  if (newEnemyWeaponId === 'dragon_king_heart') {
    newEnemy.hp *= 5;
    newEnemy.maxHp *= 5;
  }

  state.enemies.push(newEnemy);
}

export function tickMaze(state: MazeState, dtMs: number, gameData: GameData): void {
  if (state.phase !== 'playing') return;

  // 维度分发
  if (state.dimension === 'realm') {
    tickRealm(state, dtMs, gameData);
    return;
  }
  if (state.dimension === 'gamble') {
    tickGamble(state, dtMs, gameData);
    return;
  }

  state.elapsedMs += dtMs;

  // 延迟敌军出现
  if (state.enemySpawnTimer > 0) {
    state.enemySpawnTimer -= dtMs;
    if (state.enemySpawnTimer <= 0) {
      // 分批释放（每1秒放5个）
    }
  }
  // 分批释放敌军
  if (state.pendingEnemies && state.pendingEnemies.length > 0) {
    if (!state.enemySpawnTimer || state.enemySpawnTimer <= 0) {
      const batchSize = Math.min(5, state.pendingEnemies.length);
      for (let i = 0; i < batchSize; i++) {
        state.enemies.push(state.pendingEnemies.shift()!);
      }
      state.enemySpawnTimer = 1000; // 每1秒放一批
    }
  }

  // 传送门激活
  // 2分钟开启物资秘境传送门
  if (state.elapsedMs >= 120000) {
    for (const p of state.portals) {
      if (p.type === 'realm' && !p.active) {
        p.active = true;
        addFloatingText(state, p.col, p.row, '🌀秘境开启', 0xab47bc);
      }
    }
  }
  // 3分钟开启赌撤离传送门
  if (state.elapsedMs >= 180000) {
    for (const p of state.portals) {
      if (p.type === 'gamble' && !p.active) {
        p.active = true;
        addFloatingText(state, p.col, p.row, '🚪赌撤离门', 0xffd700);
      }
    }
  }

  // 撤离点 5 分钟开启
  if (!state.extractionOpen && state.elapsedMs >= 300000) {
    state.extractionOpen = true;
    addFloatingText(state, state.extractionPos!.col, state.extractionPos!.row, '🚁撤离点开启!', 0x00ff00);
  }

  // 更新主动技能冷却
  for (const key of Object.keys(state.activeCooldowns)) {
    state.activeCooldowns[key] = Math.max(0, (state.activeCooldowns[key] ?? 0) - dtMs);
    if ((state.activeCooldowns[key] ?? 0) <= 0) delete state.activeCooldowns[key];
  }

  // 更新漂浮文字
  for (const ft of state.floatingTexts) {
    ft.remainingMs -= dtMs;
  }
  state.floatingTexts = state.floatingTexts.filter((ft) => ft.remainingMs > 0);

  // 空投计时器
  state.eventTimer -= dtMs;
  if (state.eventTimer <= 0) {
    state.eventTimer = MAZE_AIRDROP_INTERVAL_MS;
    // 在随机空地放置空投
    const pathCells: { col: number; row: number }[] = [];
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (state.maze[r]![c]!.type === 'path') {
          pathCells.push({ col: c, row: r });
        }
      }
    }
    if (pathCells.length > 0) {
      const pos = pathCells[Math.floor(Math.random() * pathCells.length)]!;
      state.items.push({
        uid: `airdrop_${state.nextUid++}`,
        col: pos.col,
        row: pos.row,
        type: 'airdrop',
        pickedUp: false,
      });
      addFloatingText(state, pos.col, pos.row, '🪂空投!', 0x42a5f5);
    }
  }

  // 更新英雄移动
  for (const hero of state.heroes) {
    if (hero.lives <= 0) continue;

    // 无敌计时
    if (hero.invincibleUntilMs > 0 && state.elapsedMs > hero.invincibleUntilMs) {
      hero.invincibleUntilMs = 0;
    }

    // 沿路径移动
    if (hero.movePath.length > 0) {
      hero.moveTimer += dtMs / 1000;
      const moveTime = 1 / hero.speed; // 每格需要的秒数

      while (hero.moveTimer >= moveTime && hero.movePath.length > 0) {
        hero.moveTimer -= moveTime;
        const next = hero.movePath.shift()!;
        hero.col = next.col;
        hero.row = next.row;

        // 到达目标后检查是否可捡东西
        if (hero.movePath.length === 0) {
          tryPickupItems(state, hero, gameData);
        }
      }
    }

    // 检查当前位置的物品
    tryPickupItems(state, hero, gameData);
  }

  // 更新敌人AI和移动
  for (const enemy of state.enemies) {
    // 每1秒重新寻路
    if (state.elapsedMs % 1000 < dtMs) {
      updateEnemyAI(state, enemy, gameData);
    }

    // 沿路径移动
    if (enemy.movePath.length > 0) {
      enemy.moveTimer += dtMs / 1000;
      const moveTime = 1 / enemy.speed;

      while (enemy.moveTimer >= moveTime && enemy.movePath.length > 0) {
        enemy.moveTimer -= moveTime;
        const next = enemy.movePath.shift()!;
        enemy.col = next.col;
        enemy.row = next.row;
      }
    }
  }

  // 队友 AI（当前选中英雄的队友）
  for (const hero of state.heroes) {
    if (hero.lives <= 0) continue;
    if (hero.uid === state.heroes[0]?.uid) continue; // 只处理队友

    // 躲避传世敌人
    let nearLegendary = false;
    for (const enemy of state.enemies) {
      const ew = gameData.weapons[enemy.weaponId ?? ''];
      if (ew && ew.enemyOnly && ['legendary','epic'].includes(ew.quality)) {
        if (Math.abs(enemy.col - hero.col) + Math.abs(enemy.row - hero.row) <= 4) {
          nearLegendary = true;
          // 远离
          hero.col += (hero.col > enemy.col ? 2 : -2);
          hero.row += (hero.row > enemy.row ? 2 : -2);
          break;
        }
      }
    }

    // 找箱子（如果没有在躲避）
    if (!nearLegendary && (!hero.movePath || hero.movePath.length === 0)) {
      let bestItem: any = null; let bd = Infinity;
      for (const item of state.items) {
        if (item.pickedUp) continue;
        const d = Math.abs(item.col - hero.col) + Math.abs(item.row - hero.row);
        if (d < bd && d < 8) { bd = d; bestItem = item; }
      }
      if (bestItem) {
        hero.movePath = findPath(state.maze, Math.round(hero.col), Math.round(hero.row), bestItem.col, bestItem.row);
      }
    }

    // 撤离点开了，往撤离点靠拢
    if (state.extractionOpen && state.extractionPos) {
      const d = Math.abs(state.extractionPos.col - hero.col) + Math.abs(state.extractionPos.row - hero.row);
      if (d > 3) {
        hero.movePath = findPath(state.maze, Math.round(hero.col), Math.round(hero.row), state.extractionPos.col, state.extractionPos.row);
      }
    }
  }

  // 战斗处理
  processMazeCombat(state, dtMs, gameData);

  // 英雄专属技能
  for (const hero of state.heroes) {
    if (hero.lives <= 0) continue;
    const hdef = gameData.heroes[hero.defId];
    if (!hdef) continue;

    switch (hdef.id) {
      case 'jing_ke': {
        // 第一次攻击满血敌人伤害x2 -- 在 processMazeCombat 里处理更方便
        break;
      }
      case 'zhao_yun': {
        // 周围2格有敌人，移速+30%
        let nearEnemy = false;
        for (const enemy of state.enemies) {
          if (Math.abs(enemy.col - hero.col) + Math.abs(enemy.row - hero.row) <= 2) { nearEnemy = true; break; }
        }
        if (nearEnemy && !hero.skillCooldowns['zhao_buff']) {
          hero.speed = MAZE_HERO_SPEED * 1.3;
          hero.skillCooldowns['zhao_buff'] = 1;
        } else if (!nearEnemy && hero.skillCooldowns['zhao_buff']) {
          hero.speed = MAZE_HERO_SPEED;
          hero.skillCooldowns['zhao_buff'] = 0;
        }
        break;
      }
      case 'huo_qubing': {
        // 连续移动5格后，下一次攻击+50% -- 追踪移动距离
        if (!hero.skillCooldowns['huo_dist']) hero.skillCooldowns['huo_dist'] = 0;
        if (!hero.skillCooldowns['huo_buff']) hero.skillCooldowns['huo_buff'] = 0;
        if (hero.movePath && hero.movePath.length > 0) {
          hero.skillCooldowns['huo_dist'] = (hero.skillCooldowns['huo_dist'] || 0) + 1;
          if (hero.skillCooldowns['huo_dist'] >= 5) {
            hero.skillCooldowns['huo_buff'] = 1;
          }
        }
        break;
      }
      case 'lv_bu': {
        // 每杀一个敌人，攻速+15%（processMazeCombat 里处理）
        break;
      }
      case 'huang_zhong': {
        // 站定2秒不动，射程+3
        const isMoving = hero.movePath && hero.movePath.length > 0;
        if (!isMoving) {
          hero.skillCooldowns['hz_timer'] = (hero.skillCooldowns['hz_timer'] || 0) + (dtMs / 1000);
          if (hero.skillCooldowns['hz_timer'] >= 2) {
            hero.attackRange = MAZE_ATTACK_RANGE + 3;
          }
        } else {
          hero.skillCooldowns['hz_timer'] = 0;
          hero.attackRange = MAZE_ATTACK_RANGE;
        }
        break;
      }
      case 'luban': {
        // 开局自带小机器人 -- 在 createMazeState 里处理
        break;
      }
      case 'hua_tuo': {
        // 队友受伤时你自动回队友2% HP
        const teammate = state.heroes.find(h => h.uid !== hero.uid && h.lives > 0 && h.hp < h.maxHp);
        if (teammate && state.elapsedMs % 1000 < dtMs) {
          teammate.hp = Math.min(teammate.maxHp, teammate.hp + Math.floor(teammate.maxHp * 0.02));
        }
        break;
      }
      case 'dian_wei': {
        // HP<30%时攻击+100%
        if (hero.hp / hero.maxHp < 0.3) {
          hero.attackDamage = Math.floor(hero.attackDamage * 2);
        }
        break;
      }
      case 'zhang_jiao': {
        // 每15秒雷击最近敌人60真伤
        if (!hero.skillCooldowns['zj_lightning']) hero.skillCooldowns['zj_lightning'] = 0;
        hero.skillCooldowns['zj_lightning'] -= dtMs;
        if (hero.skillCooldowns['zj_lightning'] <= 0) {
          hero.skillCooldowns['zj_lightning'] = 15000;
          let best: any = null; let bd = Infinity;
          for (const enemy of state.enemies) {
            const d = Math.abs(enemy.col - hero.col) + Math.abs(enemy.row - hero.row);
            if (d < bd && d <= 5) { bd = d; best = enemy; }
          }
          if (best) { best.hp -= 60; addFloatingText(state, best.col, best.row, '⚡60', 0x4488ff); if (best.hp <= 0) handleEnemyDeath(state, best, gameData); }
        }
        break;
      }
      case 'diao_chan': {
        // 死亡时魅惑 -- 在 handleHeroDeath 里处理
        break;
      }
      case 'shen_wansan': {
        // 物资箱品质+5% -- 在 tryPickupItems 里处理
        break;
      }
    }

    // 神速靴过期
    if (hero.skillCooldowns['relic_speed'] && state.elapsedMs >= hero.skillCooldowns['relic_speed']) {
      hero.speed = MAZE_HERO_SPEED;
      hero.skillCooldowns['relic_speed'] = 0;
    }
  }

  // 传世武器效果
  for (const enemy of state.enemies) {
    if (!enemy.weaponId) continue;
    const lw = gameData.weapons[enemy.weaponId];
    if (!lw || !lw.enemyOnly) continue;

    switch (lw.id) {
      case 'overlord_armor': {
        // 每秒回 5% HP
        if (state.elapsedMs % 1000 < dtMs) {
          enemy.hp = Math.min(enemy.maxHp, enemy.hp + Math.floor(enemy.maxHp * 0.05));
        }
        break;
      }
      case 'dragon_breath': {
        // 每 8 秒喷火
        if (enemy.skillCooldowns['dragon_breath'] === undefined) enemy.skillCooldowns['dragon_breath'] = 0;
        enemy.skillCooldowns['dragon_breath'] -= dtMs;
        if (enemy.skillCooldowns['dragon_breath'] <= 0) {
          enemy.skillCooldowns['dragon_breath'] = 8000;
          const ec = Math.round(enemy.col);
          const er = Math.round(enemy.row);
          for (const hero of state.heroes) {
            if (hero.lives <= 0) continue;
            const hc = Math.round(hero.col);
            const hr = Math.round(hero.row);
            if (hr === er && hc > ec && hc <= ec + 5) {
              hero.hp -= 150;
              addFloatingText(state, hc, hr, '🐉-150', 0xff6600);
              if (hero.hp <= 0) handleHeroDeath(state, hero, gameData);
            }
          }
        }
        break;
      }
      case 'void_step': {
        // 每 6 秒瞬移到最近英雄旁边
        if (enemy.skillCooldowns['void_step'] === undefined) enemy.skillCooldowns['void_step'] = 0;
        enemy.skillCooldowns['void_step'] -= dtMs;
        if (enemy.skillCooldowns['void_step'] <= 0) {
          enemy.skillCooldowns['void_step'] = 6000;
          let best: MazeHeroUnit | null = null; let bd = Infinity;
          for (const hero of state.heroes) {
            if (hero.lives <= 0) continue;
            const d = Math.abs(hero.col - enemy.col) + Math.abs(hero.row - enemy.row);
            if (d < bd && d > 3) { bd = d; best = hero; }
          }
          if (best) {
            enemy.col = best.col + (Math.random() > 0.5 ? 2 : -2);
            enemy.row = best.row;
            addFloatingText(state, Math.round(enemy.col), Math.round(enemy.row), '🕳️', 0x444444);
          }
        }
        break;
      }
      case 'vacuum_pull': {
        // 吸星大法：周围 5 格内空投/物资箱吸过来
        const ec2 = Math.round(enemy.col);
        const er2 = Math.round(enemy.row);
        for (const item of state.items) {
          if (item.pickedUp) continue;
          const d = Math.abs(item.col - ec2) + Math.abs(item.row - er2);
          if (d <= 5 && d > 0) {
            // 慢慢吸过来
            if (item.col < ec2) item.col = Math.min(ec2, item.col + 0.05);
            else if (item.col > ec2) item.col = Math.max(ec2, item.col - 0.05);
            if (item.row < er2) item.row = Math.min(er2, item.row + 0.05);
            else if (item.row > er2) item.row = Math.max(er2, item.row - 0.05);
          }
        }
        break;
      }
      case 'magnetic_halo': {
        // 磁暴光环：周围 4 格内英雄技能 CD 翻倍
        // 通过 activeCooldowns 额外减少实现（已在下面处理）
        break;
      }
      case 'anti_sniper_field': {
        // 反狙力场：处理在 processMazeCombat 中检测
        break;
      }
      case 'undying_coffin': {
        // 不死已在 handleEnemyDeath 处理（复活逻辑）
        break;
      }
      case 'hurricane_wings': {
        // 走路留风——在 updateEnemyAI 里处理更合适，这里先跳过
        break;
      }
      case 'precog_eye': {
        // 预知——暂时用闪白光特效（每2秒闪一次）
        if (!enemy.skillCooldowns['precog_flash']) enemy.skillCooldowns['precog_flash'] = 0;
        enemy.skillCooldowns['precog_flash'] -= dtMs;
        if (enemy.skillCooldowns['precog_flash'] <= 0) {
          enemy.skillCooldowns['precog_flash'] = 2000;
          addFloatingText(state, Math.round(enemy.col), Math.round(enemy.row), '🔮', 0xffffff);
        }
        break;
      }
      case 'vengeance_mark': {
        // 复仇在 handleEnemyDeath 里处理
        break;
      }
      case 'web_domain': {
        // 蛛网——移速在 getMazeHeroStats 或移动逻辑里处理，先跳过
        break;
      }
      case 'lock_mark': {
        // 每10秒标记最近英雄
        if (!enemy.skillCooldowns['lock_mark']) enemy.skillCooldowns['lock_mark'] = 0;
        enemy.skillCooldowns['lock_mark'] -= dtMs;
        if (enemy.skillCooldowns['lock_mark'] <= 0) {
          enemy.skillCooldowns['lock_mark'] = 10000;
          let best: any = null; let bd = Infinity;
          for (const hero of state.heroes) {
            if (hero.lives <= 0) continue;
            const d = Math.abs(hero.col - enemy.col) + Math.abs(hero.row - enemy.row);
            if (d < bd) { bd = d; best = hero; }
          }
          if (best) {
            enemy.targetHeroUid = best.uid;
            addFloatingText(state, Math.round(best.col), Math.round(best.row), '🎯被标记!', 0xff0000);
          }
        }
        break;
      }
      case 'nightfall': {
        // 夜幕——把周围5格内的 revealed 设为 false
        const ec = Math.round(enemy.col);
        const er = Math.round(enemy.row);
        for (let dr = -5; dr <= 5; dr++) {
          for (let dc = -5; dc <= 5; dc++) {
            const nc = ec + dc;
            const nr = er + dr;
            if (nc >= 0 && nc < state.cols && nr >= 0 && nr < state.rows) {
              if (state.maze[nr]![nc]!.type === 'path') {
                state.maze[nr]![nc]!.revealed = false;
              }
            }
          }
        }
        break;
      }
      case 'destroyer': {
        if (!enemy.skillCooldowns['destroyer']) enemy.skillCooldowns['destroyer'] = 0;
        enemy.skillCooldowns['destroyer'] -= dtMs;
        if (enemy.skillCooldowns['destroyer'] <= 0) {
          enemy.skillCooldowns['destroyer'] = 20000;
          for (const hero of state.heroes) {
            if (hero.lives <= 0) continue;
            hero.hp -= 200;
            hero.statuses.push({ type: 'frozen', remainingMs: 2000, value: 0 });
            addFloatingText(state, Math.round(hero.col), Math.round(hero.row), '☠️-200', 0xff0000);
            if (hero.hp <= 0) handleHeroDeath(state, hero, gameData);
          }
        }
        break;
      }
      case 'dragon_king_heart': {
        // 免疫一切负面：每帧清除所有负面状态
        enemy.statuses = [];
        // HP×5 已在创建/重生时处理
        break;
      }
      case 'ghost_king_mask': {
        if (!enemy.skillCooldowns['ghost_king']) enemy.skillCooldowns['ghost_king'] = 15000;
        enemy.skillCooldowns['ghost_king'] -= dtMs;
        if (enemy.skillCooldowns['ghost_king'] <= 0) {
          enemy.skillCooldowns['ghost_king'] = 15000;
          const cloneCount = state.enemies.filter(e => e.defId === 'clone_phantom').length;
          if (cloneCount < 3) {
            const target = state.heroes.find(h => h.lives > 0);
            if (target) {
              state.enemies.push({
                uid: `clone_${state.nextUid++}`, defId: target.defId,
                col: target.col + 1, row: target.row,
                hp: target.maxHp, maxHp: target.maxHp, attackDamage: target.attackDamage,
                attackRange: 2, attackIntervalMs: target.attackIntervalMs, attackLeftMs: 0,
                speed: MAZE_ENEMY_SPEED, behavior: 'hunt', movePath: [], moveTimer: 0,
                targetHeroUid: target.uid, campTarget: null,
                weaponId: null, armorId: null, statuses: [],
                skillCooldowns: {},
                allWeapons: [], allArmors: [], activeWeaponSlots: {}, customKeyBinds: {},
              } as MazeEnemyUnit);
              addFloatingText(state, Math.round(target.col), Math.round(target.row), '👻分身!', 0xaa00ff);
            }
          }
        }
        break;
      }
      case 'void_lord': {
        // 无法被瞄准：remove any enemyAim targeting this enemy
        state.enemyAim = state.enemyAim.filter(a => a.enemyUid !== enemy.uid);
        break;
      }
      case 'time_ruler': {
        if (!enemy.skillCooldowns['time_ruler']) enemy.skillCooldowns['time_ruler'] = 30000;
        enemy.skillCooldowns['time_ruler'] -= dtMs;
        if (enemy.skillCooldowns['time_ruler'] <= 0) {
          enemy.skillCooldowns['time_ruler'] = 30000;
          // 全屏英雄回退到5秒前的HP（简化：回满HP的一半作为回退效果）
          for (const hero of state.heroes) {
            if (hero.lives <= 0) continue;
            hero.hp = Math.min(hero.maxHp, Math.floor(hero.hp + hero.maxHp * 0.5));
          }
          addFloatingText(state, 10, 10, '⏳时空回溯!', 0xffd700);
        }
        break;
      }
      case 'blood_sacrifice': {
        if (!enemy.skillCooldowns['blood_sac']) enemy.skillCooldowns['blood_sac'] = 10000;
        enemy.skillCooldowns['blood_sac'] -= dtMs;
        if (enemy.skillCooldowns['blood_sac'] <= 0) {
          enemy.skillCooldowns['blood_sac'] = 10000;
          const aliveHeroes = state.heroes.filter(h => h.lives > 0);
          if (aliveHeroes.length > 0) {
            const victim = aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)]!;
            victim.hp = 1;
            addFloatingText(state, Math.round(victim.col), Math.round(victim.row), '🩸HP→1!', 0xff0000);
          }
        }
        break;
      }
      case 'creation_monolith': {
        // 不死在 handleEnemyDeath 处理
        // 石碑形态：全屏每秒扣3%HP
        if (state.elapsedMs % 1000 < dtMs) {
          for (const hero of state.heroes) {
            if (hero.lives <= 0) continue;
            hero.hp -= Math.floor(hero.maxHp * 0.03);
            if (hero.hp <= 0) handleHeroDeath(state, hero, gameData);
          }
        }
        break;
      }
      case 'wheel_of_fate': {
        if (!enemy.skillCooldowns['wheel_of_fate']) enemy.skillCooldowns['wheel_of_fate'] = 25000;
        enemy.skillCooldowns['wheel_of_fate'] -= dtMs;
        if (enemy.skillCooldowns['wheel_of_fate'] <= 0) {
          enemy.skillCooldowns['wheel_of_fate'] = 25000;
          const aliveHeroes = state.heroes.filter(h => h.lives > 0);
          if (aliveHeroes.length > 0) {
            const victim = aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)]!;
            state.activeHeroUid = victim.uid;
            state.returnPos = { col: Math.round(victim.col), row: Math.round(victim.row) };
            enterGamble(state, victim, gameData);
            addFloatingText(state, Math.round(victim.col), Math.round(victim.row), '🌟被拉入赌命!', 0xffd700);
          }
        }
        break;
      }
      case 'void_nothing': {
        if (!enemy.skillCooldowns['void_nothing']) enemy.skillCooldowns['void_nothing'] = 0;
        enemy.skillCooldowns['void_nothing'] -= dtMs;
        const vanishCd = enemy.skillCooldowns['void_nothing'];
        // 8秒周期：前4秒消失，后4秒出现
        if (vanishCd <= -8000) {
          enemy.skillCooldowns['void_nothing'] = 0;
          // 随机传送
          const pathCells: { col: number; row: number }[] = [];
          for (let r = 0; r < state.rows; r++) {
            for (let c = 0; c < state.cols; c++) {
              if (state.maze[r]![c]!.type === 'path') pathCells.push({ col: c, row: r });
            }
          }
          if (pathCells.length > 0) {
            const pos = pathCells[Math.floor(Math.random() * pathCells.length)]!;
            enemy.col = pos.col;
            enemy.row = pos.row;
          }
        } else if (vanishCd <= -4000) {
          // 消失中：移到地图外（不可交互）
          enemy.col = -999;
          enemy.row = -999;
        }
        break;
      }
      case 'mind_demon': {
        if (!enemy.skillCooldowns['mind_demon']) enemy.skillCooldowns['mind_demon'] = 30000;
        enemy.skillCooldowns['mind_demon'] -= dtMs;
        if (enemy.skillCooldowns['mind_demon'] <= 0) {
          enemy.skillCooldowns['mind_demon'] = 30000;
          const aliveHeroes = state.heroes.filter(h => h.lives > 0);
          if (aliveHeroes.length > 0) {
            const victim = aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)]!;
            // 让英雄走向最近敌人
            let nearEnemy: any = null; let nd = Infinity;
            for (const e of state.enemies) {
              const d = Math.abs(e.col - victim.col) + Math.abs(e.row - victim.row);
              if (d < nd) { nd = d; nearEnemy = e; }
            }
            if (nearEnemy) {
              moveMazeHero(state, victim.uid, Math.round(nearEnemy.col), Math.round(nearEnemy.row));
            }
            addFloatingText(state, Math.round(victim.col), Math.round(victim.row), '🧠被控制!', 0xaa00ff);
          }
        }
        break;
      }
      case 'doomsday': {
        if (!enemy.skillCooldowns['doomsday']) enemy.skillCooldowns['doomsday'] = 60000;
        enemy.skillCooldowns['doomsday'] -= dtMs;
        if (enemy.skillCooldowns['doomsday'] <= 0) {
          enemy.skillCooldowns['doomsday'] = 60000;
          for (const hero of state.heroes) {
            if (hero.lives <= 0) continue;
            hero.hp = 0;
            handleHeroDeath(state, hero, gameData);
            addFloatingText(state, Math.round(hero.col), Math.round(hero.row), '🔥末日!', 0xff0000);
          }
        }
        break;
      }
      case 'omniscience': {
        // 预判移动：AI处理在updateEnemyAI中（已存在全知之眼类似逻辑）
        // 每2秒刷新最近英雄作为目标
        if (!enemy.skillCooldowns['omniscience']) enemy.skillCooldowns['omniscience'] = 0;
        enemy.skillCooldowns['omniscience'] -= dtMs;
        if (enemy.skillCooldowns['omniscience'] <= 0) {
          enemy.skillCooldowns['omniscience'] = 2000;
          let best: any = null; let bd = Infinity;
          for (const hero of state.heroes) {
            if (hero.lives <= 0) continue;
            const d = Math.abs(hero.col - enemy.col) + Math.abs(hero.row - enemy.row);
            if (d < bd) { bd = d; best = hero; }
          }
          if (best) enemy.targetHeroUid = best.uid;
        }
        break;
      }
      case 'eternity': {
        // 每2秒瞬移到最近英雄旁边
        if (!enemy.skillCooldowns['eternity']) enemy.skillCooldowns['eternity'] = 0;
        enemy.skillCooldowns['eternity'] -= dtMs;
        if (enemy.skillCooldowns['eternity'] <= 0) {
          enemy.skillCooldowns['eternity'] = 2000;
          let best: any = null; let bd = Infinity;
          for (const hero of state.heroes) {
            if (hero.lives <= 0) continue;
            const d = Math.abs(hero.col - enemy.col) + Math.abs(hero.row - enemy.row);
            if (d < bd) { bd = d; best = hero; }
          }
          if (best) {
            enemy.col = best.col + (Math.random() - 0.5) * 2;
            enemy.row = best.row + (Math.random() - 0.5) * 2;
            enemy.attackDamage = Math.floor(enemy.attackDamage * 0.5);
          }
        }
        break;
      }
      case 'samsara': {
        if (!enemy.skillCooldowns['samsara']) enemy.skillCooldowns['samsara'] = 120000;
        enemy.skillCooldowns['samsara'] -= dtMs;
        if (enemy.skillCooldowns['samsara'] <= 0) {
          enemy.skillCooldowns['samsara'] = 120000;
          for (const hero of state.heroes) {
            hero.hp = hero.maxHp;
            hero.weaponId = null;
            hero.armorId = null;
            hero.allWeapons = [];
            hero.allArmors = [];
            hero.col = state.playerSpawns[state.heroes.indexOf(hero) % 2]!.col;
            hero.row = state.playerSpawns[state.heroes.indexOf(hero) % 2]!.row;
            hero.movePath = [];
          }
          addFloatingText(state, 10, 10, '🜚轮回重置!', 0xffd700);
        }
        break;
      }
    }
  }

  // 磁暴光环：周围 4 格内英雄技能 CD 翻倍（额外消耗）
  for (const enemy of state.enemies) {
    if (enemy.weaponId !== 'magnetic_halo') continue;
    const ec = Math.round(enemy.col);
    const er = Math.round(enemy.row);
    for (const hero of state.heroes) {
      if (hero.lives <= 0) continue;
      const d = Math.abs(hero.col - ec) + Math.abs(hero.row - er);
      if (d <= 4) {
        // 对英雄的主动技能 CD 额外消耗
        for (const key of Object.keys(state.activeCooldowns)) {
          if (key.startsWith(hero.uid + '_')) {
            state.activeCooldowns[key] = Math.max(0, (state.activeCooldowns[key] ?? 0) - dtMs);
          }
        }
      }
    }
  }

  // 滚石陷阱：检测触发
  for (const rock of state.rollingRocks) {
    if (!rock.active) {
      // 检查英雄/敌人是否踩中触发格
      let triggered = false;
      for (const hero of state.heroes) {
        if (hero.lives <= 0) continue;
        if (Math.round(hero.col) === rock.col && Math.round(hero.row) === rock.row) {
          triggered = true; break;
        }
      }
      if (!triggered) {
        for (const enemy of state.enemies) {
          if (Math.round(enemy.col) === rock.col && Math.round(enemy.row) === rock.row) {
            triggered = true; break;
          }
        }
      }
      if (triggered) {
        rock.active = true;
        rock.progress = 0;
        addFloatingText(state, rock.col, rock.row, '🪨滚石!', 0xff9800);
      }
    }
  }

  // 滚石陷阱：推进并伤害
  for (const rock of state.rollingRocks) {
    if (!rock.active) continue;
    rock.progress += dtMs / 1000 * 4; // 每秒4格的速度
    const step = Math.floor(rock.progress);
    if (step >= 6) {
      // 滚完6格，移除
      rock.active = false;
      rock.progress = 0;
      continue;
    }
    // 计算当前滚石位置
    let rc = rock.col;
    let rr = rock.row;
    if (rock.direction === 'down') rr += step;
    else rc += step;

    // 伤害所有在这个格子上的单位
    for (const hero of state.heroes) {
      if (hero.lives <= 0) continue;
      if (Math.round(hero.col) === rc && Math.round(hero.row) === rr) {
        if (hero.invincibleUntilMs <= 0 || state.elapsedMs >= hero.invincibleUntilMs) {
          hero.hp -= 100;
          addFloatingText(state, rc, rr, '🪨-100', 0xff9800);
          if (hero.hp <= 0) handleHeroDeath(state, hero, gameData);
        }
      }
    }
    for (const enemy of state.enemies) {
      if (Math.round(enemy.col) === rc && Math.round(enemy.row) === rr) {
        enemy.hp -= 100;
        if (enemy.hp <= 0) handleEnemyDeath(state, enemy, gameData);
      }
    }
  }

  // 撤离检测
  if (state.extractionOpen && state.extractionPos) {
    // 英雄撤离
    for (const hero of state.heroes) {
      if (hero.lives <= 0) continue;
      if (Math.abs(hero.col - state.extractionPos.col) <= 1 && Math.abs(hero.row - state.extractionPos.row) <= 1) {
        state.heroesExtracted++;
        hero.lives = -1; // 标记已撤离
        addFloatingText(state, hero.col, hero.row, '✅撤离!', 0x00ff00);
      }
    }
    // 敌人撤离
    for (const enemy of state.enemies) {
      if (Math.abs(enemy.col - state.extractionPos.col) <= 1 && Math.abs(enemy.row - state.extractionPos.row) <= 1) {
        state.enemiesExtracted++;
        const idx = state.enemies.indexOf(enemy);
        if (idx >= 0) state.enemies.splice(idx, 1);
      }
    }
    // 谁先到2谁赢
    if (state.heroesExtracted >= 2) state.phase = 'victory';
    if (state.enemiesExtracted >= 2) state.phase = 'defeat';
  }

  // 敌军瞄准射击
  for (let i = state.enemyAim.length - 1; i >= 0; i--) {
    const aim = state.enemyAim[i]!;
    const enemy = state.enemies.find(e => e.uid === aim.enemyUid);
    const targetHero = state.heroes.find(h => h.uid === aim.heroUid);

    if (!enemy || !targetHero || targetHero.lives <= 0) {
      state.enemyAim.splice(i, 1);
      continue;
    }

    // 更新瞄准位置（跟踪英雄）
    aim.targetCol = Math.round(targetHero.col);
    aim.targetRow = Math.round(targetHero.row);

    // 2秒后射击
    if (state.elapsedMs - aim.startMs >= 2000) {
      const weapon = getWeapon(enemy.weaponId, gameData);
      if (weapon) {
        const dmg = weapon.activeDamage ?? (weapon.id === 'boomerang' ? (weapon.activeDamage ?? 80) : 100);
        const dist = Math.abs(targetHero.col - enemy.col) + Math.abs(targetHero.row - enemy.row);
        if (dist <= (weapon.rangeBonus ?? 6) + 2) {
          targetHero.hp -= dmg;
          addFloatingText(state, Math.round(targetHero.col), Math.round(targetHero.row), `🔫-${dmg}`, 0xff5252);
          if (targetHero.hp <= 0) handleHeroDeath(state, targetHero, gameData);
        }
      }
      state.enemyAim.splice(i, 1);
    }
  }

}

function processMazeCombat(state: MazeState, dtMs: number, gameData: GameData): void {
  // 英雄攻击敌人
  for (const hero of state.heroes) {
    if (hero.lives <= 0) continue;

    hero.attackLeftMs -= dtMs;
    if (hero.attackLeftMs > 0) continue;

    const stats = getMazeHeroStats(hero, gameData);

    // 找最近的敌人在攻击范围内
    let bestEnemy: MazeEnemyUnit | null = null;
    let bestDist = Infinity;
    for (const enemy of state.enemies) {
      const d = distance(hero.col, hero.row, enemy.col, enemy.row);
      if (d <= stats.attackRange && d < bestDist) {
        bestDist = d;
        bestEnemy = enemy;
      }
    }

    if (bestEnemy) {
      hero.attackLeftMs = Math.max(400, stats.attackIntervalMs);

      // 暴击判定
      let dmg = stats.attackDamage;
      let isCrit = false;
      if (Math.random() < stats.critChance) {
        dmg = Math.floor(dmg * stats.critMult);
        isCrit = true;
      }

      const enemy = bestEnemy;

      // execute: 满血双倍/低血斩杀
      if (stats.executeMult > 1) {
        if (enemy.hp >= enemy.maxHp || enemy.hp / enemy.maxHp < 0.25) {
          dmg = Math.floor(dmg * stats.executeMult);
        }
      }

      // 反狙力场：周围 3 格内有 anti_sniper_field 敌人时，狙击伤害降为 1
      for (const ne of state.enemies) {
        if (ne.weaponId === 'anti_sniper_field') {
          const dd = distance(hero.col, hero.row, ne.col, ne.row);
          if (dd <= 3) {
            // 检查英雄是否有狙击武器
            const hasSniper = hero.allWeapons.some(wid => {
              const w = gameData.weapons[wid];
              return w && w.activeSkill === 'sniper';
            });
            if (hasSniper) {
              dmg = 1;
              addFloatingText(state, hero.col, hero.row, '🛡️反狙!', 0xff5252);
            }
            break;
          }
        }
      }

      // 虚空领主：远程50%miss
      if (enemy.weaponId === 'void_lord' && bestDist > 1) {
        if (Math.random() < 0.5) {
          dmg = 0;
          addFloatingText(state, hero.col, hero.row, '🌌MISS!', 0x888888);
        }
      }

      enemy.hp -= dmg;

      const text = isCrit ? `暴击!${dmg}` : `-${dmg}`;
      const color = isCrit ? 0xff9800 : 0xff5252;
      addFloatingText(state, enemy.col, enemy.row, text, color);

      // 吸血
      if (stats.lifesteal > 0) {
        const heal = Math.floor(dmg * stats.lifesteal);
        hero.hp = Math.min(stats.maxHp, hero.hp + heal);
      }

      // AOE溅射
      if (stats.aoeRange > 0) {
        for (const other of state.enemies) {
          if (other.uid === enemy.uid) continue;
          if (distance(enemy.col, enemy.row, other.col, other.row) <= stats.aoeRange) {
            const splashDmg = Math.floor(dmg * 0.5);
            other.hp -= splashDmg;
            addFloatingText(state, other.col, other.row, `溅射${splashDmg}`, 0xffab91);
          }
        }
      }

      // split_shot: 一次射多发
      if (stats.splitShot > 0) {
        for (let s = 0; s < stats.splitShot; s++) {
          enemy.hp -= Math.floor(dmg * stats.splitShotRatio);
        }
        addFloatingText(state, enemy.col, enemy.row, `连射x${stats.splitShot}`, 0xff9800);
      }

      // chain_lightning: 弹射到附近敌人
      if (stats.chainLightningCount > 0) {
        const nearby = state.enemies.filter(e => e.uid !== enemy.uid && distance(enemy.col, enemy.row, e.col, e.row) <= 3);
        for (let i = 0; i < Math.min(stats.chainLightningCount, nearby.length); i++) {
          nearby[i]!.hp -= stats.chainLightningDamage;
          addFloatingText(state, nearby[i]!.col, nearby[i]!.row, `⚡${stats.chainLightningDamage}`, 0xffff00);
          if (nearby[i]!.hp <= 0) handleEnemyDeath(state, nearby[i]!, gameData);
        }
      }

      // bounce: 弹射到附近敌人
      if (stats.bounceCount > 0) {
        const bounceTargets = state.enemies.filter(e => e.uid !== enemy.uid && distance(enemy.col, enemy.row, e.col, e.row) <= 2);
        for (let i = 0; i < Math.min(stats.bounceCount, bounceTargets.length); i++) {
          const bounceDmg = Math.floor(dmg * stats.bounceDmgRatio);
          bounceTargets[i]!.hp -= bounceDmg;
          addFloatingText(state, bounceTargets[i]!.col, bounceTargets[i]!.row, `弹射${bounceDmg}`, 0xffab91);
          if (bounceTargets[i]!.hp <= 0) handleEnemyDeath(state, bounceTargets[i]!, gameData);
        }
      }

      // poison: 叠中毒
      if (stats.poisonDps > 0) {
        enemy.statuses.push({ type: 'poison', remainingMs: 5000, value: stats.poisonDps });
        addFloatingText(state, enemy.col, enemy.row, `☠中毒`, 0x66bb6a);
      }

      // burn: 灼烧
      if (stats.burnDps > 0) {
        enemy.statuses.push({ type: 'enraged', remainingMs: 5000, value: stats.burnDps });
        addFloatingText(state, enemy.col, enemy.row, `🔥灼烧`, 0xff9800);
      }

      // wall_break: 炸墙
      if (stats.wallBreak) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const wc = Math.round(enemy.col) + dc;
            const wr = Math.round(enemy.row) + dr;
            if (wr >= 0 && wr < state.rows && wc >= 0 && wc < state.cols) {
              if (state.maze[wr]![wc]!.type === 'wall') {
                state.maze[wr]![wc]!.type = 'path';
                state.maze[wr]![wc]!.revealed = true;
              }
            }
          }
        }
      }

      // 检查敌人死亡
      if (enemy.hp <= 0) {
        handleEnemyDeath(state, enemy, gameData);
      }
    }
  }

  // 敌人攻击英雄
  for (const enemy of state.enemies) {
    enemy.attackLeftMs -= dtMs;
    if (enemy.attackLeftMs > 0) continue;

    // 找最近的英雄在攻击范围内
    let bestHero: MazeHeroUnit | null = null;
    let bestDist = Infinity;
    for (const hero of state.heroes) {
      if (hero.lives <= 0) continue;
      const d = distance(enemy.col, enemy.row, hero.col, hero.row);
      if (d <= enemy.attackRange && d < bestDist) {
        bestDist = d;
        bestHero = hero;
      }
    }

    if (bestHero) {
      enemy.attackLeftMs = Math.max(400, enemy.attackIntervalMs);

      // 暗影之刃：偷英雄武器
      if (enemy.weaponId === 'shadow_blade') {
        const sbCd = enemy.skillCooldowns['shadow_blade'] ?? 0;
        if (sbCd <= 0) {
          const targetHero = bestHero;
          if (targetHero.weaponId && targetHero.weaponId !== 'big_backpack') {
            const stolenWid = targetHero.weaponId;
            enemy.weaponId = stolenWid;
            targetHero.allWeapons = targetHero.allWeapons.filter(w => w !== stolenWid);
            targetHero.weaponId = targetHero.allWeapons[0] ?? null;
            addFloatingText(state, targetHero.col, targetHero.row, '🌑武器被偷!', 0xaa00aa);
            enemy.skillCooldowns['shadow_blade'] = 15000;
            // 重新计算目标英雄属性
            const newStats = getMazeHeroStats(targetHero, gameData);
            targetHero.attackDamage = newStats.attackDamage;
            targetHero.attackRange = newStats.attackRange;
            targetHero.attackIntervalMs = newStats.attackIntervalMs;
            targetHero.maxHp = newStats.maxHp;
            targetHero.hp = Math.min(targetHero.hp, newStats.maxHp);
            targetHero.speed = newStats.speed;
            continue; // 跳过本次攻击伤害
          }
        }
      }

      // 敌人武器加成
      let enemyDmg = enemy.attackDamage;
      if (enemy.weaponId) {
        const ew = getWeapon(enemy.weaponId, gameData);
        if (ew && ew.attackBonus) enemyDmg += ew.attackBonus;
      }

      const hero = bestHero;
      if (hero.invincibleUntilMs > 0 && state.elapsedMs < hero.invincibleUntilMs) {
        continue; // 无敌
      }

      let dmg = enemyDmg;

      // 反弹
      const heroStats = getMazeHeroStats(hero, gameData);
      if (heroStats.reflectRatio > 0) {
        const reflectDmg = Math.floor(dmg * heroStats.reflectRatio);
        enemy.hp -= reflectDmg;
        addFloatingText(state, enemy.col, enemy.row, `反弹${reflectDmg}`, 0xff9800);
        if (enemy.hp <= 0) {
          handleEnemyDeath(state, enemy, gameData);
          continue;
        }
      }

      hero.hp -= dmg;
      addFloatingText(state, hero.col, hero.row, `-${dmg}`, 0xff5252);

      // 检查英雄死亡
      if (hero.hp <= 0) {
        handleHeroDeath(state, hero, gameData);
      }
    }
  }
}

// 使用主动武器技能
export function useActiveWeapon(state: MazeState, hero: MazeHeroUnit, gameData: GameData, key: string, targetCol?: number, targetRow?: number): string | null {
  const keyMap: Record<string, string[]> = {
    'f': ['sniper'],
    'g': ['grenade', 'rocket'],
    'r': ['heal', 'smoke', 'freeze_all', 'nuke'],
    'q': ['portal', 'hook', 'mine'],
  };

  // 从 allWeapons 中找匹配按键的武器
  const keyLower = key.toLowerCase();

  let matchedWeapon: WeaponDef | null = null;

  // 先检查自定义按键绑定（任意键都可以绑定）
  if (!state.bindingMode) {
    const customWid = hero.customKeyBinds?.[keyLower];
    if (customWid) {
      const cw = getWeapon(customWid, gameData);
      if (cw && cw.activeSkill) {
        matchedWeapon = cw;
      }
    }
  }

  // 没找到自定义绑定，用标准按键映射
  if (!matchedWeapon) {
    const allowed = keyMap[keyLower] ?? [];

    // 优先用激活的武器
    const activeWid = hero.activeWeaponSlots[keyLower];
    if (activeWid) {
      const aw = getWeapon(activeWid, gameData);
      if (aw && aw.activeSkill && allowed.includes(aw.activeSkill)) {
        matchedWeapon = aw;
      }
    }

    // 兜底遍历
    if (!matchedWeapon) {
      for (const wid of hero.allWeapons) {
        const w = getWeapon(wid, gameData);
        if (!w || !w.activeSkill) continue;
        if (allowed.includes(w.activeSkill)) {
          matchedWeapon = w;
          break;
        }
      }
    }
  }

  if (!matchedWeapon) return `没有${key.toUpperCase()}键武器`;
  const weapon = matchedWeapon;

  // 使用次数限制
  const useKey = `use_${weapon.id}`;
  const used = hero.skillCooldowns[useKey] || 0;
  const maxUses = weapon.activeUses ?? 999;
  if (used >= maxUses) return '已用完';
  hero.skillCooldowns[useKey] = used + 1;

  // 圣物处理
  if (weapon.heroOnly) {
    switch (weapon.id) {
      case 'relic_shield': {
        hero.invincibleUntilMs = state.elapsedMs + 10000;
        addFloatingText(state, Math.round(hero.col), Math.round(hero.row), '🛡️无敌10秒!', 0xffd700);
        break;
      }
      case 'relic_speed': {
        hero.speed = MAZE_HERO_SPEED * 2;
        hero.skillCooldowns['relic_speed'] = state.elapsedMs + 15000;
        addFloatingText(state, Math.round(hero.col), Math.round(hero.row), '⚡神速15秒!', 0x00ff00);
        break;
      }
      case 'relic_death': {
        if (targetCol !== undefined && targetRow !== undefined) {
          // 找附近最近的敌人秒杀
          let best: any = null; let bd = Infinity;
          for (const e of state.enemies) {
            const d = Math.abs(e.col - targetCol) + Math.abs(e.row - targetRow);
            if (d <= 3 && d < bd) { bd = d; best = e; }
          }
          if (best) {
            best.hp = 0;
            handleEnemyDeath(state, best, gameData);
            addFloatingText(state, Math.round(best.col), Math.round(best.row), '💀即死!', 0xff0000);
          }
        }
        break;
      }
    }
    return null;
  }

  // 回旋镖特殊处理
  if (weapon && weapon.id === 'boomerang') {
    if (targetCol === undefined || targetRow === undefined) return '回旋镖需要瞄准';
    const hc = Math.round(hero.col);
    const hr = Math.round(hero.row);
    const dmg = weapon.activeDamage ?? 80;
    const hitSet = new Set<string>();
    let hit = 0;

    // 方向向量（从英雄指向鼠标）
    let dx = targetCol - hc;
    let dy = targetRow - hr;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.1) return '目标太近';
    dx /= dist;
    dy /= dist;

    let cx = hc;
    let cy = hr;
    let bounced = false;
    const maxSteps = 60;
    const hitWalls: { col: number; row: number }[] = [];

    for (let step = 0; step < maxSteps; step++) {
      // 下一步位置
      const nx = cx + dx;
      const ny = cy + dy;
      const nc = Math.round(nx);
      const nr = Math.round(ny);

      // 检查是否撞墙
      if (nc < 0 || nc >= state.cols || nr < 0 || nr >= state.rows || state.maze[nr]![nc]!.type === 'wall') {
        // 反弹：记录碰墙位置
        hitWalls.push({ col: nc, row: nr });
        // 反向
        dx = -dx;
        dy = -dy;
        bounced = true;
        // 回退一步再走
        cx = cx - dx;
        cy = cy - dy;
        continue;
      }

      cx = nx;
      cy = ny;
      const cc = Math.round(cx);
      const cr = Math.round(cy);

      // 打敌人（周围1格内）
      for (const enemy of state.enemies) {
        const ec = Math.round(enemy.col);
        const er = Math.round(enemy.row);
        const key2 = enemy.uid;
        if (Math.abs(ec - cc) <= 1 && Math.abs(er - cr) <= 1 && !hitSet.has(key2)) {
          hitSet.add(key2);
          enemy.hp -= dmg;
          hit++;
          if (enemy.hp <= 0) handleEnemyDeath(state, enemy, gameData);
        }
      }

      // 打队友（但不是自己）
      for (const otherHero of state.heroes) {
        if (otherHero.uid === hero.uid) continue; // 不打自己
        if (otherHero.lives <= 0) continue;
        const ohc = Math.round(otherHero.col);
        const ohr = Math.round(otherHero.row);
        const key2 = otherHero.uid;
        if (Math.abs(ohc - cc) <= 1 && Math.abs(ohr - cr) <= 1 && !hitSet.has(key2)) {
          hitSet.add(key2);
          otherHero.hp -= dmg;
          hit++;
          if (otherHero.hp <= 0) handleHeroDeath(state, otherHero, gameData);
        }
      }

      // 弹过一次墙之后，如果飞回到英雄身边就停止
      if (bounced && Math.abs(cc - hc) <= 1 && Math.abs(cr - hr) <= 1) {
        break;
      }

      // 飞出边界也停止
      if (cc < 0 || cc >= state.cols || cr < 0 || cr >= state.rows) break;
    }

    addFloatingText(state, hc, hr, `🪃${hit}敌` + (hitWalls.length > 0 ? `💥墙` : ''), 0xff9800);
    return null;
  }

  // 加特林特殊处理：无CD，按住可扫射鼠标方向
  if (weapon && weapon.id === 'gatling_gun') {
    if (targetCol === undefined || targetRow === undefined) return null;
    const dmg = weapon.activeDamage ?? 20;
    const hc = Math.round(hero.col);
    const hr = Math.round(hero.row);
    let hit = 0;
    for (const enemy of state.enemies) {
      const dist = Math.abs(enemy.col - targetCol) + Math.abs(enemy.row - targetRow);
      if (dist <= 2) {
        enemy.hp -= dmg;
        hit++;
        if (enemy.hp <= 0) handleEnemyDeath(state, enemy, gameData);
      }
    }
    if (hit > 0) addFloatingText(state, hc, hr, `🔫${hit}`, 0xff9800);
    return null; // 无 CD
  }

  if (!weapon || !weapon.activeSkill) return '无主动技能';

  const cdKey = `${hero.uid}_${weapon.id}`;
  const cdRemaining = state.activeCooldowns[cdKey] ?? 0;
  if (cdRemaining > 0) return `冷却中 ${Math.ceil(cdRemaining / 1000)}秒`;

  switch (weapon.activeSkill) {
    case 'grenade': {
      const range = weapon.activeRange ?? 1;
      const dmg = weapon.activeDamage ?? 100;
      const hc = Math.round(hero.col);
      const hr = Math.round(hero.row);
      let hit = 0;
      for (const enemy of state.enemies) {
        const dist = Math.abs(enemy.col - hc) + Math.abs(enemy.row - hr);
        if (dist <= range) {
          enemy.hp -= dmg;
          hit++;
          if (enemy.hp <= 0) handleEnemyDeath(state, enemy, gameData);
        }
      }
      addFloatingText(state, hc, hr, `💥${hit}敌`, 0xff9800);
      break;
    }
    case 'rocket': {
      const dmg = weapon.activeDamage ?? 500;
      const hc = Math.round(hero.col);
      const hr = Math.round(hero.row);
      let hit = 0;
      for (const enemy of state.enemies) {
        if (enemy.row === hr && enemy.col > hc && enemy.col <= hc + (weapon.activeRange ?? 7)) {
          enemy.hp -= dmg;
          hit++;
          if (enemy.hp <= 0) handleEnemyDeath(state, enemy, gameData);
        }
      }
      addFloatingText(state, hc, hr, `🚀${hit}敌`, 0xff9800);
      break;
    }
    case 'heal': {
      const ratio = weapon.specialValue ?? 0.25;
      hero.hp = Math.min(hero.maxHp, hero.hp + Math.floor(hero.maxHp * ratio));
      addFloatingText(state, hero.col, hero.row, '+HP', 0x6abf69);
      break;
    }
    case 'smoke': {
      addFloatingText(state, hero.col, hero.row, '💨', 0xaaaaaa);
      break;
    }
    case 'mine': {
      addFloatingText(state, hero.col, hero.row, '💣放置!', 0xff9800);
      break;
    }
    case 'freeze_all': {
      for (const enemy of state.enemies) {
        enemy.statuses.push({ type: 'frozen', remainingMs: 5000, value: 0 });
      }
      addFloatingText(state, hero.col, hero.row, '❄全冻!', 0x42a5f5);
      break;
    }
    case 'nuke': {
      for (const enemy of state.enemies) {
        enemy.hp = 1;
      }
      for (const h of state.heroes) {
        h.hp = Math.max(1, Math.min(h.hp, 1));
      }
      hero.hp = 1;
      addFloatingText(state, hero.col, hero.row, '☢️核爆!!', 0xff0000);
      break;
    }
  }

  if (weapon.activeCooldownMs) {
    state.activeCooldowns[cdKey] = weapon.activeCooldownMs;
  }
  return null;
}

// 英雄移动到目标
export function moveMazeHero(state: MazeState, heroUid: string, targetCol: number, targetRow: number): void {
  const hero = state.heroes.find((h) => h.uid === heroUid);
  if (!hero || hero.lives <= 0 || state.phase !== 'playing') return;

  const path = findPath(state.maze, Math.round(hero.col), Math.round(hero.row), targetCol, targetRow);
  if (path.length > 1) {
    path.shift(); // 移除起点
    hero.movePath = path;
    hero.moveTimer = 0;
  }
}

// 尝试在锻造台合成
export function tryForge(state: MazeState, hero: MazeHeroUnit, gameData: GameData): string | null {
  const dist = distance(hero.col, hero.row, state.forgePos?.col ?? -1, state.forgePos?.row ?? -1);
  if (dist > 1 || !state.forgePos) return '离锻造台太远';

  if (!hero.weaponId) return '没有武器可合成';

  const weapon = gameData.weapons[hero.weaponId];
  if (!weapon) return '无效武器';

  // 需要两把同品质武器 → 找背包中是否有同品质的
  // 简化：把当前武器升一级（80%成功）
  const qualities: string[] = ['white', 'green', 'blue', 'pink', 'purple', 'red', 'gold'];
  const currentIdx = qualities.indexOf(weapon.quality);
  if (currentIdx >= qualities.length - 1) return '已是最高品质';

  const roll = Math.random();
  if (roll < 0.80) {
    // 成功
    const nextQuality = qualities[currentIdx + 1]!;
    const pool = Object.values(gameData.weapons).filter((w) => w.quality === nextQuality && w.type !== 'armor' && !w.enemyOnly);
    if (pool.length === 0) return '没有可升级的武器';
    const newWeapon = pool[Math.floor(Math.random() * pool.length)]!;
    hero.weaponId = newWeapon.id;
    const stats = getMazeHeroStats(hero, gameData);
    hero.attackDamage = stats.attackDamage;
    hero.attackRange = stats.attackRange;
    hero.attackIntervalMs = stats.attackIntervalMs;
    hero.maxHp = stats.maxHp;
    hero.hp = Math.min(hero.hp, stats.maxHp);
    hero.speed = stats.speed;
    return `合成成功! ${newWeapon.emoji}${newWeapon.name}`;
  } else if (roll < 0.95) {
    // 失败但保留
    return '合成失败...武器保留';
  } else {
    // 爆掉
    hero.weaponId = null;
    const stats = getMazeHeroStats(hero, gameData);
    hero.attackDamage = stats.attackDamage;
    hero.attackRange = stats.attackRange;
    hero.attackIntervalMs = stats.attackIntervalMs;
    hero.maxHp = stats.maxHp;
    hero.speed = stats.speed;
    return '💥武器爆掉了!';
  }
}
