# 實作計畫：聖誕大頭賀卡

**Branch**: `001-santa-card`(未建 git) | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

純前端網頁。照片在瀏覽器解碼(自動依 EXIF 轉正)→ MediaPipe Face Detector 找臉 → 依臉部框算出橢圓裁切 →
使用者可拖曳 / 縮放 / 旋轉 → 用 **Canvas 2D** 每一格畫出「背景、飄雪、聖誕老公公身體、橢圓大頭、帽子、文字」→
預覽循環播放；下載時用 `canvas.captureStream()` + `MediaRecorder` 錄一輪(約 7 秒)存成 MP4 / WebM。

**所有檔案(程式、WASM、模型)都放在自己的網站上，執行時不連任何外部網站**,照片自然不會外流(憲章 II、VI)。

## Technical Context

| 項目 | 選擇 | 理由 |
|---|---|---|
| 語言 / 建置 | TypeScript 5.9.3 + Vite 8.4.6 | 與 taiwan_streetview_quiz 相同，已驗證可在本機用 |
| 測試 | Vitest 5.1.2 + jsdom 31.3.0 | 同上 |
| 臉部偵測 | `@mediapipe/tasks-vision` 1.5.0(Apache-2.0)的 `FaceDetector` + `blaze_face_short_range.tflite` | 官方說明此模型專為手機前鏡頭自拍距離設計；模型 229,746 bytes,授權 Apache-2.0 |
| 繪圖 / 動畫 | Canvas 2D(不加套件) | 錄影只能錄 canvas;同一支繪圖函式同時給預覽與錄影，保證一致(FR-006、FR-011) |
| 錄影 | `MediaRecorder`(瀏覽器內建) | 不加套件；不支援時改下載 PNG(FR-013) |
| UI | 原生 DOM(不加框架) | 只有 3 個畫面，簡單優先(憲章 V) |
| Node | 沿用 v22.24.0(`%APPDATA%\nvm\v22.24.0`)+ 專案內 `use-node22.ps1/.cmd` | 不動全域 v16 |

**新增的相依套件只有 `@mediapipe/tasks-vision`**(理由：瀏覽器沒有內建臉部偵測；自己寫不實際)。

## 第三方資源(憲章 VI)

| 檔案 | 來源 | 放置位置 | 授權 |
|---|---|---|---|
| WASM 執行檔 | npm 套件 `@mediapipe/tasks-vision/wasm/`(npm install 時取得) | 建置時複製到 `public/mediapipe/wasm/`,用 `FilesetResolver.forVisionTasks('/mediapipe/wasm')` 載入 | Apache-2.0 |
| 臉部模型 | https://huggingface.co/litert-community/MediaPipe-FaceDetector-BlazeFace-Short-Range(Google 官方文件連到這裡) | 下載一次放 `public/models/blaze_face_short_range.tflite`,核對 SHA-256 `b4578f35…0152f` | Apache-2.0 |

模型卡寫明此模型「不做任何監控或身分辨識」,只偵測臉的位置，符合本用途。

## 關鍵設計

### 裁切橢圓(純函式，可測)

`headEllipse(faceBox)`:BlazeFace 的框大致是眉毛到下巴。橢圓中心 = 框中心往上 0.15 倍高；
半寬 = 0.72 倍寬、半高 = 0.95 倍高(包含額頭、部分頭髮與下巴)。實際比例在實作時用幾張照片微調。
自動旋轉：用兩眼關鍵點算傾斜角(依 x 座標排序，不依官方文件的左右順序，因為官方兩處寫法不一致)。

### 擺放(純函式，可測)

`Placement = { dx, dy, scale, rotation }`;`initialPlacement(ellipse, headSlot)` 讓臉的橢圓剛好填滿身體上的頭部位置；
拖曳 / 縮放 / 旋轉只改 Placement,並限制在 FR-005 範圍內(縮放 0.3~3、旋轉 ±45°)。

### 動畫時間軸(純函式，可測)

一輪 `LOOP_MS = 7000`。`frameState(t)` 回傳：雪花位置(固定種子)、揮手角度、大頭晃動角度、文字顯示到第幾個字、淡入淡出。
`render(ctx, frameState, photo, placement, text)` 只負責畫，不含邏輯。

### 錄影

`pickMimeType(isSupported)`:依序試 `video/mp4;codecs=avc1`、`video/mp4`、`video/webm;codecs=vp9`、`video/webm`;都不支援時回傳 null → 改下載 PNG。
錄影時從 t=0 畫到 7 秒後停止，`Blob` 用 `<a download>` 下載，檔名「聖誕賀卡.mp4 / .webm」。

**推測(待實測)**:新版 Chrome 與 Safari 的 MediaRecorder 能輸出 MP4;Firefox 只能輸出 WebM。
iPhone 的 LINE 能不能播放 WebM 不確定，所以優先 MP4(SC-003 實測確認)。

### 畫面流程

1. **開始**:標題、隱私說明、「選擇照片」按鈕(`accept="image/*"`,手機可選相機)。
2. **調整**:橢圓框 + 照片(拖曳、縮放滑桿、旋轉滑桿、重設)、收件人與祝福語欄位、「完成」。
3. **預覽**:動畫循環、「下載影片」(錄影中顯示進度)、「重新調整」、「換一張照片」。

## Constitution Check

| 原則 | 符合方式 |
|---|---|
| I 繁體中文 | 文件與畫面文字皆繁體中文 |
| II 照片不離開瀏覽器 | 執行時零外部請求(WASM、模型自架);不存 storage;SC-004 用網路紀錄驗證 |
| III 原創美術 | 聖誕老公公、帽子、雪花全用 Canvas 路徑自己畫 |
| IV 測試先行 | headEllipse、initialPlacement、clamp、frameState、pickMimeType、文字截斷先寫測試；FaceDetector 以介面隔離，可換假物件 |
| V 簡單優先 | 只加 1 個套件；無框架、無後端 |
| VI 第三方資源透明 | 上表列出來源、授權、SHA-256;偵測失敗退回手動(FR-004) |

## Project Structure

```text
santa_card/
├── index.html
├── public/
│   ├── models/blaze_face_short_range.tflite   # 下載一次，核對 SHA-256
│   └── mediapipe/wasm/                         # 由 npm 套件複製(tools/copy-wasm.mjs,不進版控)
├── src/
│   ├── main.ts
│   ├── domain/        # 純邏輯:geometry.ts(headEllipse、placement)、timeline.ts、text.ts、recording.ts(pickMimeType)
│   ├── services/      # face-detector.ts(MediaPipe 包裝 + 介面)、image-loader.ts、recorder.ts
│   └── ui/            # start-screen.ts、adjust-screen.ts、preview-screen.ts、render.ts(Canvas 繪圖)、styles.css
├── tests/unit/ 、tests/integration/
├── tools/copy-wasm.mjs
├── use-node22.ps1 / use-node22.cmd
└── README.md
```
