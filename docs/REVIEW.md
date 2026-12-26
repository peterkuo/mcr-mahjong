# 產品評審團審查意見：`mcr-mahjong`

> 修繕進度：已於 v002 完成 Top 3 與關鍵 Bug 修繕
> 審閱日期：2026-12-26｜審閱模式：多觀點產品評審團（唯讀審閱，未修改任何程式碼）
> 綜合評分：**78 / 100**（🟡 75-89 堪用待打磨）｜美學 83 · 介面合理性 71 · 極簡 76 · 傳播 72 · 護城河 88
> 一句總評：單機 81 番計分引擎與「◎ 評估」教練堪稱國標麻將精品，但 P2P 同步只寫半套還會明文外洩牌牆、選完圈數也永遠打不完，別讓未完工的連線拖垮了單機神作。

---

## 1. 一句總評與五維短評

> **一句總評**：單機 81 番計分引擎、13 張向聽與 L5/L6 鳴牌 AI 堪稱軍工級精品，但「零信任 P2P 連線」與「圈數終局結算」根本沒接完，把未完成的連線對戰塞進同一顆殼裡拖累了整體完成度。

| 評估維度 | 分數 | 犀利短評 |
| --- | :---: | :--- |
| 🎨 **美學質感（Aesthetics）** | **83** | 無印紙感配色、4 種護眼桌布與純 SVG 牌面極為耐看，但主按鈕 `#discardBtn` 與次按鈕幾乎同色、手機牌河縮到 `19×25px`。 |
| 🖐️ **互動與介面合理性（UX / Ergonomics）** | **71** | 兩段點牌防誤觸與手機 `7+7` 雙排手牌很順手，但 P2P 同步只播半套、會洩漏牌牆、`#room=` 連結無效，且選 1/2/4 圈永遠打不完。 |
| ✂️ **KISS 極簡克制（Minimalism）** | **76** | 開頁 1 秒直接可打、81 番速查表乖乖收進 `?`，但頂部與 `#modeDialog` 難度選單雙軌打架、手機同時堆兩排底部工具列。 |
| 🚀 **傳播與分享（Virality）** | **72** | 純 JS SVG QR 與 18 語系離線單檔基底很好，但 `#resultShareBtn` 只吐冰冷網址與整包 JSON 牌譜，缺乏可炫耀的番型戰報。 |
| 🛡️ **差異化護城河（Moat）** | **88** | 完整 81 番＋五大原則圖論「套算一次」求解＋花牌不計 8 分起和＋L6 嚴格鳴牌紀律與 8 題殘局，技術深度遙遙領先同類網頁麻將。 |

---

## 2. 七問直擊

### 2.1 賣點是什麼？
- **核心定位**：針對**國標麻將（MCR 81 番競技標準）初學者與進階玩家**，提供零伺服器、免安裝、可離線的「精算計番＋即時打牌教練（`◎ 評估`）＋ 8 番做牌練習題庫」。
- **最受益情境**：
  1. 想練國標 8 分起和（不靠花牌硬湊）、避免錯吃錯碰破壞門清大番的實戰訓練；
  2. 被 81 番「不重複、不拆移、不得相同、就高不就低、套算一次」五大原則搞瘋時，開桌實測或拿殘局驗證計分。
- **賣點模糊／重疊風險**：對外視覺與模式選單想一次包辦「單人練習、傳機對戰、WebRTC P2P 加密連線、題庫」，結果 **單機訓練是 92 分精品、P2P 連線卻是 40 分半成品**，反而稀釋了「最強國標麻將練習器」的清晰定位。

---

### 2.2 功能有達到宣稱嗎？（功能核實）
逐條核對 `README.md`、`docs/HANDOFF.md` 與介面按鈕 vs 實際 JS 實作：

1. **【實測過關】81 番引擎、五大原則與 AI 隔離（`mcrmj-core.js`、`mcrmj-ai.js`）**：
   - `FAN_TABLE` 齊備 12 檔次 81 番，花牌 `+1` 確實與 `fanNoFlower >= minFan` 嚴格分離；`ronTile: true` 一炮多響不複製手牌；`makePublicView` 嚴格遮蔽牌牆與他家暗牌與暗槓；`L5/L6` `strictClaim` 與 `inspectTenpaiWaits` 皆有完整實作。
