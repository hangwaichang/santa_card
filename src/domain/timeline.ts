// 動畫時間軸(純函式)。所有週期都能整除 LOOP_MS,所以循環和錄影的頭尾接得起來。

export const CANVAS_W = 720;
export const CANVAS_H = 1280;
export const LOOP_MS = 7000;
/** 祝福文字開始逐字出現的時間 */
export const TYPE_START_MS = 900;
/** 每個字的間隔 */
export const MS_PER_CHAR = 70;

export interface FrameState {
  /** 揮手的手臂角度(弧度) */
  waveAngle: number;
  /** 大頭左右晃動角度(弧度) */
  headSway: number;
  /** 身體上下彈跳(像素) */
  bounce: number;
  /** 祝福文字顯示到第幾個字 */
  visibleChars: number;
  /** 標題與文字的透明度(開頭淡入、結尾淡出) */
  textAlpha: number;
  /** 一輪內的時間(毫秒) */
  t: number;
}

const wave = (t: number, period: number) => Math.sin((2 * Math.PI * t) / period);

export function frameState(time: number, totalChars: number): FrameState {
  const t = ((time % LOOP_MS) + LOOP_MS) % LOOP_MS;
  const typed = Math.floor((t - TYPE_START_MS) / MS_PER_CHAR);
  let textAlpha = 1;
  if (t < 400) textAlpha = t / 400;
  else if (t > LOOP_MS - 500) textAlpha = (LOOP_MS - t) / 500;
  return {
    waveAngle: -0.45 + 0.4 * wave(t, 1000),
    headSway: 0.09 * wave(t, 1750),
    bounce: 5 * wave(t, 875),
    visibleChars: Math.max(0, Math.min(totalChars, typed)),
    textAlpha,
    t,
  };
}

export interface Flake {
  x0: number;
  y0: number;
  r: number;
  /** 一輪內落下幾個畫面高 */
  k: number;
  /** 一輪內左右擺幾次 */
  m: number;
  phase: number;
  amp: number;
  alpha: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeSnow(seed: number, count: number): Flake[] {
  const rnd = mulberry32(seed);
  return Array.from({ length: count }, () => {
    const r = 2 + rnd() * 5;
    return {
      x0: rnd() * CANVAS_W,
      y0: rnd() * CANVAS_H,
      r,
      k: r > 5 ? 2 : 1, // 大雪花(近)落得快
      m: 1 + Math.floor(rnd() * 2),
      phase: rnd() * Math.PI * 2,
      amp: 8 + rnd() * 18,
      alpha: 0.5 + rnd() * 0.5,
    };
  });
}

export function snowAt(f: Flake, time: number): { x: number; y: number } {
  const u = time / LOOP_MS;
  return {
    x: f.x0 + f.amp * Math.sin(2 * Math.PI * f.m * u + f.phase),
    y: (((f.y0 + f.k * CANVAS_H * u) % CANVAS_H) + CANVAS_H) % CANVAS_H,
  };
}
