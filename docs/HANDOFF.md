# 專案交接（`mcr-mahjong`）

## 目標與使用情境
- 麻將類遊戲家族第五款：**國標麻將（MCR 81 番競技標準）**，對齊首款母版 `taiwan-mahjong`，純靜態、零伺服器、零外連 CDN、純休閒虛擬分數（零賭博）。
- 支援全裝置：桌機 `1280×800` 單頁雙欄、手機 `390×844` 滿版牌桌與底部 4 分頁（牌桌／記牌／紀錄／評估，兩排 `7+7` 手牌、`0px` 水平溢出）。

## 使用者已確認的偏好、專案例外及原因
- 使用者於 2026-12-25 全權授權：自主開工、通過 6 道品質驗收、完成本地 `git commit`，並嘗試 `gh` 建庫推送與啟用 GitHub Pages（若遇速率限制則保留本地 commit 並留一鍵補推指令）。
- 嚴格遵守 `webapp-kit/docs/MAHJONG-GAME-SPEC.md` 憲法：用語統一 `↶ 悔棋 │ ↷ 前進`（禁用「重做」）、輔助評估 `◎ 評估`（禁用「讓子」）。
- 德文公開目錄名稱為 `Guobiao-Mahjong (81 Fächer)`，避免正規化後碰撞專案 ID `mcr-mahjong`。

## 檔案分工、資料保存、版本與快取機制
- 核心模組：`mahjong-tiles.js`（144 張 `uid 0..143` 純 SVG）、`mcrmj-core.js`（81 番引擎＋五大原則＋8 分起和不含花牌＋一炮多響 `ronTile: true` 守恆＋8 題殘局）、`mcrmj-ai.js`（Pareto 13 張向聽＋特殊牌型向聽＋預計番型與 ≥8 檢查＋L1–L6 嚴格視野隔離）、`mental-poker.js`（257-bit SRA 加密牌牆）、`p2p-net.js`（WebRTC + `BroadcastChannel`）、`app.js`、`locales.js`（18 語系）、`qr.js`。
- 本機儲存鍵：`mcr-mahjong:state:v1`（`schemaVersion: 1`，含 `try/catch` 容錯，單人／多人計分分離）。
- 版本與離線：`version.js`（`v002`）、`sw.js`、`offline.html`（由 `tools/offline.mjs` 產生，排除 `site.js`、`download.js`、`versions.js`、`p2p-net.js`）。

## 單檔離線版產生與驗收、授權和素材來源
- MIT License（© 2026 TaiOne）；所有圖示（`icons/app-180/192/512.png`）與牌面 SVG 皆由本專案純程式生成，零外部素材。
- `offline.html` 已透過 `node tools/offline.mjs` 重建並通過 `tools/verify.mjs` 與 `file://` Edge CDP 實開驗證。

## 本次更新的通用偏好與範本同步狀態
- 已完整對齊 `webapp-kit/docs/MAHJONG-GAME-SPEC.md` 與 `KNOWLEDGE-MAHJONG.md`；已包含 R042 純文字 `v001 by TaiOne`、公開目錄連結與意見許願箱入口。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- 尚未向 `webApps` 公開目錄同步登記（待另行以投遞箱或 `public-directory.mjs` 併入）。

## 本機預覽、測試、建置及發布指令
```powershell
Set-Location C:\projects\webApp\mcr-mahjong
node tools/offline.mjs
node --test tools/verify.mjs
node tools/test-differential.mjs
node tools/test-properties.mjs
node tools/calibrate-levels.mjs --deals 40
node tools/test-mutation.mjs
node tools/test-crypto-p2p.mjs
node tools/test-e2e-edge.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/mcr-mahjong`（分支 `main`，HEAD `1eeaba9`）
- Pages 來源：`main /`（`https_enforced: true`；首次建置 `#1503666393` 已觸發）
- 正式網址：`https://peterkuo.github.io/mcr-mahjong/`

### 補推／重驗指令（備用）
```powershell
Set-Location C:\projects\webApp\mcr-mahjong
gh api repos/peterkuo/mcr-mahjong/pages/builds/latest --jq '{status,commit,error}'
node tools/smoke.mjs --url https://peterkuo.github.io/mcr-mahjong/
```

## 如何查核線上版本與本機待發布內容
```powershell
node tools/smoke.mjs --url https://peterkuo.github.io/mcr-mahjong/
```

