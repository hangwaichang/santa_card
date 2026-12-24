// 錄影格式選擇(FR-012、FR-013)

export interface VideoFormat {
  mimeType: string;
  ext: 'mp4' | 'webm';
}

/** 依序嘗試；iPhone 的 LINE 能否播 WebM 不確定(推測不行),所以 MP4 優先 */
// 影片含背景音樂，所以優先指定「影像 + 聲音」的編碼
const CANDIDATES: VideoFormat[] = [
  { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
  { mimeType: 'video/mp4', ext: 'mp4' },
  { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
  { mimeType: 'video/webm', ext: 'webm' },
];

/** isSupported 通常傳 MediaRecorder.isTypeSupported;都不支援回傳 null */
export function pickMimeType(isSupported: (type: string) => boolean): VideoFormat | null {
  return CANDIDATES.find((c) => isSupported(c.mimeType)) ?? null;
}

export function fileName(ext: string): string {
  return `聖誕賀卡.${ext}`;
}
