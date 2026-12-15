import { describe, expect, test } from "bun:test";
import { TetrisEngine } from "../src/engine";

describe("TetrisEngine Functional Specification Suite", () => {
  test("initializes in MENU help screen with 10x20 visible board and transitions to PLAYING", () => {
    const engine = new TetrisEngine();
    const menuSnap = engine.getSnapshot();
    expect(menuSnap.status).toBe("MENU");
    expect(menuSnap.cols).toBe(10);
    expect(menuSnap.visibleRows).toBe(20);

    engine.startNewGame();
    const playSnap = engine.getSnapshot();
    expect(playSnap.status).toBe("PLAYING");
    expect(playSnap.activePiece).not.toBeNull();

    engine.quitToMenu();
    expect(engine.getSnapshot().status).toBe("MENU");
  });

  test("clamps horizontal movement strictly inside left and right matrix walls", () => {
    const engine = new TetrisEngine();
    engine.forceSpawnPieceForTest("O", 3, 2);

    for (let i = 0; i < 20; i++) {
      engine.moveHorizontal(-1);
    }
    const leftBlocks = engine.getSnapshot().activeBlocks;
    expect(Math.min(...leftBlocks.map((b) => b.x))).toBe(0);

    for (let i = 0; i < 20; i++) {
      engine.moveHorizontal(1);
    }
    const rightBlocks = engine.getSnapshot().activeBlocks;
    expect(Math.max(...rightBlocks.map((b) => b.x))).toBe(9);
  });

  test("performs clockwise and counter-clockwise SRS rotations including wall kicks at boundaries", () => {
    const engine = new TetrisEngine();
    // Spawn vertical I-piece flush against the left wall (rotation state 3 has x+1 column)
    engine.forceSpawnPieceForTest("I", 0, 4);
    expect(engine.rotate("CCW")).toBe(true); // 0 -> 3
    // Move flush to x = -1 so blocks occupy column 0
    engine.moveHorizontal(-1);
    expect(Math.min(...engine.getSnapshot().activeBlocks.map((b) => b.x))).toBe(0);

    // Rotating CW back to horizontal near left wall requires positive +X SRS wall kick
    expect(engine.rotate("CW")).toBe(true);
    const kickedBlocks = engine.getSnapshot().activeBlocks;
    expect(kickedBlocks.every((b) => b.x >= 0 && b.x < 10)).toBe(true);
  });

  test("supports soft drop acceleration and instant hard drop locking at the floor", () => {
    const engine = new TetrisEngine();
    engine.forceSpawnPieceForTest("O", 3, 2);

    const yBefore = engine.getSnapshot().activePiece!.y;
    expect(engine.softDrop()).toBe(true);
    expect(engine.getSnapshot().activePiece!.y).toBe(yBefore + 1);
    expect(engine.getSnapshot().score).toBe(1);

    const droppedRows = engine.hardDrop();
    expect(droppedRows).toBeGreaterThan(10);
    // Verify O-piece locked into bottom two rows (totalRows = 22 -> rows 20 and 21)
    const board = engine.getSnapshot().board;
    expect(board[21]![4]).toBe("O");
    expect(board[21]![5]).toBe("O");
  });

  test("clears completed horizontal lines, compacts upper blocks downward, and awards level-scaled points", () => {
    const engine = new TetrisEngine();
    const board = engine.getBoardForTest();

    // Fill bottom row (y = 21) completely except columns 0..3, and place a sentinel block at row 20 col 5
    for (let col = 4; col < 10; col++) {
      board.setCell(col, 21, "J");
    }
    board.setCell(5, 20, "L");

    // Spawn horizontal I-piece over columns 0..3 and hard drop into row 21
    engine.forceSpawnPieceForTest("I", 0, 2);
    engine.hardDrop();

    const snap = engine.getSnapshot();
    expect(snap.lines).toBe(1);
    expect(snap.score).toBeGreaterThanOrEqual(100);
    // Sentinel block from row 20 col 5 must shift down to row 21 col 5
    expect(snap.board[21]![5]).toBe("L");
  });

  test("detects top-out GAME_OVER when stack blocks incoming spawn area and allows clean restart", () => {
    const engine = new TetrisEngine();
    const board = engine.getBoardForTest();

    // Fill spawn rows (y = 1..3) in center columns
    for (let r = 1; r <= 3; r++) {
      for (let c = 2; c <= 7; c++) {
        board.setCell(c, r, "Z");
      }
    }

    const spawned = engine.forceSpawnPieceForTest("T");
    expect(spawned).toBe(false);
    expect(engine.getSnapshot().status).toBe("GAME_OVER");

    // Restart clears board and resumes PLAYING
    engine.startNewGame();
    expect(engine.getSnapshot().status).toBe("PLAYING");
    expect(engine.getSnapshot().lines).toBe(0);
  });
});
