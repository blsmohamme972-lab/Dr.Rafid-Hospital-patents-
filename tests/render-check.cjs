// Browser check: every value in data/patients.js must appear on screen, in the right row.
// Needs Playwright with Chromium (not run in GitHub Actions). Usage: node tests/render-check.cjs
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };

function serve() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
    const file = path.join(root, rel);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": (TYPES[path.extname(file)] || "application/octet-stream") + "; charset=utf-8" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "data/patients.js"), "utf8"), sandbox);
const DATA = sandbox.window.PREOP;
const plain = (s) => String(s).replace(/\*\*/g, "");
const SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };
const unsup = (s) => String(s).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => SUP[c]);
const squash = (s) => String(s).replace(/\s+/g, " ").trim();

let failures = 0;
const fail = (m) => { failures++; console.error("  ✗ " + m); };

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  for (const width of [320, 390, 800]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    let dataUrl = "";
    page.on("request", (r) => { if (r.url().includes("/data/patients.js")) dataUrl = r.url(); });
    await page.goto(base, { waitUntil: "networkidle" });
    if (!/\/data\/patients\.js\?v=\d+$/.test(dataUrl)) fail(`${width}px: patient data was not requested with a fresh address (${dataUrl})`);

    const cards = await page.$$eval(".pcard", (els) => els.map((e) => e.getAttribute("href")));
    if (cards.length !== DATA.patients.length) fail(`${width}px: ${cards.length} cards for ${DATA.patients.length} patients`);

    for (const p of DATA.patients) {
      await page.goto(base + "#/patient/" + p.patientNo, { waitUntil: "networkidle" });
      const text = squash(await page.innerText("main"));
      const has = (s, what) => { if (!text.includes(squash(unsup(plain(s))))) fail(`${width}px ${p.patientNo}: missing ${what}: "${s}"`); };

      if (await page.$(".integrity")) fail(`${width}px ${p.patientNo}: integrity warning shown`);
      if (p.photo) {
        const loaded = await page.$eval(".hero", (h) => { const img = h.querySelector("img.photo"); return !!img && img.complete && img.naturalWidth > 0; });
        if (!loaded) fail(`${width}px ${p.patientNo}: photo ${p.photo} did not load`);
      }
      if ((await page.innerText(".hero-name")).trim() !== p.nameAr) fail(`${p.patientNo}: name mismatch`);
      has(p.patientNo, "patient no."); has(p.barcode, "barcode"); has(p.sex, "sex"); has(p.age + " years", "age");
      has(p.summary, "summary");

      const tables = await page.$$("table.lab");
      let t = 0;
      for (const s of p.sections) {
        has(s.title, "section title");
        if (s.type === "labs") {
          const rows = await tables[t++].$$eval("tbody tr", (trs) => trs.map((tr) => {
            const visible = (el) => el && el.getClientRects().length > 0;
            const cell = (sel) => tr.querySelector(sel);
            const ref = [...tr.querySelectorAll(".ref-m, td.c-ref")].find(visible);
            return {
              test: cell(".c-test").firstChild.textContent.trim(),
              result: cell(".val").textContent.trim(),
              unit: cell(".unit").textContent.trim(),
              ref: ref ? ref.textContent.replace(/^Ref\.\s*/, "").trim() : "",
              flag: cell(".pill").textContent.trim(),
              statusVisible: visible(cell(".pill")) && cell(".pill").getBoundingClientRect().right <= window.innerWidth,
            };
          }));
          if (rows.length !== s.rows.length) fail(`${p.patientNo} ${s.title}: ${rows.length} rows shown, ${s.rows.length} in data`);
          s.rows.forEach((r, i) => {
            const shown = rows[i] || {};
            const want = { test: r.test, result: r.result, unit: unsup(r.unit), ref: `${r.ref[0]} – ${r.ref[1]}`, flag: r.flag };
            for (const k of Object.keys(want)) {
              if (shown[k] !== want[k]) fail(`${width}px ${p.patientNo} ${s.title} row ${i + 1} ${k}: shown "${shown[k]}", data "${want[k]}"`);
            }
            if (!shown.statusVisible) fail(`${width}px ${p.patientNo} ${s.title} ${r.test}: status not fully visible`);
          });
        } else if (s.type === "echo") {
          // Tile labels are styled in capitals, so compare them case-insensitively.
          s.metrics.forEach((m) => {
            if (!text.toLowerCase().includes(squash(`${m.label} ${m.value}${m.unit}`).toLowerCase())) fail(`${width}px ${p.patientNo}: missing echo metric ${m.label}`);
          });
          s.findings.forEach((f) => has(f, "echo finding"));
          if (s.conclusion) has(s.conclusion, "conclusion");
        } else {
          s.items.forEach((f) => has(f, "finding"));
        }
      }
      const c = p.clinical;
      has(c.criticalText, "critical text");
      c.items.forEach((it) => { has(it.finding, "clinical finding"); if (it.detail) has(it.detail, "clinical detail"); has(it.note, "clinical note"); });
      if (c.footnote) has(c.footnote, "footnote");

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      if (overflow) fail(`${width}px ${p.patientNo}: page scrolls sideways`);
    }

    await page.goto(base + "#/patient/000000", { waitUntil: "networkidle" });
    if (!(await page.innerText("main")).includes("Patient not found")) fail("unknown patient number did not show 'Patient not found'");
    if (errors.length) fail(`${width}px: browser errors: ${errors.join(" | ")}`);
    await page.close();
  }

  // A broken record must show the red warning; a missing photo must fall back to the avatar.
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  await page.route("**/data/patients.js*", async (route) => {
    const body = fs.readFileSync(path.join(root, "data/patients.js"), "utf8")
      .replace('result: "16.2", unit: "g/dL",    ref: ["12.0", "16.0"], flag: "High"', 'result: "16.2", unit: "g/dL",    ref: ["12.0", "16.0"], flag: "Normal"')
      .replace(/photo: "[^"]*"/, 'photo: "photos/missing.jpg"');
    await route.fulfill({ contentType: "text/javascript; charset=utf-8", body });
  });
  await page.goto(base, { waitUntil: "networkidle" });
  if (!(await page.$(".pcard-bad"))) fail("broken record not flagged on the patient list");
  if (await page.$("img.photo")) fail("missing photo was not replaced by the avatar");
  await page.click(".pcard");
  await page.waitForSelector(".hero");
  const warn = await page.$(".integrity");
  if (!warn || !(await warn.innerText()).includes("Hb: flag says Normal")) fail("broken record did not show the integrity warning");

  await browser.close();
  server.close();
  if (failures) { console.error(`\n✗ ${failures} rendering problem(s).`); process.exit(1); }
  console.log("✓ Every value renders exactly as in the data (320 / 390 / 800 px); safeguards work.");
})().catch((e) => { console.error(e); process.exit(1); });
