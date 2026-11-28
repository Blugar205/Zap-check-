import { sfx } from "../audio.js";
import { el } from "../dom.js";
import { speak } from "../speech.js";

export function mountGrownups(root, game) {
  const close = el("button", {
    class: "big-back",
    type: "button",
    text: "Close",
    onclick: () => {
      sfx.pop(game.save);
      game.go("home");
    },
  });
  const screen = el("section", { id: "grown", class: "screen dim", hidden: "hidden" }, [
    el("div", { class: "sheet grown-sheet" }, [
      el("div", { class: "bar" }, [el("h2", { text: "Grown-ups" })]),
      el("div", { class: "grown-body" }, [
        el("p", {
          text: "Voice, the learning report, and preview mode live here in a later update. Progress stays on this tablet.",
        }),
        close,
      ]),
    ]),
  ]);
  root.append(screen);
  game.onScreen((id) => {
    screen.hidden = id !== "grown";
    if (id === "grown") close.focus();
  });
}

export function holdButton(node, ms, fn) {
  let timer = 0;
  let frame = 0;
  let started = 0;
  const bar = node.querySelector(".fillbar");
  const stop = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (bar) bar.style.transform = "scaleX(0)";
  };
  const tick = () => {
    const p = Math.min(1, (performance.now() - started) / ms);
    if (bar) bar.style.transform = `scaleX(${p})`;
    if (p < 1) frame = requestAnimationFrame(tick);
  };
  node.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    started = performance.now();
    tick();
    timer = setTimeout(() => {
      stop();
      fn();
    }, ms);
  });
  for (const type of ["pointerup", "pointerleave", "pointercancel"]) node.addEventListener(type, stop);
}
