// 背景音樂樂譜(純資料 / 純函式)。
// 《Jingle Bells》(James Lord Pierpont,1857)旋律已屬公有領域；這裡是自己編的伴奏，由瀏覽器即時合成，不使用任何錄音。
import { LOOP_MS } from './timeline';

/** 一輪 16 拍 = 7 秒(約 137 BPM),和動畫一起循環 */
export const BEAT_MS = LOOP_MS / 16;

export type Voice = 'melody' | 'bass' | 'chord' | 'bells';

export interface ScoreEvent {
  /** 一輪內的開始時間(毫秒) */
  t: number;
  dur: number;
  voice: Voice;
  /** 音名，例 B4;鈴鐺為空字串 */
  note: string;
}

const NOTE_INDEX: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };

/** 音名 → 頻率(十二平均律，A4 = 440 Hz) */
export function noteFreq(name: string): number {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) throw new Error(`音名格式錯誤:${name}`);
  const semis = NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * 2 ** (semis / 12);
}

// 旋律(拍數):Jin-gle bells | jin-gle bells | jin-gle all the | way
const MELODY: [string, number][] = [
  ['B4', 1], ['B4', 1], ['B4', 2],
  ['B4', 1], ['B4', 1], ['B4', 2],
  ['B4', 1], ['D5', 1], ['G4', 1.5], ['A4', 0.5],
  ['B4', 4],
];

// 每小節的和弦(根音、和弦內音)
const BARS: { root: string; chord: string[] }[] = [
  { root: 'G2', chord: ['G3', 'B3', 'D4'] },
  { root: 'G2', chord: ['G3', 'B3', 'D4'] },
  { root: 'C3', chord: ['C4', 'E4', 'G4'] },
  { root: 'D3', chord: ['D4', 'F#4', 'A4'] },
];

let cached: ScoreEvent[] | null = null;

export function score(): ScoreEvent[] {
  if (cached) return cached;
  const out: ScoreEvent[] = [];
  let beat = 0;
  for (const [note, beats] of MELODY) {
    out.push({ t: beat * BEAT_MS, dur: beats * BEAT_MS, voice: 'melody', note });
    beat += beats;
  }
  BARS.forEach((bar, i) => {
    const b0 = i * 4;
    // 低音在 1、3 拍；和弦在 2、4 拍(oom-pah)
    out.push({ t: b0 * BEAT_MS, dur: BEAT_MS, voice: 'bass', note: bar.root });
    out.push({ t: (b0 + 2) * BEAT_MS, dur: BEAT_MS, voice: 'bass', note: bar.root });
    for (const off of [1, 3]) for (const n of bar.chord) out.push({ t: (b0 + off) * BEAT_MS, dur: BEAT_MS * 0.6, voice: 'chord', note: n });
  });
  // 雪橇鈴鐺：每半拍一下
  for (let h = 0; h < 32; h++) out.push({ t: h * (BEAT_MS / 2), dur: 60, voice: 'bells', note: '' });
  cached = out.sort((a, b) => a.t - b.t);
  return cached;
}

/** 取出絕對時間 [from, to) 之間要播的音(跨輪自動接上)。at = 絕對時間(毫秒) */
export function eventsBetween(from: number, to: number): (ScoreEvent & { at: number })[] {
  const out: (ScoreEvent & { at: number })[] = [];
  for (let loop = Math.floor(from / LOOP_MS); loop * LOOP_MS < to; loop++) {
    for (const e of score()) {
      const at = loop * LOOP_MS + e.t;
      if (at >= from && at < to) out.push({ ...e, at });
    }
  }
  return out;
}
