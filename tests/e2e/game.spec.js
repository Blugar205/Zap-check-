import fs from "node:fs";
import { expect, test } from "@playwright/test";

const oldSave = JSON.parse(fs.readFileSync(new URL("../fixtures/old-save.json", import.meta.url), "utf8"));

const viewports = [
  [390, 844, "phone_portrait"],
  [844, 390, "phone_landscape"],
  [820, 1180, "tablet_portrait"],
  [1180, 820, "tablet_landscape"],
  [1100, 700, "laptop"],
  [1920, 1080, "monitor"],
];

async function ready(page, { plate = true } = {}) {
  await page.waitForFunction(() => window.__WSA && window.__WSA.ready === true);
  const failed = await page.evaluate(() => window.__WSA.failed);
  expect(failed, "painted files that failed to load").toEqual([]);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => {
    const logo = document.querySelector(".logo-btn img");
    return logo && logo.complete && logo.naturalWidth > 0;
  });
  if (plate) {
    await page.waitForFunction(() => {
      const text = document.querySelector(".plate-text b");
      return text && text.getBoundingClientRect().height > 0;
    });
  }
}

test("home and map at every viewport, with no console errors", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  fs.mkdirSync("tests/screenshots", { recursive: true });

  for (const [width, height, name] of viewports) {
    await page.setViewportSize({ width, height });
    await page.goto("/?still=1");
    await ready(page);
    await expect(page.locator(".plate-text")).toContainText("All aboard, Engineer!");
    await expect(page.locator(".count")).toHaveText("25");
    const ride = page.getByRole("button", { name: "Ride", exact: true });
    const box = await ride.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(64);
    expect(box.width).toBeGreaterThanOrEqual(64);
    await page.screenshot({ path: `tests/screenshots/home_${name}.png` });
    await ride.click();
    await expect(page.locator("#map")).toBeVisible();
    await expect(page.getByRole("button", { name: /Spring Meadow, ride 1/ })).toBeVisible();
    await page.screenshot({ path: `tests/screenshots/map_${name}.png` });
    await page.getByRole("button", { name: "Back to the station" }).click();
    await expect(page.locator("#home")).toBeVisible();
  }

  expect(errors, errors.join("\n")).toEqual([]);
});

test("an old save loads, migrates, and shows Sam's tickets", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.addInitScript((json) => {
    localStorage.setItem("whistle-stop-academy-v1", json);
  }, JSON.stringify(oldSave));
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto("/?still=1");
  await ready(page);
  await expect(page.locator(".plate-text")).toContainText("All aboard, Engineer Sam!");
  await expect(page.locator(".count")).toHaveText("137");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("whistle-stop-academy-v1")));
  expect(stored.version).toBe(2);
  expect(stored.engine).toBe("mountain");
  expect(stored.engines.mountain).toEqual({ color: "green", shine: 3 });
  expect(stored.engines.puffer).toEqual({ color: "red", shine: 2 });
  expect(stored.cars[0]).toEqual({ type: "box", color: "yellow", shine: 2, wheel: "gold" });
  expect(stored.depot[0].type).toBe("fruit");
  expect(stored.caboose).toMatchObject({ on: true, shine: 2, wheel: "gold" });
  expect(stored.horn).toBe("duck");
  expect(stored.smoke).toBe("rainbow");
  expect(stored.voiceName).toBe("Samantha (Enhanced)");
  expect(stored.sound).toBe(false);
  expect(stored.stats.colors).toEqual({ firstTry: 8, attempts: 10, streak: 0, missStreak: 0, band: 0, weak: [] });
  expect(stored.locos).toBeUndefined();
  await page.getByRole("button", { name: "Ride", exact: true }).click();
  await expect(page.getByRole("button", { name: /Spring Meadow, ride 1/ })).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

