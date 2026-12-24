// 把 canvas 動畫錄成影片(MediaRecorder,瀏覽器內建)。只在本機產生檔案。
import type { VideoFormat } from '../domain/recording';

export interface RecordOptions {
  canvas: HTMLCanvasElement;
  /** 畫出第 t 毫秒的畫面 */
  draw(t: number): void;
  durationMs: number;
  format: VideoFormat;
  onProgress?(ms: number): void;
  /** 背景音樂的音訊串流(可省略) */
  audio?: MediaStream;
  /** 開始錄的那一刻呼叫(讓音樂從第 0 拍開始) */
  onStart?(): void;
}

export interface RecordResult {
  blob: Blob;
  /** 錄影途中切換了分頁 / 畫面(瀏覽器會暫停動畫，影片可能不完整) */
  interrupted: boolean;
}

export function recordLoop(o: RecordOptions): Promise<RecordResult> {
  return new Promise((resolve, reject) => {
    const video = o.canvas.captureStream(30);
    const stream = new MediaStream([...video.getVideoTracks(), ...(o.audio?.getAudioTracks() ?? [])]);
    const rec = new MediaRecorder(stream, { mimeType: o.format.mimeType, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 128_000 });
    const chunks: Blob[] = [];
    let interrupted = false;
    const onHidden = () => {
      if (document.hidden) interrupted = true;
    };
    document.addEventListener('visibilitychange', onHidden);
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onerror = () => reject(new Error('錄影失敗'));
    rec.onstop = () => {
      document.removeEventListener('visibilitychange', onHidden);
      video.getTracks().forEach((t) => t.stop()); // 音樂的音軌不停，預覽還要用
      resolve({ blob: new Blob(chunks, { type: o.format.mimeType.split(';')[0] }), interrupted });
    };
    o.draw(0);
    rec.start(250);
    o.onStart?.();
    const start = performance.now();
    const tick = () => {
      const t = performance.now() - start;
      if (t >= o.durationMs) {
        o.draw(o.durationMs);
        o.onProgress?.(o.durationMs);
        setTimeout(() => rec.stop(), 120); // 讓最後一格寫進去
        return;
      }
      o.draw(t);
      o.onProgress?.(t);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
