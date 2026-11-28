import manifest from "../../assets/manifest.json" with { type: "json" };
import { sfx } from "../audio.js";
import { el } from "../dom.js";
import { speak } from "../speech.js";
import { rideInfo } from "../world.js";

function lockFace() {
  const node = document.createElement("span");
  node.className = "lock";
  node.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 22v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#1b2747" stroke-width="4" stroke-linecap="round"/><rect x="10" y="20" width="28" height="20" rx="5" fill="#f6b93b" stroke="#1b2747" stroke-width="3.5"/><circle cx="24" cy="29" r="2.6" fill="#1b2747"/><path d="M24 31.2v4" stroke="#1b2747" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  return node;
}

export function mountMap(root, game) {
  const worlds = el("div", { class: "worlds" });
  const back = el("button", {
    class: "round",
    type: "button",
    "aria-label": "Back to the station",
    text: "←",
    onclick: () => {
      sfx.pop(game.save);
      game.go("home");
      speak(game.save.name ? `All aboard, Engineer ${game.save.name}!` : "All aboard, Engineer!", game.save);
    },
  });
  const screen = el("section", { id: "map", class: "screen dim", hidden: "hidden" }, [
    el("div", { class: "sheet" }, [
      el("div", { class: "bar" }, [back, el("h2", { text: "Pick a ride" })]),
      worlds,
    ]),
  ]);
  root.append(screen);

  const paint = () => {
    worlds.replaceChildren();
    manifest.worlds.forEach((world, wi) => {
      const lockedWorld = wi * 4 > game.save.unlocked;
      const block = el("section", { class: lockedWorld ? "world locked" : "world" });
      block.style.setProperty("--w1", world.w1);
      block.style.setProperty("--w2", world.w2);
      if (world.wt) block.style.setProperty("--wt", world.wt);
      const title = el("h3", { text: world.name });
      const head = el("button", {
        class: "whead",
        type: "button",
        "aria-label": world.name,
        onclick: () => {
          sfx.pop(game.save);
          speak(lockedWorld ? `Finish ${manifest.worlds[wi - 1].name} to open ${world.name}.` : `${world.name}!`, game.save);
        },
      }, [el("span", { class: "wicon", text: world.icon, "aria-hidden": "true" }), title]);
      const stops = el("div", { class: "stops" });
      for (let i = 0; i < 4; i++) {
        const index = wi * 4 + i;
        const info = rideInfo(index);
        const stars = game.save.stars[String(index)] || game.save.stars[index] || 0;
        const open = index <= game.save.unlocked;
        const next = index === game.save.unlocked;
        const label = open
          ? `${info.spoken}${stars ? `. ${stars} ${stars === 1 ? "star" : "stars"}` : ""}`
          : `${info.spoken}. Locked.`;
        const button = el("button", {
          class: `stop${next ? " next" : ""}${stars ? " done" : ""}${open ? "" : " locked"}`,
          type: "button",
          "aria-disabled": open ? "false" : "true",
          "aria-label": label,
          onclick: () => {
            sfx.pop(game.save);
            if (!open) {
              button.classList.remove("shake");
              void button.offsetWidth;
              button.classList.add("shake");
              speak("Finish the ride before to open this one!", game.save);
              return;
            }
            game.rideIndex = index;
            game.go("ride");
            speak(`${info.spoken}!`, game.save);
          },
        }, [
          el("b", {}, open
            ? [
              el("span", { class: "num", text: String(i + 1) }),
              el("span", { class: "stars", text: "★".repeat(stars) + "☆".repeat(3 - stars) }),
            ]
            : [lockFace()]),
        ]);
        stops.append(button);
      }
      block.append(head, stops);
      worlds.append(block);
    });
  };

  game.onScreen((id) => {
    screen.hidden = id !== "map";
    if (id === "map") paint();
  });
}
