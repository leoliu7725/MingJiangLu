import type { ParkourState, ParkourCell } from '../core/types.ts';

const GRAVITY = 0.5;
const JUMP_FORCE = -10;
const MOVE_SPEED = 5;

export function createParkourMapOrig(): ParkourCell[][] {
  const COLS = 50; const ROWS = 50;
  const map: ParkourCell[][] = [];
  for (let r = 0; r < ROWS; r++) { const row: ParkourCell[] = []; for (let c = 0; c < COLS; c++) row.push({ type: 'air' }); map.push(row); }

  // === 第一层 y=8 向右20格（屏幕顶部）===
  for (let c = 0; c < 20; c++) map[8]![c] = { type: 'ground' };
  map[8]![0] = { type: 'flag_start' };
  map[8]![4] = { type: 'spike' };
  map[8]![8] = { type: 'wall' };
  map[8]![12] = { type: 'enemy' };
  map[8]![16] = { type: 'spike' };
  map[8]![18] = { type: 'pit' }; map[8]![19] = { type: 'pit' };

  // === 第二层 y=18 向右（隔10行）===
  for (let c = 20; c <= 24; c++) map[18]![c] = { type: 'ground' };
  map[18]![25] = { type: 'spike' };
  map[18]![28] = { type: 'enemy' };
  map[18]![30] = { type: 'health_pack' };
  for (let c = 31; c < 40; c++) map[18]![c] = { type: 'ground' };
  map[18]![34] = { type: 'spring' };
  map[18]![38] = { type: 'pit' }; map[18]![39] = { type: 'pit' };

  // === 第三层 y=28 向右（隔10行）===
  for (let c = 20; c <= 24; c++) map[28]![c] = { type: 'ground' };
  map[28]![25] = { type: 'wall' };
  map[28]![28] = { type: 'spike' };
  map[28]![30] = { type: 'health_pack' };
  for (let c = 31; c < 40; c++) map[28]![c] = { type: 'ground' };
  map[28]![34] = { type: 'enemy' };
  map[28]![38] = { type: 'pit' }; map[28]![39] = { type: 'pit' };

  // === 第四层 y=38 向右到奖杯 ===
  for (let c = 20; c <= 24; c++) map[38]![c] = { type: 'ground' };
  map[38]![25] = { type: 'spike' };
  map[38]![27] = { type: 'spring' };
  map[38]![29] = { type: 'health_pack' };
  for (let c = 30; c < 35; c++) map[38]![c] = { type: 'ground' };
  map[38]![31] = { type: 'flag_end' };
  map[38]![32] = { type: 'flag_end' };
  map[38]![33] = { type: 'flag_end' };

  return map;
}

export function createParkourState(heroId: string): ParkourState {
  return {
    phase: 'playing',
    player: { x: 1, y: 7.5, vx: 0, vy: 0, hp: 50, maxHp: 50, onGround: false, canDoubleJump: true, heroId },
    map: createParkourMapOrig(),
    cols: 50, rows: 50,
    cameraX: 0, cameraY: 0, elapsedMs: 0,
    leversPulled: [false, false, false],
    sideSpikeTriggered: false, sideSpikeTimer: 0,
  };
}

