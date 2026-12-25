# `mcr-mahjong` 6 道品質驗收報告（v001）

- **日期**：2026-12-25
- **專案**：國標麻將（`mcr-mahjong` · 81 番競技標準 · 麻將家族第五款）
- **版本**：`v001`（純休閒虛擬分數，零賭博、零外部 CDN）
- **總結論**：**ALL PASS（Gate 0 + Gate 1–6 全數通過）**

| 關卡 | 測試腳本 | 結果 | 實測指標摘要 |
| --- | --- | --- | --- |
| **Gate 0** | `node --test tools/verify.mjs` | **PASS** | `16 / 16` 通過（18 語系、無重複 ID、零 CDN、離線白名單與 `offline.html` 一致、無「重做」／「讓子」、R042 署名與意見箱連結、SW／preview 白名單、QR 呼叫檢查） |
| **Gate 1** | `node tools/test-differential.mjs` | **PASS** | `81 / 81` 番種齊全（`88:7, 64:6, 48:2, 32:3, 24:9, 16:6, 12:5, 8:9, 6:7, 4:4, 2:10, 1:13`）、五大原則（不重複／不拆移／不得相同／就高不就低／套算一次）、8 分起和門檻（花牌不計入）、`無番和 (8)` 含花驗證、200 局完整對局（191 和 / 9 流局、100% 零和） |
| **Gate 2** | `node tools/test-properties.mjs` | **PASS** | 144 / 136 張雙射守恆（含一炮多響 `ronTile: true` 不複製）、`Undo / Forward` 嚴格對稱、AI 視野零牌牆與暗牌外洩、8 題殘局共享 `used` Set 零重複 UID、牌譜 `#ioDialog` 匯出還原往返 |
| **Gate 3** | `node tools/calibrate-levels.mjs --deals 40` | **PASS** | 160 副複式四家輪換 / 對：`L3 vs 3×L1: +21.17 pts/hand (72 vs 2)`、`L4 vs 3×L2: +13.43 pts/hand (69 vs 73)`、`L6 vs 3×L3: +0.94 pts/hand (39 vs 106)`；做番殘局題庫 **`8 / 8 (100%)`** |
| **Gate 4** | `node tools/test-mutation.mjs` | **PASS** | **`12 / 12` 突變體全數擊殺（100%）**：含花牌計入起和、無番和點數錯誤、大三元／大四喜重複計分、一炮多響失效、非下家吃牌、自摸／點和底分錯誤、九蓮寶燈／連七對／七星不靠失效、AI 洩漏牌牆 |
| **Gate 5** | `node tools/test-crypto-p2p.mjs` | **PASS** | `1968ms`：144 張與 136 張 257-bit SRA 洗牌、頭尾摸牌／補花、竄改密文／偽造金鑰／質數不符攔截、同步宣告承諾綁定、觀戰零暗牌外洩、重放／亂序封包攔截、`胡＞槓／碰＞吃` 仲裁 |
| **Gate 6** | `node tools/test-e2e-edge.mjs` | **PASS** | Edge CDP 實測：桌機 `1280×800` 雙欄 `0px` 溢位、手機 `390×844` 雙排 `7+7`（14 張）與 4 分頁 `0px` 溢位、QR `<svg>` `180×180` 可見、81 番速查表 12 檔次、兩段式出牌、`↶ 悔棋 │ ↷ 前進`、`◎ 評估`、`#ioDialog`、按鈕活性檢查、損毀 `localStorage` 容錯、`de`/`ar` RTL 語系、雙分頁 `BroadcastChannel` P2P、`file://` 實開 `offline.html`、`0 Console/Page Error` |

## 驗收途中攔截並修復的關鍵問題

1. **特殊牌型自摸誤排除 `自摸 (+1)`**（Gate 1）：`isMenqing && isZimo` 原未檢查 `!excluded.has('fullyConcealedHand')`，已修正，確保 `九蓮寶燈`、`四暗刻`、`七對`、`十三么`、`全不靠` 自摸皆正確加計 `+1`。
2. **`detectWaitType` 對特殊牌型回傳空陣列**（Gate 3）：`十三么`、`全不靠`、`七星不靠` 原回傳 `[]` 導致 `scoreHand` 回傳 `null`，已改回傳 `[{ winIn: null, uniqueWaitType: null }]`。
3. **`無番和` 單一來源修正**（Gate 4）：`finalizeScore` 統一自 `FAN_PTS.chickenHand` 讀取並同步賦值 `fanNoFlower`，突變測試達成 12/12 擊殺。
4. **國標 `L5/L6` 鳴牌紀律與 160 副校準**（Gate 3 消融實驗）：經實測 `L3` 亂吃亂碰雖快但平均分較低，`Pure L3 discard + strictClaim` 為 `-3.63 pts/hand`，而 `L6 discard + strictClaim`（僅碰價值字牌或直接進合法 `>= 8 分` 聽牌才開副露）於 160 副複式輪換穩定領先 `3×L3`（`+0.94 pts/hand`、39 勝 vs 對手均 35.3 勝）。

## 已知限制與待實機事項

- iOS Safari / Android Chrome 實體手機單手操作手感、PWA 主畫面安裝與 WebRTC 跨網 NAT 穿透尚未實機測試（目前已完成 headless Edge 雙視窗模擬與同瀏覽器雙分頁 `BroadcastChannel` 驗證）。
- 本版尚未經過 `Beta` 轉正式版之 5 角色黑盒假人驗貨（Persona QA）。
