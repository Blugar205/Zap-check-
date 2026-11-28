import { sfx } from "../audio.js";
import { el } from "../dom.js";
import { speak } from "../speech.js";
import { rideInfo } from "../world.js";

/** Placeholder until phase 2 builds stations and questions. */
export function mountRide(root, game) {
  const title = el("h2", { class: "ride-title", text: "Ride" });
  const note = el("p", { class: "ride-note", text: "The station stops are getting built. The train is already rolling." });
  const back = el("button", {
    class: "big-back",
    type: "button",
    text: "Back to the map",
    onclick: () => {
      sfx.pop(game.save);
      game.go("map");
      speak("Pick a ride!", game.save);
    },
  });
  const screen = el("section", { id: "ride", class: "screen ride-screen", hidden: "hidden" }, [
    el("div", { class: "ride-card" }, [title, note, back]),
  ]);
  root.append(screen);
  game.onScreen((id) => {
    screen.hidden = id !== "ride";
    if (id !== "ride") return;
    const info = rideInfo(game.rideIndex || 0);
    title.textContent = info.spoken;
    back.focus();
  });
}