## 統計、搜尋驗證及索引狀態
- `site.js` 已配置 GoatCounter 匿名頁面瀏覽統計（僅正式網域線上觸發，不帶私人參數）；`robots.txt` 與 `sitemap.xml`（含 18 語系）已就緒。

## 已測項目與結果、實機待測項目
- **已通過（全部 7 套驗收）**：詳見 [AUDIT_REPORT.md](../AUDIT_REPORT.md)。
  - `verify.mjs`：`16 / 16 PASS`
  - `test-differential.mjs`：`81/81` 番種、五大原則、8 分不含花牌、無番和、200 局 100% 零和
  - `test-properties.mjs`：144/136 雙射、`ronTile: true` 一炮多響、Undo/Forward、AI 零洩漏、8 題殘局、`#ioDialog`
  - `calibrate-levels.mjs --deals 40`：`L3>L1 +21.17`, `L4>L2 +13.43`, `L6>L3 +0.94`, puzzles `8/8`
  - `test-mutation.mjs`：`12/12 KILLED`
  - `test-crypto-p2p.mjs`：SRA-144/136、竄改／偽造／重放／亂序／觀戰濾鏡／仲裁全過
  - `test-e2e-edge.mjs`：`1280×800` 與 `390×844` 皆 `0px` 溢位、QR `<svg>`、`de`/`ar`、雙分頁 P2P、`file://` 離線單檔、`0 Error`
- **2026-12-26 七點式穩定性 QA 與千局無頭壓測**：
  - 修復 6 項局部問題（`mcrmj-core.js`、`app.js`、`p2p-net.js`）：(1) 牌牆最後一張為花牌無可補時改立即轉 `finishDraw` 避免 13 張棄牌；(2) `settleWins`/`finishDraw` 統一清空 `lastDrawnUid`/`justDrewFromKong`/`lastDiscard`/`pendingClaims`/`claimDeclarations`；(3) 核心補齊 `seq` 單調序號、`processedReqIds`（上限 200）冪等去重、`controllerEpoch` 與空牌牆抽牌防衛（Undo/Redo 維持 `seq` 遞增、`exportRecordText`/`importRecordText` 對稱）；(4) 集中 `C.sanitizeStateForPlayer` 並遮罩 `seed`、`lastDrawnUid`、他家暗槓 `tile`/`uids`、`log` 摸牌/暗槓、`pendingClaims`/`claimDeclarations`、`processedReqIds`（UI 暗槓 `-1` 改 4 張牌背）；(5) P2P 客端禁用本地 `applyDiscard`/`submitClaimDeclaration`/`applySelfAction`，統一 `sendTo(hostPeerId)`（含 `action_self`）並加 `roomRound`/`seq` 亂序防護；(6) AI 計時器補齊 `seed`/`seq`/`controllerEpoch`/`isHumanSeat` 二次檢查、集中式 `cleanup()`（含 `pagehide`）與 `heartbeatTimer = null`。
  - `node tools/state-test.mjs`：`PASS: [mcr-mahjong] 1000 games, 0 errors`（含 `--expose-gc` 50MB 與一般 `node` 120MB 驗證、10% 重複 `reqId`、10% 舊 `seq`、5% `controllerEpoch`、每 5 步序列化與資訊隔離、144/136 雙射與手牌張數守恆、最後花牌與空牌牆防衛檢查）。
  - 回歸全數通過：`offline.mjs`、`verify.mjs`（16/16）、`stability-lint.mjs`（0 error / 0 warn）、`test-differential.mjs`、`test-properties.mjs`、`test-mutation.mjs`（12/12）、`test-crypto-p2p.mjs`、`test-e2e-edge.mjs`（4 分頁 P2P 隱私與 `file://` 離線單檔皆 0 error）。
  - `[KNOWN_BUGS_CANDIDATE]` [補牌終局斷層] 牌牆最後一張為花牌／補牌導致無可補時未判流局，使玩家少 1 張手牌進入棄牌階段 -> 補牌函式必回傳是否補成，無可補立即匯流 `finishDraw` 並統一清空終局暫存欄位（`lastDrawnUid`/`justDrewFromKong`）。
