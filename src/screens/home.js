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
    [logo]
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

  const full = el("button", { class: "dock-btn", type: "button", "aria-label": "Full screen", text: "Full screen" });
  const grown = el("button", { class: "dock-btn hold", type: "button", "aria-label": "Grown-ups. Press and hold." }, [
    el("span", { class: "fillbar" }),
    el("span", { text: "Grown-ups" }),
  ]);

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
    button.textContent = on ? "Exit full screen" : "Full screen";
    button.setAttribute("aria-label", button.textContent);
  };
  button.addEventListener("click", async () => {
    sfx.pop(game.save);
    const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (!request && !on) {
      button.textContent = "Add to Home Screen";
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
      speak(button.textContent === "Exit full screen" ? "Full screen!" : "Back to the window.", game.save);
    } catch {
      button.textContent = "Add to Home Screen";
      speak(fallback, game.save);
    }
  });
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  sync();
}
