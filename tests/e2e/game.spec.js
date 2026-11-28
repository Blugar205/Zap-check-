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

async function ready(page) {
  await page.waitForFunction(() => window.__WSA && window.__WSA.ready === true);
  const failed = await page.evaluate(() => window.__WSA.failed);
  expect(failed, "painted files that failed to load").toEqual([]);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => {
    const logo = document.querySelector(".logo-btn img");
    const plate = document.querySelector(".plate-text b");
    return logo && logo.complete && logo.naturalWidth > 0 && plate && plate.getBoundingClientRect().height > 0;
  });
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
  expect(stored.stats.colors).toEqual({ firstTry: 8, attempts: 10 });
  expect(stored.locos).toBeUndefined();
  await page.getByRole("button", { name: "Ride", exact: true }).click();
  await expect(page.getByRole("button", { name: /Spring Meadow, ride 1/ })).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("a ride tap opens the ride placeholder", async ({ page }) => {
  await page.goto("/?still=1");
  await ready(page);
  await page.getByRole("button", { name: "Ride", exact: true }).click();
  await page.getByRole("button", { name: /Spring Meadow, ride 1/ }).click();
  await expect(page.locator("#ride")).toBeVisible();
  await expect(page.locator(".ride-title")).toContainText("Spring Meadow, ride 1");
});