2. **【嚴重落差】Online P2P 與「Zero-trust SRA Mental Poker」為半成品（`app.js` L759–820、L885–922）**：
   - **並未真正多人 SRA 洗牌**：`startP2P` 呼叫 `startNewHand({ useCrypto: true })`，實際是在**房主單機內自跑** `MP.runFullProtocol(['P0','P1','P2','P3'], ...)`，並未透過 WebRTC 做多方金鑰交換。
   - **牌牆與暗牌直接明文外洩給對手**：`onPeerJoin` 只對 `spectator` 呼叫 `makeSanitizedSnapshotForSpectator`，對一般玩家直接 `transport.sendTo(peerId, { type: 'sync_state', state: snapshot })`，把**整副 `state.wall` 與三家暗牌**一次傳給加入者。
   - **實戰首輪即不同步**：`onPeerJoin` 把所有加入玩家寫死 `assignedSeat: 1`；更嚴重的是 `app.js` 只有 `performHumanDiscard` 與 `submitHumanClaim` 會呼叫 `activeTransport.broadcast(...)`，而 **AI 出牌／吃碰決策（`scheduleAiIfNeeded`）、人類自摸／暗槓／加槓（`zimoBtn` / `kongSelfBtn`）、結算「下一局（`resultNextBtn`）」完全沒有廣播**，且客端 `!isHost` 直接跳過 AI 排程，雙人真實對戰輪到 AI 或暗槓立即卡死。
3. **【功能漏接】分享房號 URL `#room=ABCD` 無法自動入房（`app.js` L974、L1371–1387）**：
   - `buildShareUrl()` 會產生 `#rules=...&room=ABCD`，`parseInitialRoute()` 也解析出了 `room`，但 **`init()` 完全無視 `route.room`**，朋友打開連結只會直接開單人局，既不會預填 `#joinRoomInput` 也不會開啟房號視窗。
4. **【規則半套】`#rWinds`（1 圈 4 盤 / 2 圈 8 盤 / 4 圈 16 盤）永遠打不完（`mcrmj-core.js` L1538、L1681）**：
   - 規則裡有選圈數，但 `settleWins` 與 `finishDraw` 只持續遞增 `handNumber + 1` 與輪轉 `roundWind`，從未檢查是否已達 `rules.winds * 4` 局並結算整場勝負。
5. **【假控制／誤導】`#modeDialog` 在「單人 vs AI」仍顯示 `#seatConfigBox` 且靜默覆寫（`app.js` L903、L1018）**：
   - 切換 `#modeSegRow` 到 `Solo vs AI` 時，下方 4 家「人類／AI 與個別 Lv」設定格 `#seatConfigBox` 依然亮著可調；但按下 `#applyModeBtn` 時 `if (playMode === 'solo') seatTypes = ['human', 'ai', 'ai', 'ai']` 直接忽略玩家剛調好的設定。
6. **【P2P 狀態分裂】多人模式「悔棋（`handleUndo`）」只改本機（`app.js` L942）**：
   - `playMode === 'p2p'` 時點 `#undoBtn` 會跳出 `#undoReqDialog`，請求者自己點「接受」就直接回溯本機 `state`，並未透過 `activeTransport` 向對手請求同意，直接分裂雙方牌局。

---

### 2.3 操作方式、任務流程與介面配置合理且最佳化了嗎？
- **端到端主流程診斷**：
  1. **打開 → 開局**：零遮罩直接進入東一局可出牌，桌機雙欄、手機 `7+7` 雙排手牌與 `0px` 水平溢出表現優秀。
  2. **選牌 → 出牌（桌機與手機）**：兩段點擊（點一下浮起預覽 `#tilePreviewStrip` 並亮起四家牌河同張 `.river-tile.highlight`，再點一下打出）極佳。但 **`#discardBtn`（`.table-felt .act-btn.primary`）與 `#hintBtn` / `#clearSelBtn` 視覺幾乎完全一樣**（都是米白底深字），缺少單一強調色焦點。
  3. **練習核心斷鏈**：招牌賣點「8 番做牌題庫（`#puzzleBtn`）」藏在右側欄「紀錄（Record）」分頁的標頭小按鈕（`min-height: 28px`），**手機端必須點底部 `紀錄` 分頁才看得到**，新手開局 10 分鐘都不會發現有題庫可練。
  4. **復盤流程落差**：牌局結束彈窗 `#roundResult` 的「復盤（`#resultReplayBtn`）」按下去只是關閉彈窗、跳去純文字清單 `#moveLog`（例如 `東 3m`、`南 碰 5p`），沒有「上一手／下一手」視覺化牌桌回放，與玩家認知的復盤有落差。
