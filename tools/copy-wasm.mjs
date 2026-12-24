// 把 @mediapipe/tasks-vision 的 WASM 複製到 public/mediapipe/wasm/,讓網站自架、執行時不連外部 CDN(plan.md 第三方資源)
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const dest = join(root, 'public', 'mediapipe', 'wasm');
if (!existsSync(src)) {
  console.error(`找不到 ${src},請先執行 npm install`);
  process.exit(1);
}
mkdirSync(dest, { recursive: true });
// 只需要臉部偵測用的 vision_wasm_internal(非 ES module 版),其他(mask_tracker、module 版)不複製以減少網站大小
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) copyFileSync(join(src, f), join(dest, f));
console.log(`已複製 MediaPipe WASM 到 ${dest}`);
