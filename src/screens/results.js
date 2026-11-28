/**
 * End of the line. Phase 2 pays tickets and stars here.
 * Preview mode (phase 5) must not write the save from this screen.
 */
export function mountResults(root) {
  const screen = document.createElement("section");
  screen.id = "results";
  screen.className = "screen";
  screen.hidden = true;
  screen.setAttribute("data-phase", "2");
  root.append(screen);
  return screen;
}
