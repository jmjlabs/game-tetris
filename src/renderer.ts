import { SHAPES, TETROMINO_COLORS } from "./tetromino";
import type { TetrisSnapshot, TetrominoType } from "./types";

const PALETTE = {
  charcoal: "#111312",
  borderBlock: "#2D3230",
  borderHighlight: "#3D4340",
  gridLine: "#1B1E1D",
  paper: "#FAF9F6",
  emeraldDeep: "#1B634B",
  emeraldBright: "#56C29C",
};

export class TetrisRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly width = 420;
  private readonly height = 720;
  private readonly cellSize = 30;
  private readonly boardOriginX = 30;
  private readonly boardOriginY = 90;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to acquire 2D canvas context");
    }
    this.ctx = ctx;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = this.width * dpr;
    canvas.height = this.height * dpr;
    this.ctx.scale(dpr, dpr);
  }

  public render(snap: TetrisSnapshot): void {
    const { ctx } = this;
    ctx.fillStyle = PALETTE.charcoal;
    ctx.fillRect(0, 0, this.width, this.height);

    this.renderTopHudBar(snap);
    this.renderBlockBorder(snap);
    this.renderPlayfield(snap);

    if (snap.status !== "PLAYING") {
      this.renderScreenModal(snap);
    }
  }

  private renderTopHudBar(snap: TetrisSnapshot): void {
    const { ctx } = this;
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '700 12px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.textAlign = "left";
    ctx.fillText("HOLD", 30, 22);
    if (snap.holdPiece) {
      this.drawMiniPiece(snap.holdPiece, 30, 32, 13);
    }

    ctx.textAlign = "left";
    ctx.fillText("NEXT QUEUE", 170, 22);
    snap.nextQueue.forEach((piece, idx) => {
      this.drawMiniPiece(piece, 170 + idx * 72, 32, 13);
    });
  }

  private drawMiniPiece(
    type: TetrominoType,
    originX: number,
    originY: number,
    size: number
  ): void {
    const { ctx } = this;
    const blocks = SHAPES[type][0]!;
    ctx.fillStyle = TETROMINO_COLORS[type];
    for (const b of blocks) {
      ctx.fillRect(originX + b.x * size, originY + b.y * size, size - 1.5, size - 1.5);
    }
  }

  private renderBlockBorder(snap: TetrisSnapshot): void {
    // Classic block-based grey masonry frame surrounding the 10x20 matrix
    const s = this.cellSize;
    const leftColX = this.boardOriginX - s;
    const rightColX = this.boardOriginX + snap.cols * s;
    const topY = this.boardOriginY - s;
    const bottomY = this.boardOriginY + snap.visibleRows * s;

    for (let c = -1; c <= snap.cols; c++) {
      this.drawBorderBrick(this.boardOriginX + c * s, topY, s);
      this.drawBorderBrick(this.boardOriginX + c * s, bottomY, s);
    }
    for (let r = 0; r < snap.visibleRows; r++) {
      this.drawBorderBrick(leftColX, this.boardOriginY + r * s, s);
      this.drawBorderBrick(rightColX, this.boardOriginY + r * s, s);
    }
  }

  private drawBorderBrick(x: number, y: number, s: number): void {
    const { ctx } = this;
    ctx.fillStyle = PALETTE.borderBlock;
    ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
    ctx.strokeStyle = PALETTE.borderHighlight;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);
  }

  private renderPlayfield(snap: TetrisSnapshot): void {
    const { ctx } = this;
    const s = this.cellSize;

    // Matrix hairlines
    ctx.strokeStyle = PALETTE.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < snap.cols; c++) {
      const x = this.boardOriginX + c * s;
      ctx.moveTo(x, this.boardOriginY);
      ctx.lineTo(x, this.boardOriginY + snap.visibleRows * s);
    }
    for (let r = 1; r < snap.visibleRows; r++) {
      const y = this.boardOriginY + r * s;
      ctx.moveTo(this.boardOriginX, y);
      ctx.lineTo(this.boardOriginX + snap.cols * s, y);
    }
    ctx.stroke();

    // Locked blocks
    for (let vr = 0; vr < snap.visibleRows; vr++) {
      const boardRow = vr + snap.bufferRows;
      for (let c = 0; c < snap.cols; c++) {
        const cell = snap.board[boardRow]?.[c];
        if (cell) {
          this.drawTetrominoCell(c, vr, TETROMINO_COLORS[cell], false);
        }
      }
    }

    // Ghost landing projection
    if (snap.activePiece) {
      const color = TETROMINO_COLORS[snap.activePiece.type];
      for (const b of snap.ghostBlocks) {
        const vr = b.y - snap.bufferRows;
        if (vr >= 0 && vr < snap.visibleRows) {
          this.drawTetrominoCell(b.x, vr, color, true);
        }
      }
      for (const b of snap.activeBlocks) {
        const vr = b.y - snap.bufferRows;
        if (vr >= 0 && vr < snap.visibleRows) {
          this.drawTetrominoCell(b.x, vr, color, false);
        }
      }
    }
  }

  private drawTetrominoCell(
    col: number,
    visibleRow: number,
    color: string,
    isGhost: boolean
  ): void {
    const { ctx } = this;
    const s = this.cellSize;
    const x = this.boardOriginX + col * s;
    const y = this.boardOriginY + visibleRow * s;

    if (isGhost) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.38;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2.5, y + 2.5, s - 5, s - 5);
      ctx.globalAlpha = 1;
      return;
    }

    ctx.fillStyle = color;
    ctx.fillRect(x + 1.5, y + 1.5, s - 3, s - 3);
  }

  private renderScreenModal(snap: TetrisSnapshot): void {
    const { ctx } = this;
    const mx = 42;
    const my = 215;
    const mw = this.width - 84;
    const mh = 290;

    ctx.fillStyle = PALETTE.charcoal;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = PALETTE.emeraldBright;
    ctx.lineWidth = 2;
    ctx.strokeRect(mx, my, mw, mh);

    ctx.textAlign = "center";
    const cx = this.width / 2;

    if (snap.status === "MENU") {
      ctx.fillStyle = PALETTE.paper;
      ctx.font = '700 22px ui-monospace, "SFMono-Regular", Menlo, monospace';
      ctx.fillText("TETRIS MATRIX", cx, my + 44);

      ctx.fillStyle = PALETTE.emeraldBright;
      ctx.font = '500 12px ui-monospace, "SFMono-Regular", Menlo, monospace';
      ctx.fillText("10x20 SRS ENGINE & HELP", cx, my + 68);

      ctx.fillStyle = PALETTE.paper;
      ctx.font = '400 12px ui-monospace, "SFMono-Regular", Menlo, monospace';
      const lines = [
        "Complete horizontal rows to clear lines",
        "Arrows: Move & Soft Drop | Up/Z: Rotate",
        "Space: Instant Hard Drop | C: Hold Piece",
        "",
        `Top Record: ${snap.highScores[0] ?? 0} pts`,
      ];
      lines.forEach((line, idx) => {
        ctx.fillText(line, cx, my + 108 + idx * 22);
      });

      ctx.fillStyle = PALETTE.emeraldBright;
      ctx.font = '700 13px ui-monospace, "SFMono-Regular", Menlo, monospace';
      ctx.fillText("Click PLAY or Press ENTER to Start", cx, my + 252);
      return;
    }

    if (snap.status === "PAUSED") {
      ctx.fillStyle = PALETTE.paper;
      ctx.font = '700 22px ui-monospace, "SFMono-Regular", Menlo, monospace';
      ctx.fillText("GAME PAUSED", cx, my + 125);
      ctx.fillStyle = PALETTE.emeraldBright;
      ctx.font = '400 13px ui-monospace, "SFMono-Regular", Menlo, monospace';
      ctx.fillText("Press P or Click Pause to Resume", cx, my + 160);
      return;
    }

    if (snap.status === "GAME_OVER") {
      ctx.fillStyle = PALETTE.paper;
      ctx.font = '700 22px ui-monospace, "SFMono-Regular", Menlo, monospace';
      ctx.fillText("BOARD TOPPED OUT", cx, my + 74);

      ctx.fillStyle = PALETTE.emeraldBright;
      ctx.font = '700 16px ui-monospace, "SFMono-Regular", Menlo, monospace';
      ctx.fillText(`FINAL SCORE: ${snap.score}`, cx, my + 116);

      ctx.fillStyle = PALETTE.paper;
      ctx.font = '400 13px ui-monospace, "SFMono-Regular", Menlo, monospace';
      ctx.fillText(`Lines Cleared: ${snap.lines} | Level: ${snap.level}`, cx, my + 148);

      ctx.fillStyle = PALETTE.emeraldBright;
      ctx.font = '700 13px ui-monospace, "SFMono-Regular", Menlo, monospace';
      ctx.fillText("Click PLAY or Press ENTER to Restart", cx, my + 225);
    }
  }
}
