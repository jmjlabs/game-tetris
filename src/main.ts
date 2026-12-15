import { TetrisAudio } from "./audio";
import { TetrisEngine } from "./engine";
import { TetrisInputController } from "./input";
import { TetrisRenderer } from "./renderer";

function bootstrap(): void {
  const canvas = document.getElementById("tetris-canvas") as HTMLCanvasElement | null;
  const playBtn = document.getElementById("play-btn") as HTMLButtonElement | null;
  const pauseBtn = document.getElementById("pause-btn") as HTMLButtonElement | null;
  const helpBtn = document.getElementById("help-btn") as HTMLButtonElement | null;
  const soundBtn = document.getElementById("sound-btn") as HTMLButtonElement | null;
  const quitBtn = document.getElementById("quit-btn") as HTMLButtonElement | null;

  const scoreVal = document.getElementById("score-val");
  const levelVal = document.getElementById("level-val");
  const linesVal = document.getElementById("lines-val");
  const highScoreList = document.getElementById("highscore-list");

  if (!canvas) {
    throw new Error("Missing #tetris-canvas element");
  }

  const engine = new TetrisEngine();
  const audio = new TetrisAudio();
  const renderer = new TetrisRenderer(canvas);
  new TetrisInputController(engine);

  engine.onEvent((ev) => {
    switch (ev.type) {
      case "MOVE":
        audio.playMove();
        break;
      case "ROTATE":
        audio.playRotate();
        break;
      case "LOCK":
        audio.playLock();
        break;
      case "LINE_CLEAR":
        audio.playLineClear(ev.count);
        break;
      case "GAME_OVER":
        audio.playGameOver();
        break;
    }
  });

  playBtn?.addEventListener("click", () => {
    engine.startNewGame();
  });

  pauseBtn?.addEventListener("click", () => {
    engine.togglePause();
  });

  helpBtn?.addEventListener("click", () => {
    engine.quitToMenu();
  });

  quitBtn?.addEventListener("click", () => {
    engine.quitToMenu();
  });

  soundBtn?.addEventListener("click", () => {
    const active = audio.toggle();
    soundBtn.textContent = `Audio: ${active ? "On" : "Off"}`;
  });

  let lastTime = performance.now();
  let renderedLeaderboardSig = "";

  const frame = (now: number): void => {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    engine.advanceFrame(dt);
    const snap = engine.getSnapshot();
    renderer.render(snap);

    if (scoreVal) scoreVal.textContent = String(snap.score);
    if (levelVal) levelVal.textContent = String(snap.level);
    if (linesVal) linesVal.textContent = String(snap.lines);

    if (highScoreList) {
      const sig = snap.highScores.join(",");
      if (sig !== renderedLeaderboardSig) {
        renderedLeaderboardSig = sig;
        const scores = snap.highScores.length > 0 ? snap.highScores : [0];
        highScoreList.innerHTML = scores.map((s) => `<li>${s}</li>`).join("");
      }
    }

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  bootstrap();
}