- **2026-12-26 `v002` 依 `docs/REVIEW.md` 完成 Top 3 與關鍵 Bug 修繕**：
  - **P2P 同步補完與 `#room=` 自動入房**：補上 `init()` 偵測 `#room=XXXX` 自動切至 P2P 並預填 `#joinRoomInput` 開啟房號視窗；補齊 P2P 悔棋遠端請求同意制（`undo_request` / `undo_response` / `undo_declined`）、`action_next_hand` 客端請求下一盤與 `handleRedo` 房主同步；同步更新 `#p2pLobbyBox` 與 `helpCrypto` 文案誠實說明房主託管即時同步與座位遮蔽。
  - **規則終局與 UI 防呆**：`mcrmj-core.js` 於 `settleWins`／`finishDraw` 補上 `#rWinds`（1/2/4 圈）達 `winds * 4` 盤時標記 `matchComplete: true` 與 `totalHands`，結算彈窗顯示「全莊結束・最終排名」與「開新全莊（歸零）」按鈕；`Solo vs AI` 隱藏 `#seatConfigBox` 避免假可控；`#resetScoreBtn` 改為兩段確認防誤觸（R099）；強化 `.table-felt .act-btn.primary` 暖金視覺焦點；手機端（`≤959px`）拉足 `.mq-btn` / `.act-btn` / `.tab-btn` 至 `44px` 熱區（R100）、隱藏 `#clearSelBtn`（改點牌桌空白處取消選牌）並微放大 `.river-tile`。
  - **題庫與戰報分享**：於 `#modeDialog` 的 `#modeSegRow` 新增「8 番做牌題庫（8 題）」一級入口；`#resultShareBtn` 支援一鍵複製「和牌番型戰報摘要＋挑戰連結」。
  - **驗證全數通過（`v002`）**：`offline.mjs`、`verify.mjs`（16/16）、`stability-lint.mjs`（0 error / 0 warn）、`test-differential.mjs`、`test-properties.mjs`、`test-crypto-p2p.mjs`、`test-mutation.mjs`（12/12 KILLED）、`test-e2e-edge.mjs`（桌機 1280×800 與手機 390×844 皆 `0px` 溢位、4 分頁 P2P 隱私與離線單檔皆 0 error）、`stability-smoke.mjs`（5/5 gates）。
- **2026-12-27 版面與共通規範對齊（`layout-spec-fix`）**：
  - **桌機 `>= 960px` 左側 100% 全滿屏大牌桌**：對齊 `tripeaks-solitaire` 以 CSS Grid ＋ `.workspace { display: contents }` 將 `.topbar` 收進右側欄（`320px–344px`）最上方，左側從頂到底滿屏顯示牌桌，並置於 base CSS 之後確保 cascade 生效，自適應放大桌機手牌（`clamp(38px, 4.4vw, 62px)`、`3:4`）、牌河牌（`clamp(24px, 2.35vw, 33px)`）、副露與中央羅盤，保留 `verify.mjs` 語言選單寬度規則；手機 `390×844` 維持精簡頂列＋滿版牌桌＋底部 4 分頁與 `0px` 溢出。
  - **明確標示玩家門風／方位（18 語系同步）**：修正 `seatDisplayName()` 以實際門風（`(seat - dealerSeat + 4) % 4`）統一標示四家於座位、計分板、牌譜紀錄、牌河 `aria-label` 與結算明細（玩家顯示「東家（你）」／`East (You)` 等，對手顯示「南家／西家／北家」），消除先前座位風標與名稱不一致問題；同機傳玩防偷窺遮罩同步標示門風與座位號；`locales.js` 18 語系補齊 `east/south/west/north/seatYou`。
  - **消滅偽按鈕與結算彈窗 `×` 關閉鍵**：將 `#evalStatusTag` 由 `<span>` 改為真正可點擊切換的 `<button>`（同步更新 `aria-pressed` 與 `disabled`），點擊確實切換評估開關；於 `#roundResult` `.result-card` 右上角新增低調 `×` 關閉鈕（`#resultCloseBtn`，支援 RTL `inset-inline-end` 與 `Escape`），新增 `resultDismissed` 旗標確保關閉後不因重繪重彈，方便檢視殘餘牌面再決定下一步；`.tile-preview-strip` 與 `.risk-dot` 加 `pointer-events: none`。
  - **E2E 斷言補強與除錯**：修復 `tools/test-e2e-edge.mjs` `finally { process.exit(...) }` 吞掉例外之問題，並新增桌機頂部對齊與右欄收納、手牌放大（`>=50px`）、門風標籤一致、`#evalStatusTag` 真按鈕切換與 `#resultCloseBtn` 關閉持久性斷言。
  - **驗證全數通過**：`offline.mjs`、`verify.mjs`（16/16）、`stability-lint.mjs`（0 error / 0 warn）、`test-e2e-edge.mjs`（`desktop=0px`、`mobile=0px`、`de/ar=0px`、`p2p-4tab-privacy=OK`、`offline-file=OK`、`errors=0`）。
