export type TetrominoType = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
export type RotationState = 0 | 1 | 2 | 3; // 0: Spawn, 1: CW (R), 2: 180 (2), 3: CCW (L)
export type RotationDirection = "CW" | "CCW";
export type CellValue = TetrominoType | null;

export type ScreenStatus = "MENU" | "PLAYING" | "PAUSED" | "GAME_OVER";

export interface Point {
  x: number;
  y: number;
}

export interface ActivePiece {
  type: TetrominoType;
  rotation: RotationState;
  x: number;
  y: number;
}

export interface TetrisConfig {
  cols: number;
  visibleRows: number;
  bufferRows: number;
  lockDelaySec: number;
  maxLockResets: number;
  linesPerLevel: number;
}

export type TetrisEvent =
  | { type: "MOVE" }
  | { type: "ROTATE" }
  | { type: "LOCK" }
  | { type: "LINE_CLEAR"; count: number; scoreAwarded: number }
  | { type: "GAME_OVER"; finalScore: number };

export interface TetrisSnapshot {
  status: ScreenStatus;
  cols: number;
  visibleRows: number;
  bufferRows: number;
  board: ReadonlyArray<ReadonlyArray<CellValue>>;
  activePiece: Readonly<ActivePiece> | null;
  activeBlocks: ReadonlyArray<Point>;
  ghostBlocks: ReadonlyArray<Point>;
  nextQueue: ReadonlyArray<TetrominoType>;
  holdPiece: TetrominoType | null;
  canHold: boolean;
  score: number;
  level: number;
  lines: number;
  highScores: ReadonlyArray<number>;
}
