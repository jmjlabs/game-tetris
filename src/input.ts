import type { TetrisEngine } from "./engine";

export class TetrisInputController {
  constructor(engine: TetrisEngine) {
    window.addEventListener("keydown", (e) => {
      const status = engine.getSnapshot().status;

      if (
        [
          "ArrowLeft",
          "ArrowRight",
          "ArrowDown",
          "ArrowUp",
          "Space",
        ].includes(e.code)
      ) {
        e.preventDefault();
      }

      if ((status === "MENU" || status === "GAME_OVER") && e.code === "Enter") {
        engine.startNewGame();
        return;
      }

      if (e.code === "KeyP" && !e.repeat) {
        engine.togglePause();
        return;
      }

      if (status !== "PLAYING") return;

      switch (e.code) {
        case "ArrowLeft":
        case "KeyA":
          engine.moveHorizontal(-1);
          break;
        case "ArrowRight":
        case "KeyD":
          engine.moveHorizontal(1);
          break;
        case "ArrowDown":
        case "KeyS":
          engine.softDrop();
          break;
        case "ArrowUp":
        case "KeyX":
          if (!e.repeat) engine.rotate("CW");
          break;
        case "KeyZ":
        case "ControlLeft":
        case "ControlRight":
          if (!e.repeat) engine.rotate("CCW");
          break;
        case "Space":
          if (!e.repeat) engine.hardDrop();
          break;
        case "KeyC":
        case "ShiftLeft":
        case "ShiftRight":
          if (!e.repeat) engine.hold();
          break;
      }
    });
  }
}
