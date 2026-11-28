export function el(tag, attrs = {}, kids = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value != null && value !== false) node.setAttribute(key, value);
  }
  for (const kid of kids) if (kid != null) node.append(kid);
  return node;
}

export function fitLine(node) {
  const box = node.parentElement;
  if (!box || !box.clientWidth || !box.clientHeight) return;
  const room = box.clientWidth * 0.98;
  let size = box.clientHeight * 0.78;
  node.style.fontSize = `${size}px`;
  if (node.scrollWidth > room) node.style.fontSize = `${Math.max(11, (size * room) / node.scrollWidth)}px`;
}

export function fitCount(node) {
  const box = node.parentElement;
  if (!box || !box.clientWidth) return;
  const digits = String(node.textContent || "").length;
  const size = box.clientWidth * (digits >= 4 ? 0.2 : digits === 3 ? 0.26 : digits === 1 ? 0.42 : 0.34);
  node.style.fontSize = `${Math.max(12, size)}px`;
}
