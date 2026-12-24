// 裁切與擺放的純計算(plan.md「裁切橢圓」「擺放」)。畫布座標固定 720×1280。

export interface Point {
  x: number;
  y: number;
}
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Ellipse {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/** 聖誕老公公身上放大頭的位置(畫布座標) */
export const HEAD_SLOT: Ellipse = { cx: 360, cy: 420, rx: 118, ry: 148 };

export const ZOOM_MIN = 0.3;
export const ZOOM_MAX = 3;
export const ROTATION_MAX = Math.PI / 4;

/**
 * 照片怎麼放進頭部位置：照片上的點 (cx, cy) 對到 HEAD_SLOT 中心，
 * 先旋轉 rotation(弧度，順時針為正),再放大 baseScale × zoom 倍。
 */
export interface Placement {
  cx: number;
  cy: number;
  baseScale: number;
  zoom: number;
  rotation: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** BlazeFace 的框大約是眉毛到下巴；往上、往外擴大，包含額頭、部分頭髮與下巴 */
export function headEllipse(face: Box): Ellipse {
  return {
    cx: face.x + face.width / 2,
    cy: face.y + face.height / 2 - face.height * 0.12,
    rx: face.width * 0.62,
    ry: face.height * 0.9,
  };
}

/** 兩眼連線的傾斜角(弧度，順時針為正);依 x 排序，不依偵測結果的左右順序 */
export function eyeTilt(a: Point, b: Point): number {
  const [l, r] = a.x <= b.x ? [a, b] : [b, a];
  return Math.atan2(r.y - l.y, r.x - l.x);
}

/** 讓臉的橢圓填滿頭部位置，並把頭轉正 */
export function initialPlacement(e: Ellipse, tilt: number, slot: Ellipse = HEAD_SLOT): Placement {
  return {
    cx: e.cx,
    cy: e.cy,
    baseScale: Math.max(slot.rx / e.rx, slot.ry / e.ry),
    zoom: 1,
    rotation: clamp(-tilt, -ROTATION_MAX, ROTATION_MAX) + 0, // +0 把 -0 變成 0
  };
}

/** 找不到臉：把照片中央當作臉(FR-004) */
export function fallbackPlacement(width: number, height: number): Placement {
  const m = Math.min(width, height);
  return initialPlacement({ cx: width / 2, cy: height / 2, rx: m * 0.3, ry: m * 0.38 }, 0);
}

/** 照片上的點 → 畫布座標 */
export function mapPoint(p: Placement, pt: Point, slot: Ellipse = HEAD_SLOT): Point {
  const s = p.baseScale * p.zoom;
  const x = (pt.x - p.cx) * s;
  const y = (pt.y - p.cy) * s;
  const cos = Math.cos(p.rotation);
  const sin = Math.sin(p.rotation);
  return { x: slot.cx + x * cos - y * sin, y: slot.cy + x * sin + y * cos };
}

/** 在畫布上拖曳 (mx, my) 像素：照片跟著手指移動 */
export function drag(p: Placement, mx: number, my: number): Placement {
  const s = p.baseScale * p.zoom;
  const cos = Math.cos(p.rotation);
  const sin = Math.sin(p.rotation);
  // 把畫布位移反旋轉、反縮放回照片座標
  const ux = (mx * cos + my * sin) / s;
  const uy = (-mx * sin + my * cos) / s;
  return { ...p, cx: p.cx - ux, cy: p.cy - uy };
}

export function setZoom(p: Placement, zoom: number): Placement {
  return { ...p, zoom: clamp(zoom, ZOOM_MIN, ZOOM_MAX) };
}

export function setRotation(p: Placement, rotation: number): Placement {
  return { ...p, rotation: clamp(rotation, -ROTATION_MAX, ROTATION_MAX) };
}

/** 等比例縮到長邊不超過 max(不放大) */
export function fitSize(width: number, height: number, max: number): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * k), height: Math.round(height * k) };
}
