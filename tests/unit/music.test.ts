import { describe, expect, it } from 'vitest';
import { LOOP_MS } from '../../src/domain/timeline';
import { BEAT_MS, eventsBetween, noteFreq, score } from '../../src/domain/music';

describe('Jingle Bells 編曲(公有領域旋律，自己合成)', () => {
  it('一輪 16 拍剛好 7 秒，和動畫同步循環', () => {
    expect(BEAT_MS * 16).toBe(LOOP_MS);
    const melody = score().filter((e) => e.voice === 'melody');
    const end = Math.max(...melody.map((e) => e.t + e.dur));
    expect(end).toBeCloseTo(LOOP_MS);
  });

  it('旋律是「Jingle bells, jingle bells, jingle all the way」(G 大調:B B B / B B B / B D G A / B)', () => {
    const names = score()
      .filter((e) => e.voice === 'melody')
      .map((e) => e.note);
    expect(names).toEqual(['B4', 'B4', 'B4', 'B4', 'B4', 'B4', 'B4', 'D5', 'G4', 'A4', 'B4']);
  });

  it('音名換算頻率(A4 = 440 Hz)', () => {
    expect(noteFreq('A4')).toBeCloseTo(440);
    expect(noteFreq('A5')).toBeCloseTo(880);
    expect(noteFreq('G2')).toBeCloseTo(98, 0);
    expect(noteFreq('C#5')).toBeCloseTo(554.37, 1);
  });

  it('eventsBetween:跨過循環邊界時會接上下一輪', () => {
    const evs = eventsBetween(LOOP_MS - 100, LOOP_MS + 100);
    expect(evs.some((e) => e.at >= LOOP_MS && e.voice === 'melody')).toBe(true); // 下一輪第一個音
    expect(evs.every((e) => e.at >= LOOP_MS - 100 && e.at < LOOP_MS + 100)).toBe(true);
  });

  it('所有事件都在一輪之內，且有伴奏與鈴鐺', () => {
    const s = score();
    expect(s.every((e) => e.t >= 0 && e.t < LOOP_MS)).toBe(true);
    expect(s.some((e) => e.voice === 'bass')).toBe(true);
    expect(s.some((e) => e.voice === 'bells')).toBe(true);
  });
});
