import { sfx } from "../audio.js";
import { el } from "../dom.js";
import { engineLabel } from "../train.js";

/** Stage shell for phase 4. The live train keeps running behind this plate. */
export function mountYard(root, game) {
  const title = el("h2", { text: "Train Yard" });
  const note = el("p", { class: "ride-note" });
  const back = el("button", {
    class: "big-back",
    type: "button",
    text: "Back home",
    onclick: () => {
      sfx.pop(game.save);
      game.go("home");
    },
  });
  const screen = el("section", { id: "yard", class: "screen ride-screen", hidden: "hidden" }, [
    el("div", { class: "ride-card" }, [title, note, back]),
  ]);
  root.append(screen);
  game.onScreen((id) => {
    screen.hidden = id !== "yard";
    if (id !== "yard") return;
    note.textContent = `${engineLabel(game.save)} is waiting. Engines, cars, paint, shine, horns, and smoke open here next.`;
  });
}
