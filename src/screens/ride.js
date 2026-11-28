import { playHorn, sfx } from "../audio.js";
import { el } from "../dom.js";
import { armIdle } from "../idle.js";
import { createRide, openQuestion, topSpeed } from "../ride.js";
import { speak } from "../speech.js";
import { featureFocus } from "../world.js";

const CARGO = {
  coal: `<svg viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="78" rx="40" ry="16" fill="#3a342c" stroke="#1b2747" stroke-width="4"/><ellipse cx="42" cy="62" rx="22" ry="16" fill="#2c2824" stroke="#1b2747" stroke-width="4"/><ellipse cx="74" cy="58" rx="24" ry="18" fill="#4a433a" stroke="#1b2747" stroke-width="4"/><ellipse cx="58" cy="48" rx="16" ry="12" fill="#1c1916" stroke="#1b2747" stroke-width="4"/></svg>`,
  people: `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="36" cy="46" r="16" fill="#f3c7a1" stroke="#1b2747" stroke-width="4"/><circle cx="70" cy="40" r="18" fill="#e7b48a" stroke="#1b2747" stroke-width="4"/><circle cx="96" cy="50" r="14" fill="#f6d3b0" stroke="#1b2747" stroke-width="4"/><path d="M16 96c4-18 14-26 24-26s18 8 22 26M50 96c4-20 14-30 26-30s20 10 24 30M84 96c2-14 8-20 16-20 8 0 12 6 14 20" fill="#3d6fbf" stroke="#1b2747" stroke-width="4"/></svg>`,
  mail: `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M24 40h72l-8 48H32z" fill="#c48955" stroke="#1b2747" stroke-width="4"/><path d="M24 40l36 28 36-28" fill="none" stroke="#1b2747" stroke-width="4"/><rect x="46" y="58" width="28" height="18" rx="3" fill="#f6f1e6" stroke="#1b2747" stroke-width="3"/></svg>`,
  milk: `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M38 34h18l6 14v40a10 10 0 0 1-10 10H42a10 10 0 0 1-10-10V48z" fill="#f7f4ee" stroke="#1b2747" stroke-width="4"/><path d="M70 38h16l6 12v38a10 10 0 0 1-10 10H74a10 10 0 0 1-10-10V50z" fill="#fff" stroke="#1b2747" stroke-width="4"/><rect x="40" y="28" width="14" height="8" rx="2" fill="#d0d6e0" stroke="#1b2747" stroke-width="3"/></svg>`,
};

const HALT_SAY = {
  coal: "Coal! Tap the coal!",
  people: "Passengers! Tap the people!",
  mail: "Mail! Tap the mail!",
  milk: "Milk! Tap the milk!",
};