- **2026-12-27 Wave 2 規範對齊（`v006`）**：
  - 對齊 `MAHJONG-GAME-SPEC.md` 與 `taiwan-mahjong` `v006` 母版金絲雀（未更動 `mcrmj-core.js` / `mcrmj-ai.js`）：新增 `R163` 綠氈校準護眼主題（6 色票＋自訂 `<input type="color">`，相對亮度自動推導對比度 ≥ 7:1，18 語系完整，持久化至 `mcr-mahjong:state:v1`；深色模式下 34 張記牌矩陣、評估表、`.fan-badge.*`、`.result-match-banner`、`.status-pill.on`、`.result-crypto` 與 `.app-toast` 全面 token 化）；`#p2pLobbyBox` 補「連線大廳」標題與 `#p2pInviteBtn` 一鍵邀請 / QR 按鈕，移除 `#modeDialog` 重複外觀區塊（R141），將 `<select id="language">` 移入「？」外觀偏好消除 `header-language-select` 警告；補齊 R105 `@media screen`、`#appToast` 頂部安全區、`.room-input` 防縮水、升版 `v006` 重建 `offline.html` 並於 `test-e2e-edge.mjs` 補 CDP `setDownloadBehavior: deny`（R115）與連線大廳／R163 斷言。
  - **驗證結果（`v006`）**：`stability-lint`（0 error / 0 warn）、`verify.mjs`（16/16）、`test-differential.mjs`（81/81, 200 hands zero-sum）、`test-properties.mjs`、`test-crypto-p2p.mjs`、`test-mutation.mjs`（12/12 KILLED）、`state-test.mjs`（1000 games / 0 errors）、`stability-smoke`（8/8 gates）、`test-e2e-edge.mjs`（0px / errors=0）全數 PASS。
- **實機待測**：iOS Safari / Android Chrome 手機實機手感、PWA 安裝、WebRTC 跨網 NAT 穿透、以及未來 Beta 轉正式版 Persona QA。

## 已知限制與下一步
- 下一步：視 `gh-throttle` 與 GitHub API 狀態建庫推送並啟用 GitHub Pages，同步公開清單與進行線上 `smoke.mjs` 驗證。

## v007 回歸檢查

國標麻將支援自訂底分並分列放銃、自摸支付。保留標準 8 番門檻及原有練習玩法，風局依莊位顯示。開房與牌譜保留本桌分值。新增連線抽位定莊、擲骰切牆、按墩發牌及牌譜紀錄。

## v008 回歸檢查

單人新場由四家等機率抽莊。新場和續局分流，連莊、輪莊、牌譜與指定題目依原局面。驗收需涵蓋玩家及 AI 起莊，固定手牌測試另載指定牌譜。

## 2026-12-29 · wave3 MCR-MAHJONG-P2-001

按原題修正操作區與顯示，保留原規則，逐項核對網頁與離線版。 Chrome 本機網頁與離線檔、專案測試 16 項通過，靜態檢查無新增錯誤或警告。v009 僅本機預覽，未提交、未發布。

## T5 靜態回測 · v009

已處理 clipboard-missing-execcommand、css-grid-unbounded-single-col、i18n-undefined-key、moreapps-id-nonstandard。Chrome 網頁與離線版、專案測試 16 項及 strict 通過。沿用本機候選，未提交、未發布。

## 2026-12-30 · v009 擲骰開局

