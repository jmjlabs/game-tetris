import { MatrixBoard } from "./board";
import {
  SevenBagGenerator,
  getPieceBlocks,
  getWallKicks,
  nextRotationState,
} from "./tetromino";
import type {
  ActivePiece,
  Point,
  RotationDirection,
  ScreenStatus,
  TetrisConfig,
  TetrisEvent,
  TetrisSnapshot,
  TetrominoType,
} from "./types";

export const DEFAULT_TETRIS_CONFIG: TetrisConfig = {
  cols: 10,
  visibleRows: 20,
  bufferRows: 2,
  lockDelaySec: 0.5,
  maxLockResets: 15,
  linesPerLevel: 10,
};

const LINE_SCORE_TABLE: Record<number, number> = {
  1: 100,
  2: 300,
  3: 500,
  4: 800,
};

const LEADERBOARD_KEY = "jmjlabs.game-tetris.highscores";

export class TetrisEngine {
  private readonly config: TetrisConfig;
  private readonly board: MatrixBoard;
  private readonly bag: SevenBagGenerator;

  private status: ScreenStatus = "MENU";
  private activePiece: ActivePiece | null = null;
  private holdPiece: TetrominoType | null = null;
  private canHold = true;

  private score = 0;
  private level = 1;
  private lines = 0;
  private highScores: number[] = [];

  private gravityAccumulator = 0;
  private lockTimer = 0;
  private lockResets = 0;
  private readonly listeners: Array<(ev: TetrisEvent) => void> = [];

  constructor(overrides: Partial<TetrisConfig> = {}, rng: () => number = Math.random) {
    this.config = { ...DEFAULT_TETRIS_CONFIG, ...overrides };
    this.board = new MatrixBoard(
      this.config.cols,
      this.config.visibleRows + this.config.bufferRows
    );
    this.bag = new SevenBagGenerator(rng);
    this.highScores = this.loadHighScores();
  }

  public onEvent(listener: (ev: TetrisEvent) => void): void {
    this.listeners.push(listener);
  }

  public startNewGame(): void {
    this.board.clear();
    this.bag.reset();
    this.holdPiece = null;
    this.canHold = true;
    this.score = 0;
    this.level = 1;
    this.lines = 0;
    this.gravityAccumulator = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.status = "PLAYING";
    this.spawnNextPiece();
  }

  public quitToMenu(): void {
    this.activePiece = null;
    this.status = "MENU";
  }

  public togglePause(): void {
    if (this.status === "PLAYING") {
      this.status = "PAUSED";
    } else if (this.status === "PAUSED") {
      this.status = "PLAYING";
    }
  }

  /** Standard Guideline gravity interval in seconds per row */
  public getGravityIntervalSec(): number {
    const lvl = Math.min(this.level, 20);
    return Math.max(0.05, Math.pow(0.8 - (lvl - 1) * 0.007, lvl - 1));
  }

  public advanceFrame(elapsedSec: number): void {
    if (this.status !== "PLAYING" || !this.activePiece) {
      return;
    }

    const dt = Math.min(Math.max(0, elapsedSec), 0.15);
    const interval = this.getGravityIntervalSec();
    this.gravityAccumulator += dt;

    while (this.gravityAccumulator >= interval && this.status === "PLAYING") {
      this.gravityAccumulator -= interval;
      this.tryTranslate(0, 1, false);
    }

    if (this.activePiece && this.isGrounded(this.activePiece)) {
      this.lockTimer += dt;
      if (this.lockTimer >= this.config.lockDelaySec) {
        this.lockActivePiece();
      }
    } else {
      this.lockTimer = 0;
    }
  }

  public moveHorizontal(dx: -1 | 1): boolean {
    if (this.status !== "PLAYING") return false;
    const moved = this.tryTranslate(dx, 0, true);
    if (moved) {
      this.emit({ type: "MOVE" });
    }
    return moved;
  }

