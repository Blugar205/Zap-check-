import { playHorn, sfx } from "../audio.js";
import { el } from "../dom.js";
import { createRide, openQuestion } from "../ride.js";
import { speak } from "../speech.js";
import { featureFocus } from "../world.js";

export function mountRide(root, game) {
  const needle = document.createElementNS("http://www.w3.org/2000/svg", "line");
  needle.setAttribute("x1", "50");
  needle.setAttribute("y1", "58");
  needle.setAttribute("x2", "50");
  needle.setAttribute("y2", "22");
  needle.setAttribute("stroke", "#e8412c");
  needle.setAttribute("stroke-width", "5");
  needle.setAttribute("stroke-linecap", "round");
  needle.id = "needle";
  const gauge = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  gauge.setAttribute("viewBox", "0 0 100 70");
  gauge.setAttribute("aria-hidden", "true");
  const arc = document.createElementNS("http://www.w3.org/2000/svg", "path");
  arc.setAttribute("d", "M12 60 A38 38 0 0 1 88 60");
  arc.setAttribute("fill", "none");
  arc.setAttribute("stroke", "#1b2747");
  arc.setAttribute("stroke-width", "8");
  arc.setAttribute("stroke-linecap", "round");
  gauge.append(arc, needle);

  const go = el("button", { id: "cGo", class: "golever", type: "button", text: "GO", "aria-label": "Make the train go" });
  const lamps = el("div", { class: "lamps", id: "powerLamps" }, [0, 1, 2, 3, 4].map(() => el("i")));
  const throttle = el("input", { id: "cThrottle", type: "range", min: "0", max: "2", step: "1", value: "1", "aria-label": "Throttle, turtle to rabbit" });
  const horn = el("button", { class: "cord", type: "button", "aria-label": "Horn" }, [
    el("span", { class: "knob" }),
  ]);
  horn.querySelector(".knob").innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 8c8 2 10 10 8 16" fill="none" stroke="#8a5a2a" stroke-width="3" stroke-linecap="round"/><path d="M14 22c8 2 14 0 20-6 4 6 2 14-4 18-8 6-18 4-22-2 2-4 4-8 6-10z" fill="#e0b15a" stroke="#1b2747" stroke-width="2"/><ellipse cx="34" cy="16" rx="8" ry="6" fill="#f6d48a" stroke="#1b2747" stroke-width="2"/><circle cx="16" cy="30" r="3" fill="#8a5a2a"/></svg>`;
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
  const back = el("button", { class: "ride-back", type: "button", "aria-label": "Back to the map" });
  back.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="10" width="36" height="28" rx="4" fill="#fffaf3" stroke="#1b2747" stroke-width="3"/><path d="M6 24h36M24 10v28M14 18h6M28 30h6" stroke="#1b2747" stroke-width="2"/></svg>`;
  const screen = el("section", { id: "ride", class: "screen ride-screen", hidden: "hidden" }, [
    back,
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
    const max = 150 * 1.7 * 1.42;
    const angle = -78 + 156 * Math.max(0, Math.min(1, ride.v / max));
    needle.style.transform = `rotate(${angle.toFixed(1)}deg)`;
    needle.style.transformOrigin = "50px 58px";
    if (String(ride.throttle) !== throttle.value) throttle.value = String(ride.throttle);
  }
  game.syncCab = syncCab;

  go.addEventListener("click", () => {
    const ride = game.ride;
    if (!ride || ride.state === "question" || ride.state === "done") return;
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
    if (id !== "ride") return;
    const ride = createRide(game.rideIndex || 0);
    game.ride = ride;
    if (game.shotFeature) {
      ride.x = featureFocus(ride, game.shotFeature);
      ride.state = "ready";
    } else if (game.shotQuestion) {
      const first = ride.stations.find((station) => !station.end);
      ride.x = first.x;
      ride.state = "question";
      const question = openQuestion(ride);
      game.showQuestion(question, first.name);
    } else {
      speak(`${ride.spoken}! Press the green GO button.`, game.save);
    }
    syncCab();
  });
}
