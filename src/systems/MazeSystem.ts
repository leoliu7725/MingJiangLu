import type {
  GameData, MazeState, MazeCell, MazeHeroUnit, MazeEnemyUnit,
  MazeItem, EnemyBehavior, WeaponDef,
} from '../core/types.ts';
import {
  MAZE_COLS, MAZE_ROWS, MAZE_CELL, MAZE_HERO_MAX_LIVES,
  MAZE_HERO_SPEED, MAZE_ENEMY_SPEED, MAZE_AIRDROP_INTERVAL_MS,
  MAZE_RESPAWN_INVINCIBLE_MS, MAZE_ATTACK_RANGE,
} from '../core/constants.ts';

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

  // 从(1,1)开始挖，保证迷宫有墙边框
  const startC = 1;
  const startR = 1;
  maze[startR]![startC]!.type = 'path';

  const stack: { c: number; r: number }[] = [{ c: startC, r: startR }];
  const directions = [
    { dc: 0, dr: -2 }, { dc: 2, dr: 0 },
    { dc: 0, dr: 2 }, { dc: -2, dr: 0 },
  ];

  while (stack.length > 0) {
    const current = stack[stack.length - 1]!;
    const neighbors = shuffle(
      directions
        .map((d) => ({ c: current.c + d.dc, r: current.r + d.dr }))
        .filter((n) => n.c > 0 && n.c < cols - 1 && n.r > 0 && n.r < rows - 1 && maze[n.r]![n.c]!.type === 'wall'),
    );

    if (neighbors.length === 0) {
      stack.pop();
    } else {
      const next = neighbors[0]!;
      // 打通当前格和下一格之间的墙
      const midC = current.c + (next.c - current.c) / 2;
      const midR = current.r + (next.r - current.r) / 2;
      maze[next.r]![next.c]!.type = 'path';
      maze[midR]![midC]!.type = 'path';
      stack.push(next);
    }
  }

  // 在迷宫中间区域创建几个"房间"（开阔区域）
  const rooms = [
    { c: Math.floor(cols / 4), r: Math.floor(rows / 3), w: 3, h: 2 },
    { c: Math.floor(cols * 3 / 4) - 2, r: Math.floor(rows / 3), w: 3, h: 2 },
    { c: Math.floor(cols / 2) - 1, r: Math.floor(rows / 2) - 1, w: 3, h: 3 },
    { c: Math.floor(cols / 4), r: Math.floor(rows * 2 / 3), w: 3, h: 2 },
    { c: Math.floor(cols * 3 / 4) - 2, r: Math.floor(rows * 2 / 3), w: 3, h: 2 },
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
  for (let i = 0; i < Math.floor(cols * rows * 0.04); i++) {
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

  const weapon = getWeapon(hero.weaponId, gameData);
  const armor = getWeapon(hero.armorId, gameData);

  for (const item of [weapon, armor]) {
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
  }

  return { attackDamage: Math.max(1, atk), attackRange: range, attackIntervalMs: Math.max(100, interval), maxHp: hp, speed, critChance, critMult, aoeRange, lifesteal, reflectRatio };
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
    lootWeapons: [],
    lootArmors: [],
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

  // 创建英雄
  for (let i = 0; i < Math.min(heroIds.length, 2); i++) {
    const heroId = heroIds[i]!;
    const heroDef = gameData.heroes[heroId];
    if (!heroDef) continue;
    const spawn = state.playerSpawns[i]!;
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
      movePath: [],
      moveTimer: 0,
      invincibleUntilMs: 0,
      invisibleUntilMs: 0,
    });
  }

  // 创建敌军
  const enemyTypes = Object.keys(gameData.enemies).filter((id) => {
    const e = gameData.enemies[id]!;
    return e.maxHp < 500 && e.maxHp > 20;
  });
  if (enemyTypes.length === 0) enemyTypes.push(...Object.keys(gameData.enemies).slice(0, 5));

  const behaviors: EnemyBehavior[] = ['hunt', 'camp', 'loot', 'ambush'];
  const enemyCount = 4;
  for (let i = 0; i < enemyCount; i++) {
    const spawn = state.enemySpawns[i % 2]!;
    const enemyId = enemyTypes[Math.floor(Math.random() * enemyTypes.length)]!;
    const enemyDef = gameData.enemies[enemyId]!;

    state.enemies.push({
      uid: `enemy_${uid()}`,
      defId: enemyId,
      col: spawn.col + (Math.random() - 0.5) * 2,
      row: spawn.row + (Math.random() - 0.5) * 2,
      hp: enemyDef.maxHp,
      maxHp: enemyDef.maxHp,
      attackDamage: enemyDef.damage,
      attackRange: 1 + (i < 2 ? 1 : 0), // 前2个是远程
      attackIntervalMs: 1200,
      attackLeftMs: Math.random() * 600,
      speed: MAZE_ENEMY_SPEED * (0.8 + Math.random() * 0.4),
      behavior: behaviors[i]!,
      movePath: [],
      moveTimer: 0,
      targetHeroUid: null,
      campTarget: null,
    });
  }

  return state;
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

  for (const item of state.items) {
    if (item.pickedUp) continue;
    if (item.col === hc && item.row === hr) {
      item.pickedUp = true;

      switch (item.type) {
        case 'supply_crate':
        case 'airdrop': {
          const table = item.type === 'airdrop'
            ? [{ quality: 'blue', chance: 0.50 }, { quality: 'purple', chance: 0.30 }, { quality: 'orange', chance: 0.15 }, { quality: 'gold', chance: 0.05 }]
            : [{ quality: 'brown', chance: 0.40 }, { quality: 'white', chance: 0.30 }, { quality: 'green', chance: 0.15 }, { quality: 'blue', chance: 0.08 }, { quality: 'purple', chance: 0.04 }, { quality: 'orange', chance: 0.02 }, { quality: 'gold', chance: 0.01 }];
          const roll = Math.random();
          let cum = 0;
          let quality = 'white';
          for (const entry of table) {
            cum += entry.chance;
            if (roll <= cum) { quality = entry.quality; break; }
          }
          // 从武器池中随机抽一个对应品质的
          const pool = Object.values(gameData.weapons).filter((w) => w.quality === quality && w.type !== 'armor');
          const armorPool = Object.values(gameData.weapons).filter((w) => w.quality === quality && w.type === 'armor');
          if (pool.length > 0 && Math.random() < 0.7) {
            const weapon = pool[Math.floor(Math.random() * pool.length)]!;
            item.weaponId = weapon.id;
            addFloatingText(state, item.col, item.row, `${weapon.emoji}${weapon.name}`, 0xffd700);
          } else if (armorPool.length > 0) {
            const armor = armorPool[Math.floor(Math.random() * armorPool.length)]!;
            item.armorId = armor.id;
            addFloatingText(state, item.col, item.row, `${armor.emoji}${armor.name}`, 0xffd700);
          } else {
            addFloatingText(state, item.col, item.row, `💰铜钱`, 0xc9a227);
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

      // 把武器/防具自动装备到英雄身上
      if (item.weaponId && !item.pickedUp === false) {
        if (hero.weaponId) {
          // 旧武器掉在地上
          const oldWeapon = gameData.weapons[hero.weaponId];
          if (oldWeapon) {
            addFloatingText(state, item.col, item.row, `卸下${oldWeapon.emoji}`, 0xaaaaaa);
          }
        }
        hero.weaponId = item.weaponId;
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
        if (hero.armorId) {
          const oldArmor = gameData.weapons[hero.armorId];
          if (oldArmor) {
            addFloatingText(state, item.col, item.row, `卸下${oldArmor.emoji}`, 0xaaaaaa);
          }
        }
        hero.armorId = item.armorId;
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
}

// 更新敌人AI
function updateEnemyAI(state: MazeState, enemy: MazeEnemyUnit): void {
  const ec = Math.round(enemy.col);
  const er = Math.round(enemy.row);

  switch (enemy.behavior) {
    case 'hunt': {
      // 找最近的英雄
      let bestHero: MazeHeroUnit | null = null;
      let bestDist = Infinity;
      for (const hero of state.heroes) {
        if (hero.lives <= 0) continue;
        const d = distance(ec, er, hero.col, hero.row);
        if (d < bestDist) { bestDist = d; bestHero = hero; }
      }
      if (bestHero) {
        enemy.targetHeroUid = bestHero.uid;
        enemy.movePath = findPath(state.maze, ec, er, Math.round(bestHero.col), Math.round(bestHero.row));
      }
      break;
    }
    case 'camp': {
      // 蹲守最近的玩家重生点
      if (!enemy.campTarget) {
        const spawn = state.playerSpawns[Math.floor(Math.random() * state.playerSpawns.length)]!;
        enemy.campTarget = { col: spawn.col, row: spawn.row };
      }
      // 如果附近有英雄，攻击
      let nearHero = false;
      for (const hero of state.heroes) {
        if (hero.lives <= 0) continue;
        if (distance(ec, er, hero.col, hero.row) < 5) {
          nearHero = true;
          enemy.targetHeroUid = hero.uid;
          enemy.movePath = findPath(state.maze, ec, er, Math.round(hero.col), Math.round(hero.row));
          break;
        }
      }
      if (!nearHero && enemy.campTarget) {
        enemy.movePath = findPath(state.maze, ec, er, enemy.campTarget.col, enemy.campTarget.row);
        // 到达后停留
        if (enemy.movePath.length === 0 && distance(ec, er, enemy.campTarget.col, enemy.campTarget.row) < 1) {
          enemy.movePath = [];
        }
      }
      break;
    }
    case 'loot': {
      // 去最近的未拾取物资箱
      let bestItem: MazeItem | null = null;
      let bestDist = Infinity;
      for (const item of state.items) {
        if (item.pickedUp) continue;
        const d = distance(ec, er, item.col, item.row);
        if (d < bestDist) { bestDist = d; bestItem = item; }
      }
      if (bestItem) {
        enemy.movePath = findPath(state.maze, ec, er, bestItem.col, bestItem.row);
      }
      // 如果英雄靠太近，转成hunt
      for (const hero of state.heroes) {
        if (hero.lives <= 0) continue;
        if (distance(ec, er, hero.col, hero.row) < 3) {
          enemy.behavior = 'hunt';
          break;
        }
      }
      break;
    }
    case 'ambush': {
      // 在狭窄通道等待
      if (enemy.movePath.length === 0) {
        // 找附近英雄
        for (const hero of state.heroes) {
          if (hero.lives <= 0) continue;
          if (distance(ec, er, hero.col, hero.row) < 4) {
            enemy.targetHeroUid = hero.uid;
            enemy.movePath = findPath(state.maze, ec, er, Math.round(hero.col), Math.round(hero.row));
            break;
          }
        }
      }
      break;
    }
  }
}

// 处理英雄死亡和重生
function handleHeroDeath(state: MazeState, hero: MazeHeroUnit, gameData: GameData): void {
  hero.lives--;
  addFloatingText(state, hero.col, hero.row, `💀-1命(${hero.lives}剩)`, 0xff5252);

  if (hero.lives <= 0) {
    // 检查是否所有英雄都死了
    const allDead = state.heroes.every((h) => h.lives <= 0);
    if (allDead) {
      state.phase = 'defeat';
      return;
    }
  } else {
    // 在重生点复活
    const spawnIdx = state.heroes.indexOf(hero);
    const spawn = state.playerSpawns[spawnIdx % state.playerSpawns.length]!;
    hero.col = spawn.col;
    hero.row = spawn.row;
    hero.hp = hero.maxHp;
    hero.invincibleUntilMs = state.elapsedMs + MAZE_RESPAWN_INVINCIBLE_MS;
    hero.movePath = [];
    hero.weaponId = null;
    hero.armorId = null;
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
}

// 处理敌人死亡
function handleEnemyDeath(state: MazeState, enemy: MazeEnemyUnit, gameData: GameData): void {
  addFloatingText(state, enemy.col, enemy.row, '💀击杀!', 0xff9800);
  // 从敌人列表中移除
  const idx = state.enemies.indexOf(enemy);
  if (idx >= 0) state.enemies.splice(idx, 1);

  // 重新生成一个敌人
  const allEnemyIds = Object.keys(gameData.enemies);
  const simpleEnemyIds = allEnemyIds.filter((id) => {
    const e = gameData.enemies[id]!;
    return e.maxHp < 500 && e.maxHp > 20 && !e.mechanic;
  });
  const pool = simpleEnemyIds.length > 0 ? simpleEnemyIds : allEnemyIds.slice(0, 5);
  const enemyId = pool[Math.floor(Math.random() * pool.length)]!;
  const enemyDef = gameData.enemies[enemyId]!;
  const spawn = state.enemySpawns[Math.floor(Math.random() * state.enemySpawns.length)]!;
  const behaviors: EnemyBehavior[] = ['hunt', 'camp', 'loot', 'ambush'];

  state.enemies.push({
    uid: `enemy_${state.nextUid++}`,
    defId: enemyId,
    col: spawn.col + (Math.random() - 0.5) * 2,
    row: spawn.row + (Math.random() - 0.5) * 2,
    hp: enemyDef.maxHp,
    maxHp: enemyDef.maxHp,
    attackDamage: enemyDef.damage,
    attackRange: Math.random() < 0.3 ? 2 : 1,
    attackIntervalMs: 1000 + Math.random() * 800,
    attackLeftMs: Math.random() * 600,
    speed: MAZE_ENEMY_SPEED * (0.8 + Math.random() * 0.4),
    behavior: behaviors[Math.floor(Math.random() * behaviors.length)]!,
    movePath: [],
    moveTimer: 0,
    targetHeroUid: null,
    campTarget: null,
  });
}

export function tickMaze(state: MazeState, dtMs: number, gameData: GameData): void {
  if (state.phase !== 'playing') return;

  state.elapsedMs += dtMs;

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
      updateEnemyAI(state, enemy);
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

  // 战斗处理
  processMazeCombat(state, dtMs, gameData);

  // 检查胜利/失败条件
  if (state.heroes.every((h) => h.lives <= 0)) {
    state.phase = 'defeat';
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
      hero.attackLeftMs = stats.attackIntervalMs;

      // 暴击判定
      let dmg = stats.attackDamage;
      let isCrit = false;
      if (Math.random() < stats.critChance) {
        dmg = Math.floor(dmg * stats.critMult);
        isCrit = true;
      }

      const enemy = bestEnemy;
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
      enemy.attackLeftMs = enemy.attackIntervalMs;

      const hero = bestHero;
      if (hero.invincibleUntilMs > 0 && state.elapsedMs < hero.invincibleUntilMs) {
        continue; // 无敌
      }

      let dmg = enemy.attackDamage;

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
  const qualities: string[] = ['white', 'green', 'blue', 'purple', 'orange', 'gold'];
  const currentIdx = qualities.indexOf(weapon.quality);
  if (currentIdx >= qualities.length - 1) return '已是最高品质';

  const roll = Math.random();
  if (roll < 0.80) {
    // 成功
    const nextQuality = qualities[currentIdx + 1]!;
    const pool = Object.values(gameData.weapons).filter((w) => w.quality === nextQuality && w.type !== 'armor');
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
