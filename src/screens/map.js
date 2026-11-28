import manifest from "../../assets/manifest.json" with { type: "json" };
import { sfx } from "../audio.js";
import { el } from "../dom.js";
import { speak } from "../speech.js";
import { rideInfo } from "../world.js";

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
              const need = manifest.worlds[Math.max(0, wi - 1)].name;
              speak(lockedWorld ? `Finish ${need} to open ${world.name}.` : `This ride is still locked.`, game.save);
              return;
            }
            game.rideIndex = index;
            game.go("ride");
            speak(`${info.spoken}!`, game.save);
          },
        }, [
          el("b", {}, [
            el("span", { class: "num", text: open ? String(i + 1) : "" }),
            el("span", { class: "stars", text: open ? "★".repeat(stars) + "☆".repeat(3 - stars) : "" }),
          ]),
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
