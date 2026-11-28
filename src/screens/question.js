import { sfx } from "../audio.js";
import { imageReady, loadImage } from "../assets.js";
import { flyCoins } from "../coins.js";
import { el } from "../dom.js";
import { armIdle } from "../idle.js";
import { replaceQuestion, solveQuestion } from "../ride.js";
import { speak } from "../speech.js";
import { paintCarCard } from "../train.js";

export function mountQuestion(root, game) {
  const station = el("span", { id: "qStation" });
  const text = el("p", { id: "qText", class: "qtext" });
  const visual = el("div", { id: "qVisual", class: "qvisual" });
  const choices = el("div", { id: "qChoices", class: "qchoices" });
  const again = el("button", {
    class: "again",
    type: "button",
    "aria-label": "Say it again",
  });
  again.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 20h8l10-8v24L16 28H8z" fill="#1b2747"/><path d="M32 16c5 4 5 12 0 16M36 12c8 6 8 18 0 24" fill="none" stroke="#1b2747" stroke-width="3" stroke-linecap="round"/></svg>`;
  const screen = el("section", { id: "question", class: "screen qscreen", hidden: "hidden" }, [
    el("div", { class: "qcard", id: "qCard" }, [
      el("div", { class: "sign" }, [station]),
      el("div", { class: "qhead" }, [text, again]),
      visual,
      choices,
    ]),
  ]);
  root.append(screen);
  let busy = false;

  again.addEventListener("click", () => {
    const question = game.ride && game.ride.question;
    if (!question) return;
    sfx.pop(game.save);
    speak(question.say, game.save);
  });

  function paint(question, stationName) {
    station.textContent = stationName || "";
    text.textContent = question.text;
    visual.innerHTML = question.visual || "";
    visual.hidden = !question.visual;
    choices.innerHTML = "";
    const wide = window.innerWidth > window.innerHeight;
    const cols = question.cols || (question.choices.length <= 2 ? question.choices.length : wide ? Math.min(4, question.choices.length) : 2);
    choices.style.setProperty("--cols", String(Math.max(1, cols)));
    choices.hidden = !question.choices.length;
    question.choices.forEach((choice, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice";
      button.dataset.ok = choice.ok ? "1" : "0";
      if (choice.car) {
        const canvas = document.createElement("canvas");
        canvas.className = "car-art";
        canvas.width = 280;
        canvas.height = 180;
        button.append(canvas);
        const choiceArt = loadImage(`cars/choice_${choice.car.color}.webp`);
        const drawCar = () => {
          const g = canvas.getContext("2d");
          if (imageReady(choiceArt)) {
            g.clearRect(0, 0, canvas.width, canvas.height);
            const scale = Math.min(canvas.width / choiceArt.img.naturalWidth, canvas.height / choiceArt.img.naturalHeight);
            const w = choiceArt.img.naturalWidth * scale;
            const h = choiceArt.img.naturalHeight * scale;
            g.drawImage(choiceArt.img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
            return;
          }
          if (!paintCarCard(g, canvas.width, canvas.height, choice.car)) {
            window.requestAnimationFrame(drawCar);
          }
        };
        drawCar();
      } else button.innerHTML = choice.html;
      const pick = (event) => {
        if (event && event.pointerType === "mouse" && event.type === "pointerup" && event.button !== 0) return;
        choose(index, button);
      };
      button.addEventListener("pointerdown", pick);
      button.addEventListener("pointerup", pick);
      button.addEventListener("click", pick);
      choices.append(button);
    });
    if (question.cargo) paintCargo(question);
    screen.hidden = false;
  }

  function paintCargo(question) {
    const { emoji, need, pile } = question.cargo;
    visual.hidden = false;
    visual.innerHTML = "";
    const count = el("b", { class: "cargo-count", text: "0" });
    const tray = el("div", { class: "tray" });
    const heap = el("div", { class: "pile" });
    let n = 0;
    visual.append(count, tray, heap);
    for (let i = 0; i < pile; i++) {
      const button = el("button", { class: "cargo-item", type: "button", text: emoji });
      button.addEventListener("click", () => {
        if (busy || !game.ride || game.ride.state !== "question") return;
        sfx.pop(game.save);
        if (button.parentElement === heap) tray.append(button);
        else heap.append(button);
        n = tray.children.length;
        count.textContent = String(n);
        speak(String(n), game.save);
        questionIdle.start();
        if (n === need) {
          busy = true;
          window.setTimeout(() => right(`Yes! ${need} ${question.cargo.name}!`), 350);
        }
      });
      heap.append(button);
    }
  }

  let lastPick = 0;
  function choose(index, button) {
    const ride = game.ride;
    const question = ride && ride.question;
    const now = performance.now();
    if (now - lastPick < 450) return;
    if (!question || busy || ride.state !== "question") return;
    questionIdle.stop();
    lastPick = now;
    const choice = question.choices[index];
    if (choice.ok) {
      busy = true;
      button.classList.add("yes");
      const box = button.getBoundingClientRect();
      flyCoins(box.left + box.width / 2, box.top + box.height / 2, 3);
      right(choice.say);
      return;
    }
    ride.tries += 1;
    button.classList.remove("shake");
    void button.offsetWidth;
    button.classList.add("shake");
    speak(`${choice.say} Let's try a new one!`, game.save);
    busy = true;
    window.setTimeout(() => {
      if (!game.ride || game.ride.state !== "question") {
        busy = false;
        return;
      }
      game.ride.save = game.save;
      const next = replaceQuestion(game.ride);
      busy = false;
      if (next) {
        paint(next, station.textContent);
        speak(next.say, game.save);
        questionIdle.start();
      }
    }, 1400);
  }

  function right(line) {
    questionIdle.stop();
    const ride = game.ride;
    const firstTry = ride.tries === 0;
    const result = solveQuestion(ride, game.save, { firstTry });
    sfx.yes(game.save);
    const powerLine = firstTry ? " Power makes your train go faster!" : "";
    speak(`${line}${powerLine}`, game.save);
    game.syncCab && game.syncCab();
    window.setTimeout(() => {
      screen.hidden = true;
      busy = false;
    }, firstTry ? 1600 : 1100);
    return result;
  }

  function giveUp() {
    const ride = game.ride;
    const question = ride && ride.question;
    if (!question || busy || !ride || ride.state !== "question" || screen.hidden) return;
    ride.tries = Math.max(ride.tries, 1);
    const choice = (question.choices || []).find((item) => item.ok);
    busy = true;
    if (choice) {
      const buttons = [...choices.querySelectorAll(".choice")];
      const index = question.choices.indexOf(choice);
      if (buttons[index]) buttons[index].classList.add("yes");
      right(choice.say || "Off we go!");
      return;
    }
    right("Off we go!");
  }

  const questionIdle = armIdle({
    paused: () => !!(game.shotQuestion || game.shotFeature || game.shotEnd),
    active: () => !!(game.ride && game.ride.state === "question" && !screen.hidden && !busy),
    onNudge: () => {
      const question = game.ride && game.ride.question;
      speak((question && question.say) || "Tap a picture!", game.save);
      screen.querySelectorAll(".choice, .cargo-item").forEach((node) => node.classList.add("showme"));
    },
    onGive: () => giveUp(),
  });

  game.showQuestion = (question, stationName) => {
    busy = false;
    questionIdle.stop();
    if (!question) return;
    paint(question, stationName);
    speak(question.say, game.save);
    questionIdle.start();
  };
  game.nudgeQuestion = () => {
    const question = game.ride && game.ride.question;
    if (!question || screen.hidden) return false;
    speak(question.say || "Tap a picture!", game.save);
    screen.querySelectorAll(".choice, .cargo-item").forEach((node) => {
      node.classList.remove("nudge");
      void node.offsetWidth;
      node.classList.add("nudge");
    });
    return true;
  };
  game.hideQuestion = () => {
    questionIdle.stop();
    screen.hidden = true;
    busy = false;
  };
}
