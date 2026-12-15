# game-tetris

Deterministic $10 	imes 20$ HTML5 Canvas Tetris engine written in strict TypeScript, implementing the Super Rotation System (SRS) wall-kick specification, unbiased 7-bag piece permutation, lock-delay gravity curves, and persistent local high-score tracking.

Live Demo: `https://jmjlabs.github.io/game-tetris/`

---

## System Intention & Functional Specification

The engineering goal of `game-tetris` is to implement a complete, rule-accurate falling-block matrix puzzle engine with deterministic state transitions and zero external runtime dependencies:

1. **Menu, Help & High-Score Screen:** Renders an interactive entry screen detailing control bindings and top local records before transitioning into live play, with full support for quitting or restarting after top-out.
2. **Block-Framed $10 	imes 20$ Matrix & HUD:** Renders the canonical 10-column by 20-row playfield enclosed in a block-masonry border alongside live Score, Level, Lines Cleared, Hold slot, and 3-piece Next preview queue.
3. **7 Standard Tetrominoes (`I`, `O`, `T`, `S`, `Z`, `J`, `L`):** Spawns pieces inside a 2-row hidden skyline buffer using a 7-bag permutation generator and advances downward under level-scaled gravity until resting on the floor or locked stack.
4. **Full 6-Action Player Control:** Supports horizontal translation, clockwise & counter-clockwise rotation with SRS wall kicks, soft-drop acceleration, instant hard-drop locking (with landing ghost projection), and single-swap-per-lock piece holding.
5. **Line Compaction, Scoring & Top-Out Termination:** Detects and removes 1–4 simultaneous completed horizontal rows, shifts upper rows downward, scales gravity speed every 10 lines, and transitions to `GAME_OVER` upon spawn block-out or skyline lock-out.

---

## Architecture & Data Flow

```text
+------------------------+     +---------------------------+
| TetrisInputController  |     |  requestAnimationFrame    |
| (Move/Rotate/Drop/Hold)|     |   (Variable Frame Delta)  |
+-----------+------------+     +-------------+-------------+
            |                                |
            v                                v
+--------------------------------------------------------------------------+
|                            TetrisEngine (FSM)                            |
|  [Status: MENU -> PLAYING <-> PAUSED -> GAME_OVER]                       |
|  - Gravity accumulator (Guideline exponential level curve)               |
|  - 500ms grounded lock delay (capped at 15 move/rotate resets)           |
+------------+-------------------------+----------------------+------------+
             |                         |                      |
             v                         v                      v
+------------------------+  +---------------------+  +---------------------+
|   SevenBagGenerator    |  |     MatrixBoard     |  |   TetrisRenderer    |
| - Fisher-Yates 7-bag   |  | - 10x22 cell matrix |  | - Block border frame|
| - 3-piece lookahead    |  | - SRS kick probes   |  | - Ghost projection  |
+------------------------+  | - O(R*C) row clear  |  | - Menu/GameOver UI  |
                            +----------+----------+  +---------------------+
                                       |
                                       v
                            +---------------------+
                            | TetrisAudio (Synth) |
                            +---------------------+
```

---

## Module Responsibilities

| Module | Path | Responsibility |
| :--- | :--- | :--- |
| **Types & Contracts** | `src/types.ts` | Tetromino enums, 4-state rotation orientation types, configuration constants, and immutable snapshot schemas. |
| **Tetromino & SRS Tables** | `src/tetromino.ts` | Canonical 4-orientation local block tables for all 7 pieces, `JLSTZ` and `I` SRS wall-kick offset matrices, and `SevenBagGenerator`. |
| **Matrix Board** | `src/board.ts` | $10 	imes 22$ cell grid (20 visible + 2 skyline buffer rows), collision checks, piece locking, and single-pass completed-row compaction. |
| **Simulation Engine** | `src/engine.ts` | Menu/Play/Pause/GameOver FSM, level gravity formula, 500 ms lock-delay timer with infinite-stall cap, scoring, and `localStorage` leaderboard. |
| **Canvas Renderer** | `src/renderer.ts` | HiDPI 2D Canvas renderer drawing the block-bordered playfield, ghost landing outline, Hold/Next mini-previews, and Help/Game-Over overlays. |
| **Input & Audio** | `src/input.ts`, `src/audio.ts` | Non-repeating rotation/hard-drop keyboard bindings and procedural Web Audio sound cues. |

---

## Design Decisions & Trade-offs

