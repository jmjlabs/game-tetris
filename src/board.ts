import type { CellValue, Point, TetrominoType } from "./types";

export class MatrixBoard {
  public readonly cols: number;
  public readonly totalRows: number;
  private grid: CellValue[][];

  constructor(cols: number, totalRows: number) {
    this.cols = cols;
    this.totalRows = totalRows;
    this.grid = this.createEmptyGrid();
  }

  public clear(): void {
    this.grid = this.createEmptyGrid();
  }

  private createEmptyGrid(): CellValue[][] {
    return Array.from({ length: this.totalRows }, () =>
      new Array<CellValue>(this.cols).fill(null)
    );
  }

  public isValidPosition(blocks: ReadonlyArray<Point>): boolean {
    for (const b of blocks) {
      if (b.x < 0 || b.x >= this.cols || b.y < 0 || b.y >= this.totalRows) {
        return false;
      }
      if (this.grid[b.y]?.[b.x] !== null) {
        return false;
      }
    }
    return true;
  }

  public lockBlocks(blocks: ReadonlyArray<Point>, type: TetrominoType): void {
    for (const b of blocks) {
      if (b.y >= 0 && b.y < this.totalRows && b.x >= 0 && b.x < this.cols) {
        this.grid[b.y]![b.x] = type;
      }
    }
  }

  /**
   * Removes all completely filled horizontal lines in a single O(R * C) compaction
   * pass and shifts surviving rows downward, inserting fresh empty rows at top.
   */
  public clearCompletedLines(): number {
    const surviving: CellValue[][] = [];
    let cleared = 0;

    for (let r = 0; r < this.totalRows; r++) {
      const row = this.grid[r]!;
      if (row.every((cell) => cell !== null)) {
        cleared += 1;
      } else {
        surviving.push(row);
      }
    }

    if (cleared > 0) {
      const emptyTop = Array.from({ length: cleared }, () =>
        new Array<CellValue>(this.cols).fill(null)
      );
      this.grid = [...emptyTop, ...surviving];
    }

    return cleared;
  }

  public setCell(x: number, y: number, val: CellValue): void {
    if (y >= 0 && y < this.totalRows && x >= 0 && x < this.cols) {
      this.grid[y]![x] = val;
    }
  }

  public getCell(x: number, y: number): CellValue {
    return this.grid[y]?.[x] ?? null;
  }

  public cloneGrid(): CellValue[][] {
    return this.grid.map((row) => [...row]);
  }
}
