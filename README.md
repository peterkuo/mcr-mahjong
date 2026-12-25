# Guobiao Mahjong (`mcr-mahjong`) · 國標麻將（81 番競技標準）

Zero-server, zero-CDN, pure-leisure **Guobiao / MCR (Mahjong Competition Rules)** static Web App — the 5th title in the `TaiOne` Mahjong family (aligned with the `taiwan-mahjong` master template).

## Highlights

- **144-Tile Standard Deck with Auto-Flowers**: Pure embedded SVG tiles (`uid 0..143`) with toggleable corner numeric/letter indices (`1m`, `2p`, `3s`, `E/S/W/N/C/F/B`, `S1–S4 / F1–F4`) and 4 eye-care felt themes.
- **Complete 81-Fan MCR Scoring Engine** (`mcrmj-core.js`): All 12 tiers (88 / 64 / 48 / 32 / 24 / 16 / 12 / 8 / 6 / 4 / 2 / 1) enforcing all 5 official principles (**Non-Repeat, Non-Separation, Non-Identical, Account-Highest, Once-Only**).
- **Strict 8-Point Minimum Win (Flowers Excluded)**: Flowers add `+1 pt` each but never count toward the 8-point minimum threshold; **Chicken Hand (`無番和`, 8 pts)** triggers cleanly when non-flower fan is zero.
- **Standard MCR Payment**: Self-draw pays `(fan + flower + base)` from all 3 opponents; Ron pays `(fan + flower + base)` from discarder and `base` (`8`) from the other 2 players (virtual points only, zero gambling).
- **Special Hands Supported**: Seven Pairs (`七對`), Seven Shifted Pairs (`連七對`), Thirteen Orphans (`十三么`), Lesser & Greater Honors and Knitted (`全不靠` / `七星不靠`), Knitted Straight (`組合龍`), Nine Gates (`九蓮寶燈`).
- **Lv.1–L6 Calibrated AI & `◎ Eval` Assistant**: Exact 13-tile Pareto shanten (standard + 7P + 13O + knitted + knitted straight), ukeire, **projected fan vs 8-point gate check**, and dynamic genbutsu/suji/kabe defense. Strict information isolation (`makePublicView`).
- **4 Play Modes & Zero-Trust SRA P2P**: Solo vs AI, Pass & Play (anti-peek curtain), Online P2P (257-bit SRA commutative encryption + simultaneous claim arbitration + spectator filter), and 8 curated MCR 8-fan pattern puzzles.
- **Desktop Dual-Pane & Mobile 4-Tab Layout**: `1280×800` single-page dual-pane and `390×844` full-viewport two-row `7+7` hand with bottom 4 tabs (`Table / Tracker / Record / Eval`) and `0px` horizontal overflow.
- **18 Languages, `#ioDialog`, QR Share & Offline HTML**: Full `MCR-MAHJONG-RECORD v1` export/download/paste restore, pure-JS SVG QR sharing, 81-fan quick reference in Help, and self-contained `offline.html` (`Ctrl+S` / `⌘S`).

## Install to Home Screen

- **iPhone / iPad (Safari)**: Open the live URL → tap **Share** → **Add to Home Screen** → **Add**.
- **Android (Chrome)**: Open the live URL → tap **⋮** → **Install** or **Add to Home screen**.

## Local Commands

```powershell
node tools/offline.mjs
node --test tools/verify.mjs
node tools/test-differential.mjs
node tools/test-properties.mjs
node tools/calibrate-levels.mjs --deals 24
node tools/test-mutation.mjs
node tools/test-crypto-p2p.mjs
node tools/test-e2e-edge.mjs
node tools/preview.mjs
```

## License

MIT License — © 2026 TaiOne. Virtual points only; no real money or gambling.
