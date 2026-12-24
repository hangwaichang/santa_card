// 照片解碼：依 EXIF 轉正、縮到長邊 1,600px(FR-003)。只在瀏覽器記憶體處理，不上傳。
import { fitSize } from '../domain/geometry';

export const MAX_PHOTO_SIDE = 1600;

export class PhotoError extends Error {}

const BAD_FILE = '這個檔案無法讀取，請換一張照片';

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; done(): void }> {
  try {
    // 新版瀏覽器預設就會依 EXIF 轉正，這裡明確指定
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { source: bmp, width: bmp.width, height: bmp.height, done: () => bmp.close() };
  } catch {
    // 退回 <img>(例:Safari 的 HEIC)。<img> 也會依 EXIF 轉正(CSS image-orientation 預設 from-image)
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { source: img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
    } catch {
      URL.revokeObjectURL(url);
      throw new PhotoError(BAD_FILE);
    }
  }
}

export async function loadPhoto(file: File): Promise<HTMLCanvasElement> {
  if (file.type && !file.type.startsWith('image/')) throw new PhotoError(BAD_FILE);
  const img = await decode(file);
  try {
    if (!img.width || !img.height) throw new PhotoError(BAD_FILE);
    const size = fitSize(img.width, img.height, MAX_PHOTO_SIDE);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new PhotoError(BAD_FILE);
    ctx.drawImage(img.source, 0, 0, size.width, size.height);
    return canvas;
  } finally {
    img.done();
  }
}