async function rollToQuestion(page) {
  await expect.poll(async () => {
    if (await page.locator("#question").isVisible()) return "question";
    if (await page.locator("#halt").isVisible()) return "halt";
    return "";
  }, { timeout: 100000 }).not.toBe("");
  for (let i = 0; i < 8; i += 1) {
    if (await page.locator("#question").isVisible()) return;
    if (await page.locator("#halt").isVisible()) await page.locator("#cGo").click();
    await page.waitForTimeout(500);
  }
  await expect(page.locator("#question")).toBeVisible({ timeout: 30000 });
}

test("a ride opens a question, a miss changes it, a hit adds power, and the ride pays out", async ({ page }) => {
  test.setTimeout(240000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Ride", exact: true }).click();
  await expect(page.locator(".stop.locked svg")).toHaveCount(19);
  await page.getByRole("button", { name: /Spring Meadow, ride 1/ }).click();
  await expect(page.locator("#cGo")).toBeVisible();
  await page.locator("#cGo").click();
  await page.waitForTimeout(800);
  const needle = await page.locator("#needle").getAttribute("transform");
  expect(needle).not.toContain("rotate(-78.0");
  await rollToQuestion(page);
  const before = await page.locator("#qText").innerText();
  await page.locator('#qChoices [data-ok="0"]').first().click();
  await expect(page.locator("#qText")).not.toHaveText(before, { timeout: 4000 });
  await expect(page.locator(".lamps i.on")).toHaveCount(0);
  await page.locator('#qChoices [data-ok="1"]').first().click();
  await expect(page.locator("#question")).toBeHidden({ timeout: 4000 });
  await rollToQuestion(page);
  await page.locator('#qChoices [data-ok="1"]').first().click();
  await expect(page.locator(".lamps i.on")).toHaveCount(1);
  await expect(page.locator("#question")).toBeHidden({ timeout: 4000 });
  await expect(page.locator("#results")).toBeVisible({ timeout: 140000 });
  await expect(page.locator("#resTickets")).toBeVisible();
  await expect(page.locator(".res-map")).toHaveAttribute("aria-label", "Back to the map");
  await expect(page.locator("#home")).toBeHidden();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("whistle-stop-academy-v1")));
  expect(stored.stars["0"]).toBeGreaterThan(0);
  expect(stored.unlocked).toBeGreaterThan(0);
  expect(stored.tickets).toBeGreaterThan(25);
  expect(errors, errors.join("\n")).toEqual([]);
});

const seasons = ["spring", "summer", "fall", "winter", "night"];

