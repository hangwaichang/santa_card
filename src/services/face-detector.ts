// 臉部偵測：介面 + MediaPipe 實作。WASM 與模型都從自己的網站載入(憲章 II、VI)。
import type { Box, Point } from '../domain/geometry';

export interface FaceResult {
  box: Box;
  /** 兩眼位置(像素);偵測結果沒有時為 undefined */
  eyes?: [Point, Point];
  score: number;
}

export interface FaceFinder {
  /** 找不到臉回傳 null;模型載入失敗丟出錯誤(呼叫端退回手動模式) */
  find(image: HTMLCanvasElement): Promise<FaceResult | null>;
}

interface RawDetection {
  boundingBox?: { originX: number; originY: number; width: number; height: number };
  keypoints: { x: number; y: number }[];
  categories: { score: number }[];
}

/** 多張臉時取面積最大的；關鍵點是 0~1 的正規化座標，換成像素 */
export function pickLargestFace(detections: RawDetection[], width: number, height: number): FaceResult | null {
  let best: RawDetection | null = null;
  for (const d of detections) {
    if (!d.boundingBox) continue;
    const area = d.boundingBox.width * d.boundingBox.height;
    if (!best?.boundingBox || area > best.boundingBox.width * best.boundingBox.height) best = d;
  }
  if (!best?.boundingBox) return null;
  const b = best.boundingBox;
  const k = best.keypoints;
  return {
    box: { x: b.originX, y: b.originY, width: b.width, height: b.height },
    eyes:
      k.length >= 2
        ? [
            { x: k[0].x * width, y: k[0].y * height },
            { x: k[1].x * width, y: k[1].y * height },
          ]
        : undefined,
    score: best.categories[0]?.score ?? 0,
  };
}

/** MediaPipe FaceDetector(第一次使用時才載入，約 14 MB WASM + 230 KB 模型) */
export class MediaPipeFaceFinder implements FaceFinder {
  private detector: Promise<{ detect(img: HTMLCanvasElement): { detections: RawDetection[] } }> | null = null;

  private load() {
    this.detector ??= (async () => {
      const { FaceDetector, FilesetResolver } = await import('@mediapipe/tasks-vision');
      const base = import.meta.env.BASE_URL;
      // 明確指定自架路徑：不連 MediaPipe CDN,Cross-Origin Storage 也預設關閉
      const fileset = await FilesetResolver.forVisionTasks(`${base}mediapipe/wasm`);
      return FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${base}models/blaze_face_short_range.tflite`, delegate: 'CPU' },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.5,
      });
    })();
    this.detector.catch(() => (this.detector = null)); // 失敗時下次可重試
    return this.detector;
  }

  /** 先在背景載入，使用者選照片時就比較快 */
  preload(): void {
    this.load().catch(() => undefined);
  }

  async find(image: HTMLCanvasElement): Promise<FaceResult | null> {
    const detector = await this.load();
    const result = detector.detect(image);
    return pickLargestFace(result.detections, image.width, image.height);
  }
}