  public softDrop(): boolean {
    if (this.status !== "PLAYING") return false;
    const moved = this.tryTranslate(0, 1, false);
    if (moved) {
      this.score += 1;
      this.gravityAccumulator = 0;
      this.emit({ type: "MOVE" });
    }
    return moved;
  }

  public hardDrop(): number {
    if (this.status !== "PLAYING" || !this.activePiece) return 0;
    let droppedRows = 0;
    while (this.tryTranslate(0, 1, false)) {
      droppedRows += 1;
    }
    this.score += droppedRows * 2;
    this.lockActivePiece();
    return droppedRows;
  }

  public rotate(dir: RotationDirection): boolean {
    if (this.status !== "PLAYING" || !this.activePiece) return false;

    const current = this.activePiece;
    const targetRotation = nextRotationState(current.rotation, dir);
    const kicks = getWallKicks(current.type, current.rotation, targetRotation);

    for (const kick of kicks) {
      const candidateX = current.x + kick.x;
      const candidateY = current.y + kick.y;
      const candidateBlocks = getPieceBlocks(
        current.type,
        targetRotation,
        candidateX,
        candidateY
      );

      if (this.board.isValidPosition(candidateBlocks)) {
        this.activePiece = {
          type: current.type,
          rotation: targetRotation,
          x: candidateX,
          y: candidateY,
        };
        this.resetLockDelayIfPermitted();
        this.emit({ type: "ROTATE" });
        return true;
      }
    }

    return false;
  }

  public hold(): boolean {
    if (this.status !== "PLAYING" || !this.activePiece || !this.canHold) {
      return false;
    }

    const currentType = this.activePiece.type;
    this.canHold = false;
    this.lockTimer = 0;
    this.lockResets = 0;

    if (this.holdPiece === null) {
      this.holdPiece = currentType;
      this.spawnNextPiece(false);
    } else {
      const swapType = this.holdPiece;
      this.holdPiece = currentType;
      this.spawnSpecificPiece(swapType);
    }

    return true;
  }

  /** Exposed for deterministic unit & integration testing */
  public getBoardForTest(): MatrixBoard {
    return this.board;
  }

  public forceSpawnPieceForTest(type: TetrominoType, x?: number, y?: number): boolean {
    this.status = "PLAYING";
    return this.spawnSpecificPiece(type, x, y);
  }

  public getSnapshot(): TetrisSnapshot {
    const activeBlocks = this.activePiece
      ? getPieceBlocks(
          this.activePiece.type,
          this.activePiece.rotation,
          this.activePiece.x,
          this.activePiece.y
        )
      : [];

    const ghostBlocks = this.computeGhostBlocks();

    return {
      status: this.status,
      cols: this.config.cols,
      visibleRows: this.config.visibleRows,
      bufferRows: this.config.bufferRows,
      board: this.board.cloneGrid(),
      activePiece: this.activePiece ? { ...this.activePiece } : null,
      activeBlocks,
      ghostBlocks,
      nextQueue: this.bag.peek(3),
      holdPiece: this.holdPiece,
      canHold: this.canHold,
      score: this.score,
      level: this.level,
      lines: this.lines,
      highScores: [...this.highScores],
    };
  }

  private tryTranslate(dx: number, dy: number, allowLockReset: boolean): boolean {
    if (!this.activePiece) return false;
    const nx = this.activePiece.x + dx;
    const ny = this.activePiece.y + dy;
    const blocks = getPieceBlocks(
      this.activePiece.type,
      this.activePiece.rotation,
      nx,
      ny
    );

    if (!this.board.isValidPosition(blocks)) {
      return false;
    }

    this.activePiece.x = nx;
    this.activePiece.y = ny;

    if (allowLockReset) {
      this.resetLockDelayIfPermitted();
    } else if (dy > 0) {
      this.lockTimer = 0;
    }
    return true;
  }

