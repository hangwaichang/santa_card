# 聖誕大頭賀卡(santa_card)

上傳一張自拍，自動抓出臉部、切成橢圓大頭接到聖誕老公公身上，播放祝福動畫，並下載成約 7 秒的影片(MP4 / WebM)傳給朋友。

## 隱私

- 照片**只在瀏覽器裡處理**(臉部偵測、合成、錄影),不上傳、不儲存，關閉頁面就消失。
- 臉部偵測的程式與模型都放在本網站，執行時**不連任何外部網站**(2026-12-24 用瀏覽器資源清單確認：外部請求 0 筆)。

## 使用方式

1. 選擇照片(手機可選相簿或直接拍照)。
2. 調整：拖曳移動照片；雙指、滑鼠滾輪或滑桿縮放、旋轉；可輸入收件人(12 字)與祝福語(40 字)。
3. 完成 → 預覽動畫 → 下載影片。瀏覽器不支援錄影時改下載圖片。

## 開發

```powershell
cd D:\Jason_Git\santa_card
. .\use-node22.ps1      # 只切換本視窗為 Node 22(cmd 用 use-node22)
npm install
npm run dev             # 會先把 MediaPipe WASM 複製到 public/mediapipe/wasm/
npm test                # 單元 + 整合測試
npm run build           # 產出 dist/(可放任何靜態網站代管)
```

## 部署(GitHub Pages)

- push 到 `main` 後，`.github/workflows/deploy.yml` 會自動測試、打包並發佈。
- 第一次要在 repo 的 Settings → Pages → Source 選「GitHub Actions」。
- 網址:`https://<帳號>.github.io/<repo 名稱>/`(部署腳本打包時用 `--base=/<repo 名稱>/`)。

## 第三方資源與授權

| 資源 | 來源 | 授權 |
|---|---|---|
| `@mediapipe/tasks-vision` 1.5.0(FaceDetector 與 WASM) | npm | Apache-2.0 |
| `blaze_face_short_range.tflite` | Hugging Face litert-community(Google 官方文件連結),SHA-256 見 `public/models/SOURCES.md` | Apache-2.0 |

聖誕老公公、帽子、雪景等圖案皆為本專案以 Canvas 自行繪製。

## 已知限制

- 正面、光線充足的照片效果最好；側臉或戴口罩可能找不到臉(可手動調整)。
- 第一次使用要下載約 14 MB 的偵測程式(之後瀏覽器會快取)。
- 影片沒有聲音。
