/**
 * Station question card. Phase 2 fills this in.
 * A wrong tap speaks a hint, then a different question of the same skill.
 */
export function mountQuestion(root) {
  const screen = document.createElement("section");
  screen.id = "question";
  screen.className = "screen";
  screen.hidden = true;
  screen.setAttribute("data-phase", "2");
  root.append(screen);
  return screen;
}

export function ask() {
  return null;
}
