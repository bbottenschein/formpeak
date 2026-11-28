/**
 * Dry Run: klickt die wichtigen Wege der App durch, macht Screenshots und sammelt Fehler.
 *   npx supabase start && node scripts/seed-demo.mjs && npm run build && npx next start &
 *   node scripts/dry-run.mjs [Ausgabeordner]
 * Nutzt den Demo-Spieler (demo@test.local). Ergebnis: Screenshots + dry-run.json (Fehler, Texte).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = path.resolve(process.argv[2] ?? "dry-run-output");
mkdirSync(OUT, { recursive: true });

const report = { steps: [], errors: [], http: [] };
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
page.on("pageerror", (e) => report.errors.push({ url: page.url(), error: e.message }));
page.on("console", (m) => m.type() === "error" && report.errors.push({ url: page.url(), console: m.text().slice(0, 300) }));
page.on("response", (r) => r.status() >= 500 && report.http.push({ url: r.url(), status: r.status() }));

const text = async () => (await page.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").trim();
let n = 0;
async function snap(name, note = "") {
  n++;
  const file = `${String(n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: path.join(OUT, file), fullPage: true });
  report.steps.push({ file, url: page.url().replace(BASE, ""), note, text: (await text()).slice(0, 1500) });
  console.log(`✓ ${file}`);
}
async function step(name, fn) {
  try {
    await fn();
  } catch (e) {
    report.errors.push({ step: name, error: e.message.split("\n")[0] });
    console.log(`✗ ${name}: ${e.message.split("\n")[0]}`);
  }
}
const waitPlan = () => page.waitForFunction(() => !document.body.innerText.includes("wird erstellt"), null, { timeout: 90000 });

await step("login", async () => {
  await page.goto(`${BASE}/login`);
  await snap("login");
  await page.fill("input[name=email]", "demo@test.local");
  await page.fill("input[name=password]", "demo-pass-1");
  await page.click("button[type=submit]");
  await page.waitForURL(`${BASE}/`);
});
await step("home", async () => snap("home", "Start nach Login, ohne Check-in heute"));
await step("score", async () => {
  await page.goto(`${BASE}/score`);
  await snap("score");
});
await step("heute", async () => {
  await page.goto(`${BASE}/today`);
  await waitPlan();
  await page.waitForTimeout(500);
  await snap("heute");
});
await step("checkin", async () => {
  await page.goto(`${BASE}/checkin`);
  await snap("checkin-1");
  // 5 Tipps: Schlafqualität (Dauer vorbelegt), Energie, Muskelkater, Stress, „Nein, alles gut“.
  for (const v of ["4", "4", "3", "2"]) {
    await page.getByRole("radio", { name: v, exact: true }).click();
    await page.waitForTimeout(350);
  }
  if (await page.locator('button:has-text("Heute nicht messen")').count()) {
    await snap("checkin-puls");
    await page.click('button:has-text("Heute nicht messen")');
  }
  await snap("checkin-schmerz");
  await page.click('button:has-text("Nein, alles gut")');
  await page.waitForURL(`${BASE}/`);
  await snap("home-nach-checkin");
});
await step("heute-nach-checkin", async () => {
  await page.goto(`${BASE}/today`);
  await waitPlan();
  await snap("heute-nach-checkin");
});
await step("kalender", async () => {
  await page.goto(`${BASE}/week`);
  await waitPlan();
  await page.waitForTimeout(500);
  await snap("kalender");
  const tabs = page.locator("[role=tab]");
  if (await tabs.count()) {
    await tabs.nth(0).click();
    await snap("kalender-montag");
  }
  await page.click('a[aria-label="Nächste Woche"]');
  await waitPlan();
  await page.waitForTimeout(500);
  await snap("kalender-naechste-woche");
});
await step("training", async () => {
  const link = page.locator('a[href^="/sessions/"]:not([href*="new"])').first();
  await link.click();
  await page.waitForURL(/\/sessions\//);
  await snap("einheit");
  const start = page.locator('a:has-text("Training starten")');
  if (await start.count()) {
    await start.click();
    await page.waitForURL(/\/train/);
    await snap("training-uebersicht");
    await page.click('button:has-text("Los geht")');
    await snap("training-uebung-1");
    const check = page.locator('button[aria-label^="Satz 1"]');
    if (await check.count()) {
      await check.click();
      await page.waitForTimeout(500);
      await snap("training-pause");
    }
  }
});
await step("ziel", async () => {
  await page.goto(`${BASE}/goals`);
  await snap("ziel");
});
await step("erfassen", async () => {
  await page.goto(`${BASE}/log`);
  await snap("erfassen");
});
await step("rueckblick", async () => {
  await page.goto(`${BASE}/review?kind=week`);
  await page.waitForFunction(() => !document.body.innerText.includes("wird geschrieben"), null, { timeout: 60000 });
  await snap("rueckblick");
});
await step("verlauf", async () => {
  await page.goto(`${BASE}/history`);
  await snap("verlauf");
});
await step("profil", async () => {
  await page.goto(`${BASE}/settings`);
  await snap("profil");
  await page.goto(`${BASE}/sources`);
  await snap("quellen");
});
await step("bilanz", async () => {
  await page.goto(`${BASE}/review?kind=month&from=2026-11-01`);
  await page.waitForFunction(() => !document.body.innerText.includes("wird geschrieben"), null, { timeout: 60000 });
  await snap("bilanz");
});
await step("offseason", async () => {
  await page.goto(`${BASE}/offseason`);
  await snap("offseason-1");
});

writeFileSync(path.join(OUT, "dry-run.json"), JSON.stringify(report, null, 2));
console.log(`Fehler: ${report.errors.length} · HTTP 5xx: ${report.http.length} · Screenshots: ${n}`);
await browser.close();