export function tickParkour(state: ParkourState, dtMs: number, keys: Set<string>): void {
  if (state.phase !== 'playing') return;

  const p = state.player;
  const dt = Math.min(dtMs / 16.67, 3);
  state.elapsedMs += dtMs;

  // 输入
  let moveX = 0;
  if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) moveX = 1;
  if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) moveX = -1;

  // 跳跃
  if (keys.has(' ') && p.onGround) {
    p.vy = JUMP_FORCE;
    p.onGround = false;
    p.canDoubleJump = true;
  } else if (keys.has(' ') && p.canDoubleJump && p.vy > 0) {
    p.vy = JUMP_FORCE * 1.2;
    p.canDoubleJump = false;
  }

  // 物理
  p.vy += GRAVITY * dt;

  // 水平移动：只有墙挡住才不能走，地面和空气可以走
  const newX = p.x + moveX * MOVE_SPEED * dt / 60;
  const nxFoot = Math.round(newX);
  const footR = Math.round(p.y);
  const wallAtFoot = state.map[footR]?.[nxFoot];
  const wallAtBody = state.map[footR - 1]?.[nxFoot];
  const blocked = (wallAtFoot?.type === 'wall') || (wallAtBody?.type === 'wall');
  if (!blocked) {
    p.x = newX;
  }

  // 垂直移动
  const newY = p.y + p.vy * dt / 60;
  const pc = Math.round(p.x);

  if (p.vy >= 0) {
    // 下落或站着：检查脚底
    const footRow = Math.round(newY);
    const cellBelow = state.map[footRow]?.[pc];
    if (cellBelow && (cellBelow.type === 'ground' || cellBelow.type === 'wall' || cellBelow.type === 'spring' || cellBelow.type === 'cloud')) {
      p.y = footRow - 0.01;
      p.vy = 0;
      p.onGround = true;
    } else {
      p.y = newY;
      p.onGround = false;
    }
  } else {
    // 上升：检查头顶
    const headRow = Math.floor(newY - 0.6);
    const cellAbove = state.map[headRow]?.[pc];
    if (cellAbove && (cellAbove.type === 'ground' || cellAbove.type === 'wall')) {
      p.y = headRow + 1.61;
      p.vy = 0;
    } else {
      p.y = newY;
      p.onGround = false;
    }
  }

  // 检查脚底的格（用 floor，必须真实踩到才算）
  const groundR = Math.round(p.y);
  const groundC = Math.floor(p.x);
  const footCell = state.map[groundR]?.[groundC];
  if (footCell) {
    switch (footCell.type) {
      case 'spike': case 'water': case 'poison_star':
        p.hp = 0; break;
      case 'spring':
        p.vy = JUMP_FORCE * 1.5; p.onGround = false; p.y -= 0.1; break;
      case 'flag_end':
        state.phase = 'victory'; break;
      case 'enemy':
        p.hp -= 25;
        state.map[groundR]![groundC] = { type: 'ground' };
        break;
      case 'lever': {
        const lc = groundC;
        if (!state.leversPulled[lc === 5 ? 0 : lc === 7 ? 1 : 2]) {
          const idx = lc === 5 ? 0 : lc === 7 ? 1 : 2;
          state.leversPulled[idx] = true;
          if (footCell.leverCorrect) {
            for (let r = 3; r <= 4; r++)
              for (let c = 4; c <= 10; c++)
                state.map[r]![c] = { type: 'air' };
          } else {
            p.hp = 0;
          }
        }
        break;
      }
      case 'side_spike':
        p.hp = 0;
        break;
      case 'lava':
        p.hp = 0;
        break;
      case 'health_pack':
        p.hp = p.maxHp;
        state.map[groundR]![groundC] = { type: 'ground' }; // 吃掉后变地面
        break;
    }
  }

  // 边界
  if (p.y > state.rows + 2 || p.x < -2 || p.x > state.cols + 2) p.hp = 0;
  if (p.hp <= 0) state.phase = 'defeat';

  // 相机
  state.cameraX = Math.max(0, Math.min(p.x - 10, state.cols - 20));
  state.cameraY = Math.max(0, p.y - 5);
}

export const DEMO_KEYFRAMES: { keys: string[]; duration: number }[] = [
  // === 第一层 y=10 向右 ===
  { keys: ['d'], duration: 800 },       // 安全走前 8 格
  { keys: ['d', ' '], duration: 500 },  // 跳刺(x=8)
  { keys: ['d'], duration: 400 },
  { keys: ['d', ' '], duration: 500 },  // 跳坑(x=12-13)
  { keys: ['d'], duration: 400 },
  { keys: ['d', ' '], duration: 500 },  // 跳敌人(x=17)
  { keys: ['d'], duration: 400 },
  { keys: ['d', ' '], duration: 500 },  // 跳刺(x=21)
  { keys: ['d'], duration: 400 },
  { keys: ['d', ' '], duration: 500 },  // 跳2格悬崖(x=25-26)
  { keys: ['d'], duration: 500 },       // 走到 x=30 掉层
  // === 第二层 y=7 向右 ===
  { keys: ['d'], duration: 500 },       // 安全起步
  { keys: ['d', ' '], duration: 500 },  // 跳刺(33)
  { keys: ['d'], duration: 500 },
  { keys: ['d', ' '], duration: 500 },  // 跳敌人(38)
  { keys: ['d'], duration: 500 },
  { keys: ['d', ' '], duration: 500 },  // 跳坑(48-49)
  { keys: ['d'], duration: 400 },
  { keys: ['d'], duration: 500 },       // 踩弹簧(53)
  { keys: ['d', ' '], duration: 500 },  // 跳2格悬崖(x=55-56)
  { keys: ['d'], duration: 500 },       // 走到 x=69 掉层
  // === 第三层 y=4 向左 ===
  { keys: ['a'], duration: 500 },       // 安全起步
  { keys: ['a', ' '], duration: 500 },  // 跳刺(55)
  { keys: ['a'], duration: 500 },
  { keys: ['a', ' '], duration: 500 },  // 跳敌人(48)
  { keys: ['a'], duration: 400 },
  { keys: ['a', ' '], duration: 500 },  // 跳刺(44)
  { keys: ['a'], duration: 400 },
  { keys: ['a', ' '], duration: 500 },  // 跳2格悬崖(x=40-41)
  // === 第四层 y=1 向左到终点 ===
  { keys: ['a'], duration: 500 },       // 安全起步
  { keys: ['a'], duration: 2000 },      // 走到终点(46-44)
];