1. **Super Rotation System (SRS) 5-Point Wall-Kick Tables vs. Naive Center Rotation**
   - *Decision:* Evaluate all 5 standard SRS offset translations (`(0,0)` plus 4 fallback kicks) for both `JLSTZ` and `I` pieces on every CW/CCW rotation.
   - *Trade-off:* Adds static lookup tables (~40 coordinate pairs), but prevents pieces from getting stuck flush against walls or floor overhangs and enables modern tuck/spin maneuvers.
2. **500 ms Lock Delay with 15-Reset Cap vs. Instant Contact Locking**
   - *Decision:* Separate vertical gravity contact from piece locking using a `0.5s` ground timer that resets on valid lateral moves or rotations up to `maxLockResets = 15`.
   - *Trade-off:* Essential for playability at Level 10+ where pieces fall across 20 rows in milliseconds, while the 15-reset ceiling strictly prevents infinite stalling.
3. **2-Row Hidden Skyline Buffer (`10x22` Internal Grid) vs. `10x20` Clamped Grid**
   - *Decision:* Allocate 22 internal rows while rendering the bottom 20 visible rows.
   - *Trade-off:* Allows newly spawned pieces at rows `1..2` to rotate cleanly even when the visible stack reaches row 19, matching authentic arcade behavior and distinguishing spawn block-out from skyline lock-out.

---

## Time & Space Complexity

| Operation | Time Complexity | Space Complexity | Notes |
| :--- | :---: | :---: | :--- |
| 7-Bag Piece Draw | $O(1)$ amortized | $O(1)$ | Fisher-Yates shuffle over 7 elements once every 7 spawns. |
| Move / SRS Rotation Check | $O(1)$ | $O(1)$ | At most 5 kick candidates $	imes$ 4 blocks $= 20$ grid lookups. |
| Ghost Landing Projection | $O(R)$ | $O(1)$ | Scans downward at most $R \le 22$ rows for 4 blocks. |
| Line Clear & Compaction | $O(R \cdot C)$ | $O(R \cdot C)$ | Single filter pass over $22 	imes 10 = 220$ cells on piece lock. |
| Canvas Render Pass | $O(R \cdot C)$ | $O(1)$ | Fixed 200 playfield cells + 44 border bricks + HUD previews. |

---

## Edge Cases Handled

- **Wall & Floor Rotation Clipping:** Rotating a vertical `I` or `T` piece flush against column `0`, column `9`, or the floor probes SRS kicks so the piece shifts inward/upward instead of silently failing to rotate.
- **Infinite Lock-Delay Stalling ("Infinity" Exploit):** Capping lock-timer resets at 15 moves per piece forces eventual locking even if a player oscillates left/right or spins continuously on the stack.
- **Skyline Lock-Out vs. Block-Out:** Games terminate cleanly both when an incoming tetromino overlaps existing stack cells on spawn (*Block-Out*) and when a piece locks completely inside the 2-row buffer above the visible matrix (*Lock-Out*).
- **Key-Repeat Accidental Double Drops:** `Space` (Hard Drop), rotation keys, and `Hold` ignore synthetic browser `KeyboardEvent.repeat` pulses so holding `Space` never drops two consecutive pieces unintentionally.
- **Double-Hold Infinite Swap Prevention:** `canHold` latches `false` after a swap and only re-arms once a piece locks onto the matrix.

---

## Usage & Verification Commands

```bash
# Install dependencies
bun install

# Typecheck strict TypeScript (zero emit)
make lint

# Run unit & integration test suite
make test

# Build production static bundle into ./dist
make build

# Preview production bundle locally
make serve
```

---

## Key Engineering Learnings

- **Coordinate Handedness in SRS Tables:** Canonical Tetris Guideline kick tables define $+Y$ upward, whereas Canvas/matrix rows index $+Y$ downward; negating the vertical kick delta at table definition time avoids subtle upside-down floor kicks.
- **7-Bag Permutations Improve Perceived Fairness:** Pure uniform `Math.random()` frequently produces 30+ piece `I`-bar droughts; generating shuffled 7-element bags bounds the maximum gap between two `I` pieces to 12 spawns while preserving unpredictability across bag boundaries.
- **Separating Visible Viewport from Simulation Matrix:** Treating the top 2 buffer rows as first-class board memory eliminates special-case boundary branches during high-stack rotations.

---

## License

MIT License © 2026 Jinto Josan / jmjlabs
