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
    } else if (game.shotEnd) {
      const end = ride.stations.find((station) => station.end);
      ride.x = end.x;
      ride.state = "done";
      end.done = true;
      requestAnimationFrame(() => {
        game.showResults({ stars: 3, earned: 8, starCount: 4, firstTry: 2, asked: 2 });
      });
    } else if (game.shotQuestion) {
      const first = ride.stations.find((station) => !station.end);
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