test("each season and night at every size, and a 10-car frame stays under 12 ms", async ({ page }) => {
  test.setTimeout(180000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  fs.mkdirSync("tests/screenshots", { recursive: true });
  for (const season of seasons) {
    for (const [width, height, name] of viewports) {
      await page.setViewportSize({ width, height });
      await page.goto(`/?season=${season}`);
      await ready(page, { plate: false });
      await expect(page.locator("#question")).toBeVisible();
      await expect(page.locator("#qText")).not.toHaveText("");
      if ((season === "spring" && (name === "phone_portrait" || name === "tablet_landscape")) || name === "laptop") {
        await page.screenshot({ path: `tests/screenshots/ride_${season}_${name}.png` });
      } else {
        await page.screenshot({ path: `tests/screenshots/ride_${season}_${name}.png` });
      }
    }
  }
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.goto("/?bench=1");
  await ready(page);
  await page.waitForFunction(() => window.__WSA.paintMs() > 0);
  await page.waitForTimeout(400);
  const ms = await page.evaluate(() => window.__WSA.paintMs());
  expect(ms).toBeLessThan(12);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("cab stays round on a phone, and the world shows tunnel, bridge, crossing, gate, and night", async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?season=spring");
  await ready(page, { plate: false });
  const go = await page.locator("#cGo").boundingBox();
  expect(go.width).toBeGreaterThanOrEqual(64);
  expect(go.height).toBeGreaterThanOrEqual(64);
  expect(Math.abs(go.width - go.height)).toBeLessThan(3);
  const dial = await page.locator(".dial").boundingBox();
  expect(dial.x).toBeGreaterThanOrEqual(0);
  expect(dial.x + dial.width).toBeLessThanOrEqual(390);
  const horn = await page.locator(".cord").boundingBox();
  expect(horn.width).toBeGreaterThanOrEqual(64);
  expect(horn.height).toBeGreaterThanOrEqual(64);
  const card = await page.locator("#qCard").boundingBox();
  const rail = await page.evaluate(() => window.__WSA.view.rail);
  expect(card.y + card.height).toBeLessThan(rail - 8);
  const map = await page.locator(".ride-back").boundingBox();
  expect(map.width).toBeGreaterThanOrEqual(64);
  expect(map.x + map.width).toBeLessThanOrEqual(card.x + 8);
  await page.screenshot({ path: "tests/screenshots/cab_phone_portrait.png" });

  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto("/?season=spring");
  await ready(page, { plate: false });
  const wideDial = await page.locator(".dial").boundingBox();
  expect(wideDial.x).toBeGreaterThanOrEqual(0);
  expect(wideDial.y + wideDial.height).toBeLessThanOrEqual(820);
  const throttle = await page.locator(".throttle").boundingBox();
  expect(throttle.width).toBeLessThan(260);
  const critter = await page.locator(".critter").first().boundingBox();
  expect(critter.height).toBeGreaterThanOrEqual(40);
  const knob = await page.locator("#cThrottle").boundingBox();
  expect(knob.height).toBeGreaterThanOrEqual(64);
  await page.screenshot({ path: "tests/screenshots/cab_tablet_landscape.png" });
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto("/?celebrate=1");
  await ready(page, { plate: false });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: "tests/screenshots/celebrate_tablet_landscape.png" });
  await expect(page.locator("#home")).toBeHidden();
  await expect(page.locator("#ride")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?celebrate=1");
  await ready(page, { plate: false });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: "tests/screenshots/celebrate_phone_portrait.png" });
  await expect(page.locator("#home")).toBeHidden();
  await expect(page.locator("#ride")).toBeVisible();
  await page.goto("/");
  await ready(page, { plate: true });
  await page.screenshot({ path: "tests/screenshots/home_phone_portrait.png" });

  for (const feature of ["tunnel", "bridge", "crossing", "gate", "night"]) {
    for (const [width, height, name] of viewports) {
      await page.setViewportSize({ width, height });
      await page.goto(`/?feature=${feature}`);
      await ready(page, { plate: false });
      await expect(page.locator("#question")).toBeHidden();
      await page.screenshot({ path: `tests/screenshots/${feature}_${name}.png` });
    }
  }
  expect(errors, errors.join("\n")).toEqual([]);
});

