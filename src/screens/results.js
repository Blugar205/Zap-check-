import { assetUrl } from "../assets.js";
import { sfx } from "../audio.js";
import { el } from "../dom.js";
import { burst } from "../effects.js";
import { speak } from "../speech.js";
import { flyCoins } from "../coins.js";

const MAP_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="8" width="36" height="32" rx="4" fill="#fffaf3" stroke="#1b2747" stroke-width="3"/><path d="M6 22h36M24 8v32M14 16h6M28 28h6" stroke="#1b2747" stroke-width="2"/></svg>`;
const NEXT_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 10l18 14L14 38" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function starIcon(on) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  node.setAttribute("viewBox", "0 0 48 48");
  node.setAttribute("aria-hidden", "true");
  node.innerHTML = `<path d="M24 6l5 12 13 1-10 8 3 13-11-7-11 7 3-13L6 19l13-1z" fill="${on ? "#f6b93b" : "none"}" stroke="#1b2747" stroke-width="3" stroke-linejoin="round"/>`;
  return node;
}

export function mountResults(root, game) {
  const stars = el("div", { class: "res-stars", id: "resStars" });
  const tickets = el("div", { class: "res-tickets" }, [
    el("img", { src: assetUrl("ui/ticket.webp"), alt: "" }),
    el("b", { id: "resTickets", text: "0" }),
  ]);
  const map = el("button", { class: "res-map", type: "button", "aria-label": "Back to the map" });
  map.innerHTML = MAP_ICON;
  const next = el("button", { class: "res-next", type: "button", "aria-label": "Next ride" });
  next.innerHTML = NEXT_ICON;
  const screen = el("section", { id: "results", class: "screen qscreen", hidden: "hidden" }, [
    el("div", { class: "qcard" }, [stars, tickets, el("div", { class: "res-btns" }, [map, next])]),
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
    game.shotEnd = false;
    game.rideIndex += 1;
    game.go("ride");
    speak("Next ride!", game.save);
  });

  game.showResults = (summary) => {
    stars.replaceChildren();
    for (let i = 0; i < 3; i++) stars.append(starIcon(i < summary.stars));
    const ticketNode = tickets.querySelector("b");
    ticketNode.textContent = String(summary.earned);
    next.hidden = !(game.ride && game.ride.index + 1 < 20 && game.ride.index + 1 <= game.save.unlocked);
    screen.hidden = false;
    const starWord = summary.stars === 1 ? "star" : "stars";
    const ticketWord = summary.earned === 1 ? "ticket" : "tickets";
    sfx.jingle(game.save);
    const view = game.view || { width: 800, height: 500 };
    burst(game.fest, view.width * 0.5, view.gy ? view.gy - 80 : view.height * 0.55, 28, "confetti");
    burst(game.fest, view.width * 0.5, view.gy ? view.gy - 80 : view.height * 0.55, 16, "star");
    const ground = view.gy ? view.gy - 16 : view.height * 0.7;
    flyCoins(view.width * 0.5, ground, Math.min(6, summary.earned));
    speak(`You earned ${summary.stars} ${starWord} and ${summary.earned} ${ticketWord}! ${summary.firstTry} of ${summary.asked} on the first try.`, game.save);
  };
}