- **人體工學與防呆**：
  - **危險鍵無防呆**：計分板右上角 `#resetScoreBtn`（「歸零」）距離高頻操作的 `side-toolbar` 與 `side-tabs` 很近，一鍵立即清空 `scoresSolo` / `scoresMulti` 持久化總分，無確認也無 Undo。
  - **手機熱區未達 44px**：`style.css` `@media (max-width: 959px)` 中 `.mq-btn`（`↶ ↷ ◎ ↺ ☰`）僅 `32px` 高、`.act-btn` 與 `.tab-btn` 僅 `40px` 高，低於 44px 拇指舒適門檻；且牌桌下半部同時出現 `.mobile-quick-bar` ＋ `.hand-actions` ＋ `.mobile-tabs` 三條列，把中央四河牌桌壓縮到 `.river-tile` 僅 `19×25px`（看不清字紋得靠眼睛猜）。

---

### 2.4 KISS 了嗎？最簡了嗎？
- **5 秒直覺度**：盤面乾淨，但細節露出工程師思維：
  1. **雙套難度選單打架**：頂部 `#levelSelect` 一次改 4 席 `Lv.1–6`，但 `#modeDialog` 裡的 `#seatConfigBox` 又能每席單獨設 `Lv.1–6`，兩處文案與行為未區分「預設電腦難度」與「自訂各家」。
  2. **技術黑話未收斂**：`#ruleTag` 顯示 `144 · MCR 81 · ≥8 · B8`、`#trackerSummary` 寫 `136`（對剛看到 144 的新手有疑問，未註明不含 8 張花牌）；`#p2pLobbyBox` 第一句就寫「Zero-trust 144-tile Mental Poker (SRA) wall」，對一般牌友屬於無感工程術語。
  3. **手機介面控制項過密**：整頁 DOM 含 64 顆按鈕、9 個 `<select>`，手機主畫面把 `↶ ↷ ◎ ↺ ☰` 與 `出牌 提示 取消` 與 `牌桌 記牌 紀錄 評估` 全部攤在底部，應該能合併瘦身。

---

### 2.5 有更好的做法嗎？
1. **誠實聚焦「單機競技訓練 ＋ 殘局挑戰」主軸，並把 P2P 分流或補齊**：
   - 與其維持一個「AI 會卡死、牌牆會全包傳送、房號連結無效」的假零信任 P2P，不如 **(A) 短期先在介面誠實標註「實驗性雙人房（無 AI 補位）」或把尚未打通的多人同步先收進實驗開關，同步補齊 `zimo`/`kong`/AI 回合廣播與去牌牆過濾**；或者 **(B) 把精力押注在最穩的 8 題殘局擴充＋每日一題 MCR 做番挑戰（帶 `#puzzle=` 分享挑戰連結）**，這才是免伺服器架構最能發光的方向。
2. **把「題庫（`#puzzleBtn`）」拉到一級入口（`modeBadge` 旁或 `#modeSegRow` 第 4 顆）**：
   - 將「單人 vs AI / 傳機對戰 / 線上 P2P / 8 番做牌題庫」放進同一個頂層模式架構，玩家打開 `☰ 模式` 就能直接切進題庫，不用去 `紀錄` 分頁翻小按鈕。
3. **手機牌桌空間釋放**：
   - 手機「牌桌」分頁時，將 `.mobile-quick-bar` 的 `↺ 新局`、`☰ 模式` 合併或精簡，將「取消選牌（`#clearSelBtn`）」收掉（再點一下已浮起的牌或點空白桌布即可取消，不需佔一顆按鈕），把省下來的垂直高度還給 `.river-tile` 與 `.hand-actions`（拉回 `44px`）。

---

## 3. 六大評審犀利點評

