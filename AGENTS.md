# `mcr-mahjong` 專案規範（國標麻將 · 81 番競技標準）

- 本專案隸屬 `C:\projects\webApp` 獨立儲存庫（預設分支 `main`），遵守 `webapp-kit` 共用規範與 `webapp-kit/docs/MAHJONG-GAME-SPEC.md` 麻將家族憲法（以 `taiwan-mahjong` 為母版）。
- 使用繁體中文（台灣）。
- 核心規格：
  - 標準 144 張有花（`uid 0..143`：萬 `0..35`、筒 `36..71`、條 `72..107`、東南西北中發白 `108..135`、春夏秋冬梅蘭竹菊 `136..143`）；亦提供無花 136 張切換。
  - 完整國標 **81 番**精確計分引擎（`mcrmj-core.js`）與五大計分原則（不重複、不拆移、不得相同、就高不就低、套算一次）。
  - **8 分起和門檻（花牌每張 +1 分，但絕不計入 8 分起和分！）**；變體開關支援 8 分標準 / 4 分新手 / 0 分練習、單圈 4 盤 / 兩圈 8 盤 / 四圈 16 盤、截胡 / 一炮多響。
  - 一炮多響守恆：放槍牌唯一留於放槍者牌河並標記 `ronTile: true`，絕不複製進多位贏家手牌。
  - 統一用語：`↶ 悔棋 │ ↷ 前進`（禁用「重做」）、輔助評估「◎ 評估」（禁用「讓子」）。
  - 純休閒虛擬分數，零賭博、零外部 CDN、零執行期外連。

## 常用指令

```powershell
# 重建單檔離線版 offline.html
node tools/offline.mjs

# Gate 0: webapp-kit 靜態與離線驗證
node --test tools/verify.mjs

# Gate 1..6 完整麻將品質驗收
node tools/test-differential.mjs
node tools/test-properties.mjs
node tools/calibrate-levels.mjs --deals 24
node tools/test-mutation.mjs
node tools/test-crypto-p2p.mjs
node tools/test-e2e-edge.mjs

# 本機預覽
node tools/preview.mjs
```