- 沿用本機候選版，未提交、未發布，Actions 維持暫停。莊家為東。第一次由東家擲兩骰，決定第二次擲骰者和開門牆。該家再擲兩骰，兩次點數合計決定跳過的墩數。每花一分，花分不湊八分起和。
- 真人手動擲，AI 自動。連線房主核對該手與指定座位。擲骰前不發手牌，略過動畫只影響自己的畫面。單機可直接略過。牌譜保留骰點與開門位置，舊牌譜不重擲。
- 已重建 offline.html。tools/verify.mjs 和 tools/points.test.mjs 通過，stability-lint 零錯誤與警告。Chrome 1280×800、390×844、離線單檔、同機四人加觀戰、觀戰者開局前離房後恢復單機牌牆均通過。連線測試每次等所有玩家收到當次擲骰狀態，驗證只有指定玩家能擲。未測實體手機與跨裝置 WebRTC。
- 參考[世界麻將組織 MCR](https://www.mindmahjong.com/adobe/MCR2021.pdf)。
- 六道驗收通過，AI 強度測試每組輪換 128 手，牌題 8/8。另跑 tools/state-test.mjs，1,000 局零錯誤。

## 2026-12-30 · v009 牌桌局況

- 圈風刻和門風刻各兩分，雙風四分。起和門檻不含花分，兩次骰點分列。牌桌常駐開門方位與加番提示，點整列可查明細。舊譜無骰點則開門未知。矮橫向視窗手牌改為單列。
- 本機候選，未提交或發布，Actions 維持暫停。已重建離線檔。六道驗收、stability-lint、桌機與手機尺寸、離線版、同瀏覽器四人加觀戰通過。未測實體手機或跨裝置 WebRTC。

## 2026-12-30 · v009 暗槓驗牌

- 牌桌與動作提示一律蓋住暗槓四張，紀錄只寫暗槓。胡牌或流局後，桌面與驗牌畫面都亮四張，紀錄可顯示牌名。明槓及加槓照常公開。有暗槓時到本手結束前暫停匯出完整牌譜，仍可匯入。
- 本次授權提交 v009 至 main 並發布至 https://peterkuo.github.io/mcr-mahjong/ ，封存 v008，Actions 維持暫停。桌機、手機尺寸、離線版與同瀏覽器四人加觀戰通過。未測實體手機或跨裝置 WebRTC。

## 2026-12-30 · v010 手機搶牌

- 真人回報小螢幕的搶牌按鈕被牌遮擋。限制牌河繪製範圍、獨立保留動作列與至少 44px 觸控區；短螢幕搶牌時暫收次要操作，短橫向手牌分區顯示。未改牌例、AI 或搶牌仲裁。
- 已重建離線檔。本機 Chrome 觸控模擬驗證吃與二次選組、碰、過，核對副露、輪到自己和兩段出牌。網頁 320×568、360×640、375×667、390×844、568×320、844×390、1280×800；離線檔 360×640、844×390。未測實體手機及跨機連線。本次授權提交 v010 至 main 並發布至 https://peterkuo.github.io/mcr-mahjong/ ，封存 v009。自訂 Actions 維持暫停。

## 2026-12-30 · v011 精簡牌桌

- 左上角改用「東風二」等短標籤，點按可看詳情。「開門」跟隨實際開門座位，舊牌譜缺開門資訊時不推算。移除獨立打出按鈕，同張手牌點兩次出牌，改點另一張只換選。保留國標番種與起和門檻。
- 四家牌河共用自適應牌寬，短橫向分開牌河與手牌。手機搶牌時將放大牌置於中央，載入牌譜清除前局提示。未變更玩法、計分或 AI。
- 已重建 offline.html。六道驗收、單元測試與密集牌河測試通過。Chrome 模擬手機直橫向及桌面，含 320×568、568×320、1280×720，也測試離線檔及同機五分頁連線。未測實體手機或跨機連線。本次授權提交 v011 至 main 並發布至 https://peterkuo.github.io/mcr-mahjong/ ，封存 v010。自訂 Actions 維持暫停。

## 2026-12-30 · v012 最新出牌置頂

- 出牌時收起前一次副露的放大提示及發光效果，保留已副露的牌組。放大出牌和牌河最新未被取走的牌均優先於副露提示，搶牌按鈕仍能操作。未改玩法及計分。
- 重建離線檔。驗收涵蓋 Chrome 模擬觸控，吃（兩種選組）和碰後立即點同張牌兩次，檢查牌面九點、舊提示、實際副露及按鈕。未測實體手機。本次授權提交 v012 至 main 並發布至 https://peterkuo.github.io/mcr-mahjong/ ，封存 v011。自訂 Actions 維持暫停。

## 2026-12-31 · v013 結算顯示胡牌與來源

- 結算上方放大實際胡牌，區分自摸、放槍、搶槓及一炮多響。攤牌時把該張牌移到手牌末端加金框，紀錄同步補牌名與來源。採用每位和牌者的 winUid，搶槓和與放槍分列。
- 已重建離線單檔，靜態檢查、單元測試與 --wins 測試通過。Chrome 模擬網頁 1280×800、390×844、320×568 和離線版 390×844。使用合成結算牌譜驗證顯示，未測實體手機。一般瀏覽器回歸測試通過，未修改計分或牌例。本次授權提交 v013 至 main 並發布至 https://peterkuo.github.io/mcr-mahjong/ ，封存 v012。自訂 Actions 維持暫停。
