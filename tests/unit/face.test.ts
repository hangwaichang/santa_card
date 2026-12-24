import { describe, expect, it } from 'vitest';
import { pickLargestFace } from '../../src/services/face-detector';

describe('pickLargestFace(多張臉用最大的那張)', () => {
  it('選面積最大的，並把正規化的眼睛座標換成像素', () => {
    const r = pickLargestFace(
      [
        { boundingBox: { originX: 0, originY: 0, width: 50, height: 50 }, keypoints: [], categories: [{ score: 0.9 }] },
        {
          boundingBox: { originX: 100, originY: 100, width: 200, height: 220 },
          keypoints: [
            { x: 0.3, y: 0.4 },
            { x: 0.5, y: 0.4 },
          ],
          categories: [{ score: 0.8 }],
        },
      ],
      1000,
      500,
    );
    expect(r?.box).toEqual({ x: 100, y: 100, width: 200, height: 220 });
    expect(r?.eyes).toEqual([
      { x: 300, y: 200 },
      { x: 500, y: 200 },
    ]);
  });
  it('沒有臉回傳 null', () => {
    expect(pickLargestFace([], 100, 100)).toBeNull();
  });
});
