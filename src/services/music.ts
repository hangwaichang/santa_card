// 用 Web Audio 即時合成背景音樂(不下載任何音檔)。
// 喇叭輸出可以靜音；錄影用的 MediaStream 一律有音樂。
import { eventsBetween, noteFreq, type ScoreEvent } from '../domain/music';

export interface MusicPlayer {
  /** 從第 0 拍重新開始(和動畫同步) */
  restart(): void;
  stop(): void;
  setMuted(muted: boolean): void;
  readonly muted: boolean;
  /** 錄影用的音訊串流 */
  readonly stream: MediaStream;
}

const LOOKAHEAD_MS = 300;
const TICK_MS = 100;

export function createMusicPlayer(): MusicPlayer | null {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0.5;
  const speaker = ctx.createGain();
  const record = ctx.createMediaStreamDestination();
  master.connect(speaker).connect(ctx.destination);
  master.connect(record);

  // 鈴鐺用的白噪音
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  let startAt = 0; // AudioContext 時間(秒)對應第 0 拍
  let scheduledTo = 0; // 已排到的絕對毫秒
  let timer: ReturnType<typeof setInterval> | null = null;
  let muted = false;

  const tone = (e: ScoreEvent, when: number) => {
    const end = when + e.dur / 1000;
    const f = noteFreq(e.note);
    const g = ctx.createGain();
    g.connect(master);
    const osc = (type: OscillatorType, freq: number, level: number) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = level;
      o.connect(og).connect(g);
      o.start(when);
      o.stop(end + 0.6);
    };
    if (e.voice === 'melody') {
      // 鐘琴音色：基音 + 高八度泛音，快速衰減
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.32, when + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.5);
      osc('triangle', f, 1);
      osc('sine', f * 2, 0.35);
      osc('sine', f * 3.01, 0.12);
    } else if (e.voice === 'bass') {
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.35, when + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc('sine', f, 1);
    } else {
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.06, when + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc('triangle', f, 1);
    }
  };

  const bell = (when: number, accent: boolean) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(accent ? 0.16 : 0.08, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
    src.connect(hp).connect(g).connect(master);
    src.start(when);
    src.stop(when + 0.1);
  };

  const tick = () => {
    const now = (ctx.currentTime - startAt) * 1000;
    const to = now + LOOKAHEAD_MS;
    for (const e of eventsBetween(Math.max(scheduledTo, now), to)) {
      const when = startAt + e.at / 1000;
      if (e.voice === 'bells') bell(when, e.at % 875 < 1);
      else tone(e, when);
    }
    scheduledTo = to;
  };

  const player: MusicPlayer = {
    restart() {
      player.stop();
      void ctx.resume();
      // 先把舊的聲音淡掉，再從頭開始
      startAt = ctx.currentTime + 0.05;
      scheduledTo = 0;
      tick();
      timer = setInterval(tick, TICK_MS);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
    setMuted(m) {
      muted = m;
      speaker.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.02);
    },
    get muted() {
      return muted;
    },
    stream: record.stream,
  };
  return player;
}