export function mountRide(root, game) {
  const gauge = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  gauge.setAttribute("viewBox", "0 0 100 78");
  gauge.setAttribute("aria-hidden", "true");
  gauge.innerHTML = `<defs><radialGradient id="gaugeFace" cx="40%" cy="30%" r="70%"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#e7d3a8"/></radialGradient></defs><circle cx="50" cy="58" r="40" fill="#8a5a2a" stroke="#1b2747" stroke-width="3"/><circle cx="50" cy="58" r="34" fill="url(#gaugeFace)" stroke="#1b2747" stroke-width="3"/><path d="M18 58 A32 32 0 0 1 82 58" fill="none" stroke="#1b2747" stroke-width="6" stroke-linecap="round"/><g stroke="#1b2747" stroke-width="2" stroke-linecap="round"><path d="M22 46 l6 4"/><path d="M32 32 l4 6"/><path d="M50 26 v7"/><path d="M68 32 l-4 6"/><path d="M78 46 l-6 4"/></g><circle cx="50" cy="20" r="3" fill="#e8412c" stroke="#1b2747" stroke-width="1"/>`;
  const needle = document.createElementNS("http://www.w3.org/2000/svg", "g");
  needle.id = "needle";
  needle.innerHTML = `<line x1="50" y1="58" x2="50" y2="24" stroke="#e8412c" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="58" r="6" fill="#f6d48a" stroke="#1b2747" stroke-width="2"/>`;
  gauge.append(needle);

  const go = el("button", { id: "cGo", class: "golever", type: "button", text: "GO", "aria-label": "Make the train go" });
  const lamps = el("div", { class: "lamps", id: "powerLamps" }, [0, 1, 2, 3, 4].map(() => el("i")));
  const throttle = el("input", { id: "cThrottle", type: "range", min: "0", max: "2", step: "1", value: "1", "aria-label": "Throttle, turtle to rabbit" });
  const horn = el("button", { class: "cord", type: "button", "aria-label": "Horn" }, [
    el("span", { class: "knob" }),
  ]);
  horn.querySelector(".knob").innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M22 4v14" fill="none" stroke="#6d4b33" stroke-width="3" stroke-linecap="round"/><rect x="14" y="2" width="16" height="8" rx="4" fill="#f6d48a" stroke="#1b2747" stroke-width="2"/><path d="M16 22h10l12-7v18l-12-7H16z" fill="#e0b15a" stroke="#1b2747" stroke-width="2"/><path d="M38 13c6 2 8 8 8 11s-2 9-8 11" fill="#f4d48a" stroke="#1b2747" stroke-width="2"/></svg>`;
  const cab = el("div", { class: "cab" }, [
    el("div", { class: "dial" }, [gauge, el("span", { class: "plabel", text: "Speed" })]),
    el("label", { class: "throttle" }, [
      el("span", { class: "ends" }, [el("span", { class: "critter", text: "🐢" }), el("span", { class: "critter", text: "🐇" })]),
      throttle,
    ]),
    go,
    el("div", { class: "power" }, [el("span", { class: "plabel", text: "Power" }), lamps]),
    horn,
  ]);
  const haltArt = el("div", { class: "halt-art" });
  const halt = el("button", { id: "halt", class: "halt", type: "button", hidden: "hidden", "aria-label": "Tap the picture!" }, [haltArt]);
  const back = el("button", { class: "ride-back", type: "button", "aria-label": "Back to the map" });
  back.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="10" width="36" height="28" rx="4" fill="#fffaf3" stroke="#1b2747" stroke-width="3"/><path d="M6 24h36M24 10v28M14 18h6M28 30h6" stroke="#1b2747" stroke-width="2"/></svg>`;
  const screen = el("section", { id: "ride", class: "screen ride-screen", hidden: "hidden" }, [
    back,
    halt,
    cab,
  ]);
  root.append(screen);

  function syncCab() {
    const ride = game.ride;
    if (!ride) return;
    const running = ride.state === "run" && !ride.userStop;
    go.textContent = running ? "STOP" : "GO";
    go.classList.toggle("stop", running);
    go.setAttribute("aria-label", running ? "Stop the train" : "Make the train go");
    [...lamps.children].forEach((lamp, index) => lamp.classList.toggle("on", index < ride.power));
    const angle = -78 + 156 * Math.max(0, Math.min(1, (ride.v || 0) / topSpeed()));
    needle.setAttribute("transform", `rotate(${angle.toFixed(1)} 50 58)`);
    if (String(ride.throttle) !== throttle.value) throttle.value = String(ride.throttle);
  }
  game.syncCab = syncCab;

  function haltLine(station) {
    return (station && HALT_SAY[station.pickup]) || "Tap the picture!";
  }

  function resumePickup() {
    const ride = game.ride;
    if (!ride || ride.state !== "halt") return;
    const stop = ride.stations.find((item) => item.pickup && !item.done);
    if (stop) stop.done = true;
    ride.state = "run";
    ride.userStop = false;
    game.hideHalt();
    sfx.whistle(game.save);
    speak("Off we go!", game.save);
    syncCab();
  }

  const haltIdle = armIdle({
    paused: () => !!(game.shotQuestion || game.shotFeature || game.shotEnd),
    active: () => !!(game.ride && game.ride.state === "halt" && !halt.hidden),
    onNudge: () => {
      const stop = game.ride && game.ride.stations.find((item) => item.pickup && !item.done);
      halt.classList.add("hint");
      speak(haltLine(stop), game.save);
    },
    onGive: () => resumePickup(),
  });

  game.showHalt = (station) => {
    haltArt.innerHTML = CARGO[station.pickup] || CARGO.coal;
    halt.hidden = false;
    halt.classList.remove("hint");
    halt.setAttribute("aria-label", haltLine(station));
    speak(haltLine(station), game.save);
    haltIdle.start();
  };
  game.hideHalt = () => {
    halt.hidden = true;
    halt.classList.remove("hint");
    haltIdle.stop();
  };
  halt.addEventListener("click", () => resumePickup());

  go.addEventListener("click", () => {
    const ride = game.ride;
    if (!ride || ride.state === "done") return;
    if (ride.state === "question") {
      const card = document.getElementById("question");
      if (card && !card.hidden && game.nudgeQuestion && game.nudgeQuestion()) {
        syncCab();
        return;
      }
      const stop = ride.stations.find((item) => !item.done && !item.end && !item.pickup);
      if (stop) stop.done = true;
      ride.question = null;
      ride.state = "run";
      ride.userStop = false;
      if (game.hideQuestion) game.hideQuestion();
      speak("Off we go!", game.save);
      syncCab();
      return;
    }
    if (ride.state === "halt") {
      resumePickup();
      return;
    }
    sfx.whistle(game.save);
    if (ride.state === "ready" || ride.userStop) {
      ride.state = "run";
      ride.userStop = false;
      speak("All aboard! Off we go!", game.save);
    } else if (ride.state === "run") {
      ride.userStop = true;
      ride.v = 0;
      speak("Stop!", game.save);
    }
    syncCab();
  });
  horn.addEventListener("click", () => {
    playHorn(game.save);
    speak("Toot toot!", game.save);
  });
  throttle.addEventListener("input", () => {
    if (!game.ride) return;
    game.ride.throttle = Number(throttle.value);
    sfx.pop(game.save);
    speak(["Slow like a turtle.", "Regular speed.", "Fast like a bunny!"][game.ride.throttle], game.save);
  });
  back.addEventListener("click", () => {
    sfx.pop(game.save);
    game.hideQuestion && game.hideQuestion();
    game.ride = null;
    game.go("map");
    speak("Pick a ride!", game.save);
  });

  game.onScreen((id) => {
    screen.hidden = id !== "ride";
    game.hideHalt();
    if (id !== "ride") return;
    const ride = createRide(game.rideIndex || 0);
    game.ride = ride;
    if (game.shotFeature) {
      ride.x = featureFocus(ride, game.shotFeature);
      ride.state = "ready";
    } else if (game.shotEnd) {
      const end = ride.stations.find((station) => station.end);
      ride.x = end.x;
      ride.state = "done";
      end.done = true;
      requestAnimationFrame(() => {
        game.showResults({ stars: 3, earned: 8, starCount: 4, firstTry: 2, asked: 2 });
      });
    } else if (game.shotQuestion) {
      const first = ride.stations.find((station) => !station.end && !station.pickup);
      ride.x = first.x;
      ride.state = "question";
      const question = openQuestion(ride, game.save);
      game.showQuestion(question, first.name);
    } else {
      speak(`${ride.spoken}! Press the green GO button.`, game.save);
    }
    syncCab();
  });
}
