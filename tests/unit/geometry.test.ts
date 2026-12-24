import { describe, expect, it } from 'vitest';
import {
  HEAD_SLOT,
  drag,
  eyeTilt,
  fallbackPlacement,
  fitSize,
  headEllipse,
  initialPlacement,
  mapPoint,
  setRotation,
  setZoom,
} from '../../src/domain/geometry';

const face = { x: 100, y: 200, width: 200, height: 200 };

describe('headEllipse(依臉部框算橢圓裁切)', () => {
  it('中心在臉框中心上方，比臉框大(含額頭、頭髮、下巴)', () => {
    const e = headEllipse(face);
    expect(e.cx).toBe(200);
    expect(e.cy).toBeLessThan(300);
    expect(e.rx * 2).toBeGreaterThan(face.width);
    expect(e.ry * 2).toBeGreaterThan(face.height);
    expect(e.cy - e.ry).toBeLessThan(face.y); // 往上包含額頭
    expect(e.cy + e.ry).toBeGreaterThanOrEqual(face.y + face.height); // 包含下巴
  });
});

describe('eyeTilt(兩眼傾斜角)', () => {
  it('水平時為 0,與點的順序無關', () => {
    expect(eyeTilt({ x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(0);
    expect(eyeTilt({ x: 10, y: 0 }, { x: 0, y: 0 })).toBeCloseTo(0);
  });
  it('右邊的眼睛較低 → 正角度(順時針)', () => {
    expect(eyeTilt({ x: 0, y: 0 }, { x: 10, y: 10 })).toBeCloseTo(Math.PI / 4);
    expect(eyeTilt({ x: 10, y: 10 }, { x: 0, y: 0 })).toBeCloseTo(Math.PI / 4);
  });
});

describe('initialPlacement / mapPoint', () => {
  it('臉的橢圓中心對到頭部位置中心，並填滿頭部位置', () => {
    const e = headEllipse(face);
    const p = initialPlacement(e, 0);
    const c = mapPoint(p, { x: e.cx, y: e.cy });
    expect(c.x).toBeCloseTo(HEAD_SLOT.cx);
    expect(c.y).toBeCloseTo(HEAD_SLOT.cy);
    // 橢圓上緣、左緣在畫面上至少碰到頭部位置的邊(填滿，不留空)
    expect(HEAD_SLOT.cy - mapPoint(p, { x: e.cx, y: e.cy - e.ry }).y).toBeGreaterThanOrEqual(HEAD_SLOT.ry - 1e-6);
    expect(HEAD_SLOT.cx - mapPoint(p, { x: e.cx - e.rx, y: e.cy }).x).toBeGreaterThanOrEqual(HEAD_SLOT.rx - 1e-6);
  });

  it('頭歪了會自動轉正：兩眼映射後同高', () => {
    const tilt = Math.PI / 12;
    const e = headEllipse(face);
    const p = initialPlacement(e, tilt);
    const l = { x: 150, y: 280 };
    const r = { x: 150 + 100 * Math.cos(tilt), y: 280 + 100 * Math.sin(tilt) };
    expect(mapPoint(p, l).y).toBeCloseTo(mapPoint(p, r).y);
  });

  it('自動轉正最多 ±45 度', () => {
    expect(initialPlacement(headEllipse(face), Math.PI / 2).rotation).toBeCloseTo(-Math.PI / 4);
  });
});

describe('拖曳、縮放、旋轉(FR-005)', () => {
  const base = { ...initialPlacement(headEllipse(face), 0), rotation: 0.3 };

  it('拖曳後，原本在中心的點跟著手指移動同樣距離', () => {
    const before = mapPoint(base, { x: base.cx, y: base.cy });
    const moved = drag(base, 25, -40);
    const after = mapPoint(moved, { x: base.cx, y: base.cy });
    expect(after.x - before.x).toBeCloseTo(25);
    expect(after.y - before.y).toBeCloseTo(-40);
  });

  it('縮放限制在 0.3~3 倍', () => {
    expect(setZoom(base, 5).zoom).toBe(3);
    expect(setZoom(base, 0.1).zoom).toBe(0.3);
    expect(setZoom(base, 1.5).zoom).toBe(1.5);
  });

  it('旋轉限制在 ±45 度', () => {
    expect(setRotation(base, 1).rotation).toBeCloseTo(Math.PI / 4);
    expect(setRotation(base, -1).rotation).toBeCloseTo(-Math.PI / 4);
  });

  it('找不到臉：照片中央當作臉，縮放 1、不旋轉', () => {
    const p = fallbackPlacement(1000, 800);
    expect(p.cx).toBe(500);
    expect(p.cy).toBe(400);
    expect(p.zoom).toBe(1);
    expect(p.rotation).toBe(0);
  });
});

describe('fitSize(照片縮到長邊 1,600px)', () => {
  it('大圖等比例縮小，小圖不放大', () => {
    expect(fitSize(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitSize(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
    expect(fitSize(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});