- 🎨 **美學與視覺總監**：和紙綠桌布與自繪 SVG 牌面非常耐看，完全沒有廉價手遊感；但 `#discardBtn`（`#f4f1e8`）跟旁邊 `#hintBtn`（`rgba(251,249,244,0.92)`）長得像雙胞胎，牌桌主強調色該留給唯一行動鍵（例如深琥珀或金線框高對比按鈕）。
- 🖐️ **互動／流程與介面合理性審查員**：兩段點牌＋牌河同張高亮的手感很棒，但 `applyModeBtn` 在單人模式下把使用者在 `#seatConfigBox` 調好的座位靜默歸零、加上 `#resetScoreBtn` 一按就清空累計分數還沒有 Undo，這兩個都是經典的「使用者被陰了還不知道」的互動地雷。
- ✂️ **80/20 減法極簡師**：手機底端同時擺「快速列 5 顆＋動作列 3 顆＋主分頁 4 顆」共 12 顆按鈕太重了；`#clearSelBtn` 完全是多餘按鈕（點擊別張或點牌桌就該取消），`#levelSelect` 若只在單人有效，也該跟 `#seatConfigBox` 統一成單一來源。
- 🚀 **病毒傳播與分享顧問**：你們有現成的 `qr.js` 跟 8 題殘局，結果 `#resultShareBtn` 打開竟然還是貼整串 URL 跟幾 KB 的 JSON 牌譜！如果能一鍵複製「我在國標麻將和出【大三元＋混一色 94 番】附帶這局殘局連結」，分享轉換率會直接翻倍。
- 😈 **魔鬼代言人**：號稱「Zero-trust 144-tile Mental Poker (SRA)」，結果 `app.js` 是房主本機跑完 `runFullProtocol` 再把整個 `state.wall` 明文 `sendTo` 給對手，而且房主 AI 出牌根本沒廣播、客端硬綁 `seat 1`——這在真實網路上打不完一巡！另外選了「一圈 4 盤」打到第 5 盤還在繼續，測試腳本沒抓到因為 E2E 沒打完整圈。
- 🎯 **領域／目標族群專家**：國標玩家最痛的不是不會摸牌，是「差一張進聽卻不知道有沒有湊滿 8 分」。你們在 `◎ 評估` 做出 `meetsMinFan` 綠/紅標與 L6 `strictClaim` 真的打到痛點，唯獨 81 番速查表藏在 `?` 最底下、做牌題庫藏在 `紀錄` 分頁小鈕，最吸粉的教學武器全被埋在深處。

> **🔥 評審團核心衝突標記**：
> - **✂️ 極簡師** 主張把頂部 `#levelSelect` 與手機 `.mobile-quick-bar` 的 `↶ ↷ ◎` 全部收進 `?` 或選單，以還給手機牌河呼吸空間；
> - **🎯 領域專家** 反對拔掉牌桌上的 `◎ 評估` 與 `↶ 悔棋 │ ↷ 前進`，指出依麻將家族規範這是訓練型玩家每一巡都要按的高頻工具，折衷解法是**保留 `↶` `↷` `◎`（精簡掉手機快速列的 `↺`、`☰` 與動作列的 `取消`），把高度還給牌河與 44px 熱區**。

---

## 4. 🏆 Top 3 最該改的高槓桿升級建議

1. **【投入中 × 止血必改】修補 P2P 同步斷鏈、脫敏 `sync_state` 並接上 `#room=` 自動入房**
   - **位置**：`app.js`（`startP2P`、`onPeerJoin`、`handleP2PMessage`、`scheduleAiIfNeeded`、`zimoBtn`/`kongSelfBtn`、`init`）。
   - **改法**：(1) `onPeerJoin` 發送 `sync_state` 時移除 `state.wall` 與其他玩家暗牌（僅傳該座位自己的手牌）；(2) 將 host 端的 AI 出牌／鳴牌、人類 `zimo`/`ankan`/`kakan` 與 `resultNextBtn` 全數納入 `broadcast`；(3) 為加入玩家動態分配尚未佔用的座位（1→2→3）而非寫死 `1`；(4) `init()` 若偵測到 `route.room`，自動開啟 `#modeDialog` 切至 P2P 並預填 `#joinRoomInput` 觸發加入（或提示一鍵加入）。在完成多方真實 SRA 握手前，將 `#p2pLobbyBox` 文案誠實改為「房主託管即時連線（觀戰自動遮蔽暗牌）」，避免過度宣稱。
2. **【投入極小 × 爽度極高】清掉 UI 假控件與危險誤觸（`#seatConfigBox`、`#resetScoreBtn`、主按鈕對比）**
   - **位置**：`app.js`（`syncModeDialogFromState`、`#modeSegRow`、`#resetScoreBtn`）與 `style.css`（`.table-felt .act-btn.primary`）。
   - **改法**：(1) 選 `Solo vs AI` 時隱藏 `#seatConfigBox`，避免調了無效；(2) `#resetScoreBtn` 改為兩段式確認（如第一次點變「確定歸零？」3 秒後復原）或加入 Toast 復原；(3) `.table-felt .act-btn.primary` 改用高辨識暖金／深琥珀強調色（例如 `#e8b954` 底配 `#231c0b` 字），讓「出牌」在綠桌上真正成為唯一視覺焦點。