  private resetLockDelayIfPermitted(): void {
    if (
      this.activePiece &&
      this.isGrounded(this.activePiece) &&
      this.lockResets < this.config.maxLockResets
    ) {
      this.lockTimer = 0;
      this.lockResets += 1;
    }
  }

  private isGrounded(piece: ActivePiece): boolean {
    const below = getPieceBlocks(piece.type, piece.rotation, piece.x, piece.y + 1);
    return !this.board.isValidPosition(below);
  }

  private computeGhostBlocks(): Point[] {
    if (!this.activePiece) return [];
    let gy = this.activePiece.y;
    while (true) {
      const test = getPieceBlocks(
        this.activePiece.type,
        this.activePiece.rotation,
        this.activePiece.x,
        gy + 1
      );
      if (!this.board.isValidPosition(test)) {
        break;
      }
      gy += 1;
    }
    return getPieceBlocks(
      this.activePiece.type,
      this.activePiece.rotation,
      this.activePiece.x,
      gy
    );
  }

  private lockActivePiece(): void {
    if (!this.activePiece) return;
    const blocks = getPieceBlocks(
      this.activePiece.type,
      this.activePiece.rotation,
      this.activePiece.x,
      this.activePiece.y
    );

    this.board.lockBlocks(blocks, this.activePiece.type);
    this.emit({ type: "LOCK" });

    // Lock-out check: if every block locked entirely above visible playfield
    const lockedAbovePlayfield = blocks.every((b) => b.y < this.config.bufferRows);
    if (lockedAbovePlayfield) {
      this.triggerGameOver();
      return;
    }

    const cleared = this.board.clearCompletedLines();
    if (cleared > 0) {
      const basePoints = LINE_SCORE_TABLE[cleared] ?? cleared * 200;
      const awarded = basePoints * this.level;
      this.score += awarded;
      this.lines += cleared;
      this.level = Math.floor(this.lines / this.config.linesPerLevel) + 1;
      this.emit({ type: "LINE_CLEAR", count: cleared, scoreAwarded: awarded });
    }

    this.canHold = true;
    this.spawnNextPiece();
  }

  private spawnNextPiece(resetHoldFlag = true): void {
    if (resetHoldFlag) {
      this.canHold = true;
    }
    const nextType = this.bag.next();
    this.spawnSpecificPiece(nextType);
  }

  private spawnSpecificPiece(
    type: TetrominoType,
    overrideX?: number,
    overrideY?: number
  ): boolean {
    const spawnX = overrideX ?? Math.floor((this.config.cols - 4) / 2);
    const spawnY = overrideY ?? 1;
    const blocks = getPieceBlocks(type, 0, spawnX, spawnY);

    if (!this.board.isValidPosition(blocks)) {
      this.activePiece = null;
      this.triggerGameOver();
      return false;
    }

    this.activePiece = {
      type,
      rotation: 0,
      x: spawnX,
      y: spawnY,
    };
    this.gravityAccumulator = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    return true;
  }

  private triggerGameOver(): void {
    this.status = "GAME_OVER";
    this.activePiece = null;
    this.recordScore(this.score);
    this.emit({ type: "GAME_OVER", finalScore: this.score });
  }

  private recordScore(finalScore: number): void {
    if (finalScore <= 0) return;
    this.highScores = [...this.highScores, finalScore]
      .sort((a, b) => b - a)
      .slice(0, 5);
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(this.highScores));
      }
    } catch {
      // Ignore sandbox storage errors
    }
  }

  private loadHighScores(): number[] {
    try {
      if (typeof localStorage === "undefined") return [];
      const raw = localStorage.getItem(LEADERBOARD_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((n): n is number => typeof n === "number" && Number.isFinite(n) && n > 0)
        .sort((a, b) => b - a)
        .slice(0, 5);
    } catch {
      return [];
    }
  }

  private emit(ev: TetrisEvent): void {
    for (const listener of this.listeners) {
      listener(ev);
    }
  }
}