test("grown-ups opens at every size and preview does not write the save", async ({ page }) => {
  test.setTimeout(90000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  for (const [width, height, name] of viewports) {
    await page.setViewportSize({ width, height });
    await page.goto("/?grown=1");
    await ready(page, { plate: false });
    await expect(page.locator("#grown")).toBeVisible();
    await expect(page.locator("#report")).toBeVisible();
    if (name === "phone_portrait" || name === "tablet_landscape") {
      await page.screenshot({ path: `tests/screenshots/grown_${name}.png` });
    }
  }
  const before = await page.evaluate(() => localStorage.getItem("whistle-stop-academy-v1"));
  await page.evaluate(() => window.__WSA.game.setPreview(true));
  await page.evaluate(() => {
    window.__WSA.game.save.tickets = 3;
    window.__WSA.writeSave(window.__WSA.game.save);
  });
  const after = await page.evaluate(() => localStorage.getItem("whistle-stop-academy-v1"));
  expect(after).toBe(before);
  await expect(page.locator("#previewBanner")).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("the train yard shows engines, a legendary effect, and a shined train", async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  for (const [width, height, name] of viewports) {
    await page.setViewportSize({ width, height });
    await page.goto("/?yard=1");
    await ready(page, { plate: false });
    await expect(page.locator("#yard")).toBeVisible();
    await expect(page.locator(".yard-tab")).toHaveCount(6);
    await page.waitForTimeout(700);
    if (name === "phone_portrait" || name === "tablet_landscape") {
      await page.screenshot({ path: `tests/screenshots/yard_${name}.png` });
    }
  }
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto("/?yard=fireball");
  await ready(page, { plate: false });
  await page.waitForTimeout(500);
  await page.screenshot({ path: "tests/screenshots/yard_legend_tablet_landscape.png" });
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto("/?yard=shine");
  await ready(page, { plate: false });
  await page.waitForTimeout(400);
  await page.screenshot({ path: "tests/screenshots/yard_shine_tablet_landscape.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?yard=shine");
  await ready(page, { plate: false });
  await page.screenshot({ path: "tests/screenshots/yard_shine_phone_portrait.png" });
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.goto("/?bench=1");
  await ready(page);
  await page.waitForFunction(() => window.__WSA.paintMs() > 0);
  await page.waitForTimeout(400);
  const ms = await page.evaluate(() => window.__WSA.paintMs());
  expect(ms).toBeLessThan(12);
  expect(errors, errors.join("\n")).toEqual([]);
});

async function beginSpringRide(page) {
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Ride", exact: true }).click();
  await page.getByRole("button", { name: /Spring Meadow, ride 1/ }).click();
  await expect(page.locator("#cGo")).toBeVisible();
  await page.locator("#cGo").click();
}

async function rideToResults(page, mode) {
  const start = Date.now();
  let sawCoal = false;
  while (Date.now() - start < 170000) {
    if (await page.locator("#results").isVisible()) return sawCoal;
    if (mode === "answer") {
      if (await page.locator("#halt").isVisible()) {
        if (!sawCoal) {
          await expect(page.locator("#halt")).toHaveAttribute("aria-label", "Coal! Tap the coal!");
          sawCoal = true;
        }
        await page.locator("#halt").click();
      } else if (await page.locator("#question").isVisible()) {
        const ok = page.locator('#qChoices [data-ok="1"]');
        if (await ok.count()) await ok.first().click();
        else if (await page.locator(".pile .cargo-item").count()) await page.locator(".pile .cargo-item").first().click();
      }
    }
    await page.waitForTimeout(mode === "idle" ? 400 : 200);
  }
  await expect(page.locator("#results")).toBeVisible();
  return sawCoal;
}

test("a full ride finishes when each stop is answered and nothing else is touched", async ({ page }) => {
  test.setTimeout(200000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await beginSpringRide(page);
  const sawCoal = await rideToResults(page, "answer");
  expect(sawCoal).toBe(true);
  await expect(page.locator("#results")).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("a full ride finishes when every stop is left idle", async ({ page }) => {
  test.setTimeout(200000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await beginSpringRide(page);
  await rideToResults(page, "idle");
  await expect(page.locator("#results")).toBeVisible();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("whistle-stop-academy-v1")));
  expect(stored.stars["0"]).toBeGreaterThan(0);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("still water and the crossing road stay pixel-steady on a phone and a tablet", async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  const shots = [
    [390, 844, "bridge"],
    [1180, 820, "bridge"],
    [390, 844, "crossing"],
    [1180, 820, "crossing"],
  ];
  for (const [width, height, feature] of shots) {
    await page.setViewportSize({ width, height });
    await page.goto(`/?feature=${feature}&still=1`);
    await ready(page, { plate: false });
    await page.waitForTimeout(600);
    const hash = () => page.evaluate(() => {
      const canvas = document.getElementById("world");
      const ctx = canvas.getContext("2d", { alpha: false });
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let n = 2166136261;
      for (let i = 0; i < data.length; i += 4) {
        n ^= data[i];
        n = Math.imul(n, 16777619);
        n ^= data[i + 1];
        n = Math.imul(n, 16777619);
        n ^= data[i + 2];
        n = Math.imul(n, 16777619);
      }
      return n >>> 0;
    });
    const first = await hash();
    await page.waitForTimeout(300);
    const second = await hash();
    expect(second, `${feature} ${width}x${height}`).toBe(first);
  }
  expect(errors, errors.join("\n")).toEqual([]);
});
