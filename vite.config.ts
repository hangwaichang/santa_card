/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

// GitHub Pages 的網址是 https://帳號.github.io/santa_card/:部署腳本用 `npm run build -- --base=/repo 名稱/` 指定 base。
// WASM 與模型的路徑用 import.meta.env.BASE_URL,會自動跟著 base。
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
    passWithNoTests: true,
  },
});
