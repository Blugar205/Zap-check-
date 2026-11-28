/** Ticket coins that arc toward the top of the screen. */
export function flyCoins(x, y, count) {
  const n = Math.max(1, Math.min(8, count || 1));
  for (let i = 0; i < n; i++) {
    const coin = document.createElement("img");
    coin.src = "assets/ui/ticket.webp";
    coin.alt = "";
    coin.className = "fly-coin";
    coin.style.left = `${x + (i - n / 2) * 10}px`;
    coin.style.top = `${y}px`;
    document.body.append(coin);
    requestAnimationFrame(() => coin.classList.add("go"));
    window.setTimeout(() => coin.remove(), 900);
  }
}
