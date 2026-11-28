import { sfx } from "../audio.js";
import { el } from "../dom.js";
import { speak } from "../speech.js";

export function mountResults(root, game) {
  const title = el("h2", { class: "res-title", text: "Great driving!" });
  const stars = el("div", { class: "res-stars", id: "resStars" });
  const row = el("p", { class: "res-row", id: "resRow" });
  const map = el("button", { class: "big-back", type: "button", text: "Back to the map" });
  const next = el("button", { class: "big-back go-next", type: "button", text: "Next ride" });
  const screen = el("section", { id: "results", class: "screen qscreen", hidden: "hidden" }, [
    el("div", { class: "qcard" }, [title, stars, row, el("div", { class: "res-btns" }, [map, next])]),
  ]);
  root.append(screen);

  map.addEventListener("click", () => {
    sfx.pop(game.save);
    screen.hidden = true;
    game.ride = null;
    game.go("map");
    speak("Pick a ride!", game.save);
  });
  next.addEventListener("click", () => {
    sfx.whistle(game.save);
    screen.hidden = true;
    game.shotQuestion = false;
    game.rideIndex += 1;
    game.go("ride");
  });

  game.showResults = (summary) => {
    const name = game.save.name ? `, ${game.save.name}` : "";
    title.textContent = `Great driving${name}!`;
    stars.textContent = "★".repeat(summary.stars) + "☆".repeat(3 - summary.stars);
    row.textContent = `${summary.earned} tickets. ${summary.starCount} sky stars. ${summary.firstTry} of ${summary.asked} first try.`;
    next.hidden = !(game.ride && game.ride.index + 1 < 20 && game.ride.index + 1 <= game.save.unlocked);
    screen.hidden = false;
    const starWord = summary.stars === 1 ? "star" : "stars";
    speak(`You earned ${summary.stars} ${starWord}!`, game.save);
  };
}
