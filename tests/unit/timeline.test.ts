import { describe, expect, it } from 'vitest';
import { CANVAS_H, LOOP_MS, TYPE_START_MS, frameState, makeSnow, snowAt } from '../../src/domain/timeline';

describe('frameState(動畫時間軸)', () => {
  it('一輪 7 秒；開頭與結尾的揮手、晃動相同(循環不跳動)', () => {
    expect(LOOP_MS).toBe(7000);
    const a = frameState(0, 10);
    const b = frameState(LOOP_MS, 10);
    expect(b.waveAngle).toBeCloseTo(a.waveAngle);
    expect(b.headSway).toBeCloseTo(a.headSway);
  });

  it('揮手與晃動會變化，幅度合理', () => {
    const angles = Array.from({ length: 70 }, (_, i) => frameState(i * 100, 10));
    const waves = angles.map((s) => s.waveAngle);
    const sways = angles.map((s) => s.headSway);
    expect(Math.max(...waves) - Math.min(...waves)).toBeGreaterThan(0.3);
    expect(Math.max(...sways.map(Math.abs))).toBeLessThan(0.2); // 晃動小於約 11 度
    expect(Math.max(...sways) - Math.min(...sways)).toBeGreaterThan(0.05);
  });

  it('文字逐字出現：開始前 0 字、中段部分、後段全部', () => {
    expect(frameState(0, 20).visibleChars).toBe(0);
    const mid = frameState(TYPE_START_MS + 500, 20).visibleChars;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(20);
    expect(frameState(5000, 20).visibleChars).toBe(20);
  });

  it('40 字的祝福語也能在結尾前打完', () => {
    expect(frameState(5200, 56).visibleChars).toBe(56); // 收件人 12 + 祝福語 40 + 標點
  });

  it('時間超過一輪時循環', () => {
    expect(frameState(LOOP_MS + 1234, 10)).toEqual(frameState(1234, 10));
  });
});

describe('雪花', () => {
  it('相同種子產生相同雪花', () => {
    expect(makeSnow(7, 50)).toEqual(makeSnow(7, 50));
    expect(makeSnow(7, 50)).not.toEqual(makeSnow(8, 50));
  });

  it('雪花往下飄，且一輪後回到原位(無縫循環)', () => {
    for (const f of makeSnow(3, 30)) {
      const p0 = snowAt(f, 0);
      const p1 = snowAt(f, 300);
      const pEnd = snowAt(f, LOOP_MS);
      if (p1.y > p0.y) expect(p1.y).toBeGreaterThan(p0.y); // 沒有剛好繞回時往下
      expect(pEnd.x).toBeCloseTo(p0.x);
      expect(pEnd.y).toBeCloseTo(p0.y);
      expect(p0.y).toBeGreaterThanOrEqual(0);
      expect(p0.y).toBeLessThan(CANVAS_H);
    }
  });
});