3. **【投入小 × 留存與傳播翻倍】把「做牌題庫」拉出深層分頁 ＋ 結算加入戰報摘要複製 ＋ 實作 `#rWinds` 終局結算**
   - **位置**：`index.html`（`#modeSegRow` 或 `#hand-actions`/頂欄）、`app.js`（`openShareDialog` / `resultShareBtn`）、`mcrmj-core.js`（`settleWins` / `finishDraw`）。
   - **改法**：(1) 在 `#modeDialog` 模式列或開局選單直接並列「8 番做牌題庫（8 題）」入口；(2) 若處於結算畫面按 `#resultShareBtn`，預設提供一鍵複製「戰績摘要文字（含和牌番種與總分＋挑戰連結）」，而非只給空白網址或巨大 JSON；(3) `mcrmj-core.js` 在 `handNumber >= rules.winds * 4` 結束時於 `#roundResult` 顯示「全莊結束・最終排名」徽章與新局歸零選項。

---

## 5. 💎 最值得保留、千萬別改壞的原亮點

1. **81 番計分引擎＋圖論「套算一次」與 8 分起和門檻（`mcrmj-core.js`）**：五大原則判斷嚴謹，尤其花牌 `+1` 與 `無番和 (8)` 嚴格隔離於 8 分起和門檻之外，還附帶 12 體突變測試 100% 擊殺防護，是全專案最硬核的資產。
2. **「`◎ 評估`」內的 `projectedMaxFan` 與 L6 `strictClaim` 國標策略（`mcrmj-ai.js`）**：不只算向聽數與進張（ukeire），還直接預估聽牌是否達標 `≥ 8 分` 並用綠／紅徽章提示，L5/L6 AI 更懂得為門清大番忍住不亂吃碰，完全切中國標競技靈魂。
3. **兩段點牌＋四家牌河同張高亮＋手機 `7+7` 雙排手牌（`app.js`、`style.css`）**：在 `390×844` 窄螢幕下 14 張純 SVG 手牌依然大張可辨、零水平溢出、點擊一次即時高亮四家棄牌河對應張數，單機操作體驗極為紮實。

---

## 6. 📋 給開發窗口的討論起手式（精準改版指令）

> **可直接貼給 `mcr-mahjong` 開發窗口的改版討論起手式：**
>
> 「請針對 `mcr-mahjong` 進行 v002 打磨，優先處理這 4 件實戰與體驗落差：
> 1. **P2P 同步補完與去牆脫敏（高優先）**：`app.js` 的 `onPeerJoin` 請勿把 `state.wall` 與他家暗牌放進 `sync_state`（改依座位只傳該家手牌）、動態分配座位別寫死 `assignedSeat = 1`；把 `scheduleAiIfNeeded` 的 AI 出牌/鳴牌、`zimoBtn`/`kongSelfBtn`、及 `resultNextBtn` 補齊 `activeTransport.broadcast`（或先明確限制純 4 真人/無 AI 補位），並把 `init()` 中已解析但未使用的 `route.room` 接到自動預填 `#joinRoomInput` 入房，且 `handleUndo` 在 P2P 模式須經遠端同意才套用；同步修正 `#p2pLobbyBox` 文案勿過度宣稱跨機 SRA 握手。
> 2. **規則與防呆補齊**：`mcrmj-core.js` 補上 `#rWinds`（`1/2/4` 圈）打滿後的「全莊終局總結算」標記；`app.js` 在 `Solo vs AI` 隱藏 `#seatConfigBox` 避免假可控；`#resetScoreBtn` 加上二次確認防誤觸。
> 3. **首屏視覺焦點與手機熱區**：強化 `style.css` `.table-felt .act-btn.primary`（`#discardBtn`）對比色成單一視覺焦點；手機端拿掉 `#clearSelBtn`（再點選中牌或桌布取消）與重複快速鍵，把 `.act-btn` / `.mq-btn` 高度拉足 `44px` 並微放大 `.river-tile`。
> 4. **題庫與戰報傳播**：把 `#puzzleBtn` 從 `紀錄` 分頁拉到 `☰ 模式`（或一級入口）提高能見度，並讓 `#resultShareBtn` 在結算時能一鍵複製『番型戰績摘要＋挑戰網址』。」
