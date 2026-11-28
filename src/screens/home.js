import { assetUrl } from "../assets.js";
import { sfx } from "../audio.js";
import { el, fitCount, fitLine } from "../dom.js";
import { speak, speakParts, ticketParts } from "../speech.js";

export function mountHome(root, game) {
  const name = () => (game.save.name ? `Engineer ${game.save.name}` : "Engineer");
  const line = () => `All aboard, ${name()}!`;

  const greeting = el("b", { text: line() });
  const plateText = el("p", { class: "plate-text" }, [greeting]);
  const logo = el("img", { src: assetUrl("ui/logo.webp"), alt: "" });
  const puffs = [
    ["ui/steam0.webp", "59.3%", "5.4%", "4.2%", "0s"],
    ["ui/steam1.webp", "66.0%", "8.1%", "3.1%", "0.7s"],
    ["ui/steam2.webp", "60.4%", "13.3%", "6.5%", "1.3s"],
  ].map(([src, left, top, width, delay]) => el("img", {
    class: "steam",
    src: assetUrl(src),
    alt: "",
    style: `left:${left};top:${top};width:${width};animation-delay:${delay}`,
  }));
  const whistle = el(
    "button",
    {
      class: "logo-btn",
      type: "button",
      "aria-label": "Whistle Stop Academy. Tap to blow the whistle.",
      onclick: () => {
        sfx.whistle(game.save);
        whistle.classList.remove("toot");
        void whistle.offsetWidth;
        whistle.classList.add("toot");
        game.hopUntil = game.t + 0.45;
        speak("Toot toot!", game.save);
      },
    },
    [logo, ...puffs]
  );

  const rideImg = el("img", { src: assetUrl("ui/ride.webp"), alt: "" });
  const ride = el(
    "button",
    {
      class: "imgbtn",
      type: "button",
      "aria-label": "Ride",
      onclick: () => {
        sfx.whistle(game.save);
        game.go("map");
        speak("Pick a ride!", game.save);
      },
    },
    [rideImg]
  );
  const yardImg = el("img", { src: assetUrl("ui/yard.webp"), alt: "" });
  const yard = el(
    "button",
    {
      class: "imgbtn",
      type: "button",
      "aria-label": "Train Yard",
      onclick: () => {
        sfx.pop(game.save);
        game.go("yard");
        speak("Welcome to the train yard!", game.save);
      },
    },
    [yardImg]
  );

  const count = el("span", { class: "count", text: String(game.save.tickets) });
  const coin = el(
    "button",
    {
      class: "coin",
      type: "button",
      "aria-label": ticketLabel(game.save.tickets),
      onclick: () => {
        sfx.pop(game.save);
        coin.classList.remove("boop");
        void coin.offsetWidth;
        coin.classList.add("boop");
        speakParts(ticketParts(game.save.tickets), game.save);
      },
    },
    [el("img", { class: "face", src: assetUrl("ui/coin.webp"), alt: "" }), el("img", { class: "ticket", src: assetUrl("ui/ticket.webp"), alt: "" }), count]
  );

  const fullLabel = el("span", { class: "dock-label", text: "Full screen" });
  const full = el("button", { class: "dock-btn", type: "button", "aria-label": "Full screen" }, [
    el("span", { class: "dock-ico" }),
    fullLabel,
  ]);
  full.querySelector(".dock-ico").innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 18V8h10M30 8h10v10M40 30v10H30M18 40H8V30" fill="none" stroke="#1b2747" stroke-width="4" stroke-linecap="round"/></svg>`;
  const grown = el("button", { class: "dock-btn hold", type: "button", "aria-label": "Grown-ups. Press and hold." }, [
    el("span", { class: "fillbar" }),
    el("span", { class: "dock-ico" }),
    el("span", { class: "dock-label", text: "Grown-ups" }),
  ]);
  grown.querySelector(".dock-ico").innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="16" r="8" fill="none" stroke="#1b2747" stroke-width="4"/><path d="M8 40c2-8 8-12 16-12s14 4 16 12" fill="none" stroke="#1b2747" stroke-width="4" stroke-linecap="round"/></svg>`;

  const screen = el("section", { id: "home", class: "screen" }, [
    el("div", { class: "home-wrap" }, [el("h1", { class: "logo" }, [whistle]), el("div", { class: "plate" }, [el("img", { src: assetUrl("ui/plate.webp"), alt: "" }), plateText]), el("div", { class: "home-btns" }, [ride, yard, coin])]),
    el("div", { class: "dock" }, [full, grown]),
  ]);
  root.append(screen);

  const refit = () => {
    greeting.textContent = line();
    fitLine(greeting);
    count.textContent = String(game.save.tickets);
    coin.setAttribute("aria-label", ticketLabel(game.save.tickets));
    fitCount(count);
  };
  logo.addEventListener("load", refit);
  screen.querySelector(".plate img").addEventListener("load", refit);
  window.addEventListener("resize", refit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
  requestAnimationFrame(refit);

  wireFullscreen(full, game);
  game.hold(grown, 1500, () => {
    sfx.pop(game.save);
    game.go("grown");
    speak("Grown-ups.", game.save);
  });
  game.onScreen((id) => {
    screen.hidden = id !== "home";
    if (id === "home") requestAnimationFrame(refit);
  });
  game.refitHome = refit;
}

function ticketLabel(n) {
  return `Tickets. You have ${n}.`;
}

function ticketSpeech(n) {
  return `You have ${n} ${n === 1 ? "ticket" : "tickets"}!`;
}

function wireFullscreen(button, game) {
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen || root.webkitEnterFullscreen;
  const fallback = "Full screen needs the Home Screen icon on this iPad. Add the page, then open it from the icon.";
  const sync = () => {
    const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    const label = button.querySelector(".dock-label");
    const words = on ? "Exit full screen" : "Full screen";
    if (label) label.textContent = on ? "Exit" : "Full screen";
    button.setAttribute("aria-label", words);
  };
  button.addEventListener("click", async () => {
    sfx.pop(game.save);
    const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (!request && !on) {
      const label = button.querySelector(".dock-label");
      if (label) label.textContent = "Home Screen";
      button.setAttribute("aria-label", fallback);
      speak(fallback, game.save);
      return;
    }
    try {
      if (on) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) await exit.call(document);
      } else if (request) {
        const result = request.call(root, { navigationUI: "hide" });
        if (result && result.catch) await result;
      }
      sync();
      speak(button.getAttribute("aria-label") === "Exit full screen" ? "Full screen!" : "Back to the window.", game.save);
    } catch {
      const label = button.querySelector(".dock-label");
      if (label) label.textContent = "Home Screen";
      button.setAttribute("aria-label", fallback);
      speak(fallback, game.save);
    }
  });
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  sync();
}
