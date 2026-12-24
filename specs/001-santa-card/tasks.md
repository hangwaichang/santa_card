# Tasks:聖誕大頭賀卡

**Input**: [spec.md](./spec.md)、[plan.md](./plan.md)
測試先行：每個「測試」任務先寫、確認失敗，再做對應實作。

## Phase 1:Setup

- [X] T001 建 `package.json`(engines >=22、scripts:dev / build / preview / test)、`.npmrc`(engine-strict)、`tsconfig.json`、`vite.config.ts`(jsdom)、`.gitignore`、`index.html`;複製 `use-node22.ps1/.cmd`
- [X] T002 `npm install` vite@8.4.6、typescript@5.9.3、vitest@5.1.2、jsdom@31.3.0、@mediapipe/tasks-vision@1.5.0
- [X] T003 `tools/copy-wasm.mjs`(predev / prebuild 時把 WASM 複製到 `public/mediapipe/wasm/`)
- [X] T004 下載 `blaze_face_short_range.tflite` 到 `public/models/`,核對 SHA-256;寫 `public/models/SOURCES.md`

## Phase 2:US1 做出賀卡並下載(MVP)

- [X] T005 [P] 測試 `tests/unit/geometry.test.ts`:headEllipse、眼睛傾斜角、initialPlacement
- [X] T006 [P] 測試 `tests/unit/timeline.test.ts`:frameState 在 0、中段、7 秒的揮手 / 晃動 / 文字字數、雪花可重現
- [X] T007 [P] 測試 `tests/unit/recording.test.ts`:pickMimeType 優先順序、都不支援回傳 null、副檔名
- [X] T008 實作 `src/domain/geometry.ts`、`timeline.ts`、`recording.ts`
- [X] T009 `src/services/face-detector.ts`(介面 + MediaPipe 實作，自架 WASM 與模型)、`image-loader.ts`(解碼、轉正、縮到長邊 1,600px)
- [X] T010 `src/ui/render.ts`:背景、雪、聖誕老公公(紅衣、白邊、皮帶、手套、靴子、揮手的手)、橢圓大頭、帽子、文字
- [X] T011 `src/services/recorder.ts` + `src/ui/start-screen.ts`、`preview-screen.ts`、`main.ts`、`styles.css`
- [X] T012 [P] 整合測試 `tests/integration/flow.test.ts`(假偵測器 + 假 canvas):選照片 → 預覽 → 下載按鈕狀態
- [ ] T013 手動驗證：用自己的照片做一張並下載播放
  - 2026-12-24 已用合成的卡通臉在 Chrome 158 驗證：偵測成功、預覽動畫正常、錄出 MP4(7.04 秒、720×1280、2.1 MB);**真人自拍待使用者驗證**

## Phase 3:US2 調整頭的位置

- [X] T014 [P] 測試 `tests/unit/placement.test.ts`:拖曳、縮放、旋轉的範圍限制與重設；找不到臉時的預設擺放
- [X] T015 實作 placement 操作；`src/ui/adjust-screen.ts`(滑鼠 / 觸控拖曳、縮放與旋轉滑桿、重設、找不到臉的提示)

## Phase 4:US3 自訂祝福文字

- [X] T016 [P] 測試 `tests/unit/text.test.ts`:字數上限(12 / 40)、預設文字、自動換行切行
- [X] T017 實作 `src/domain/text.ts`;調整畫面加輸入欄位；render 套用

## Phase 5:Polish

- [X] T018 邊界情況：非圖片 / 壞檔訊息、多張臉取最大、錄影中切分頁的提示
- [X] T019 隱私驗證(SC-004):開發者工具網路紀錄確認上傳後無外部請求
  - 2026-12-24 開發模式驗證：資源清單外部請求 0 筆，WASM 與模型皆從本站載入
- [X] T020 `README.md`(使用方式、第三方資源與授權、隱私說明)、手機版面確認
- [ ] T021 手動驗證：iPhone / Android 的 LINE 播放下載的影片(SC-003,需使用者協助)

## Phase 6:上線後回饋(2026-12-24)

- [X] T022 手機版面：畫布縮到約半螢幕、底部固定主按鈕、步驟標示(FR-016)
- [X] T023 預覽自動錄影 + 系統分享選單存相簿 / 傳聊天室，保留下載(FR-017);整合測試 4 個
- [X] T024 LINE 內建瀏覽器提示與「用瀏覽器開啟」連結(FR-018)
- [X] T026 背景音樂《Jingle Bells》:樂譜純函式 + 測試、Web Audio 合成、錄進影片、靜音切換(FR-014)
- [ ] T025 手動驗證：iPhone / Android 在 LINE 與 Safari / Chrome 中分享、存相簿(需使用者)

## 執行順序

T001→T004 → T005~T007(平行)→ T008 → T009~T011 → T012~T013 → US2 → US3 → Polish。
