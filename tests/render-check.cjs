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
vm.runInNewContext(fs.readFileSync(path.join(root, "data/locked.js"), "utf8"), sandbox);
const LOCKED = sandbox.window.PREOP_LOCKED;
const plain = (s) => String(s).replace(/\*\*/g, "");
const SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };
const unsup = (s) => String(s).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => SUP[c]);
const squash = (s) => String(s).replace(/\s+/g, " ").trim();
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmt = (iso) => { const [y, m, d] = iso.split("-"); return `${d} ${MONTHS[+m - 1]} ${y}`; };
// The date badge(s) a section must show, e.g. "03 Dec 2026" or "Sample 03 Dec 2026 Reported 05 Dec 2026".
const wantDates = (s) => Array.isArray(s.dates) ? s.dates.map((d) => `${d.label} ${fmt(d.date)}`).join(" ")
  : s.date === null ? "Date not stated" : fmt(s.date);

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
    if (cards.length !== DATA.patients.length + LOCKED.length) fail(`${width}px: incorrect number of patients`);
    for (const box of LOCKED) {
      const address = "#/private/" + box.id;
      if (!cards.includes(address)) fail(`${width}px: missing private card`);
      await page.goto(base + address);
      await page.fill("#access-key", "invalid");
      await page.click("#unlock button");
      await page.waitForSelector("#unlock-error:not(:empty)");
      if (await page.$(".hero") || await page.inputValue("#access-key")) fail("Invalid key did not fail closed");
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fail("Private form overflow");
    }

    for (const p of DATA.patients) {
      await page.goto(base + "#/patient/" + p.patientNo, { waitUntil: "networkidle" });
      const text = squash(await page.innerText("main"));
      const has = (s, what) => { if (!text.includes(squash(unsup(plain(s))))) fail(`${width}px ${p.patientNo}: missing ${what}: "${s}"`); };

      // Opening a patient only changes the #fragment, so "networkidle" does not wait for images:
      // wait until every image has finished (loaded or failed) before judging them.
      await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15000 })
        .catch(() => fail(`${width}px ${p.patientNo}: images still loading after 15 s`));
      if (await page.$(".integrity")) fail(`${width}px ${p.patientNo}: integrity warning shown`);
      const stray = (await page.innerText("body")).match(/\b(undefined|null|NaN)\b|\[object /);
      if (stray) fail(`${width}px ${p.patientNo}: stray "${stray[0]}" text on screen`);
      if (p.photo) {
        const loaded = await page.$eval(".hero", (h) => { const img = h.querySelector("img.photo"); return !!img && img.complete && img.naturalWidth > 0; });
        if (!loaded) fail(`${width}px ${p.patientNo}: photo ${p.photo} did not load`);
      }
      if ((await page.innerText(".hero-name")).trim() !== p.nameAr) fail(`${p.patientNo}: name mismatch`);
      // Phone numbers: same digits as the data, the right label, and a call link to exactly that number.
      const shownContacts = await page.$$eval(".hero .contacts > div", (els) => els.map((e) => ({
        label: e.querySelector("dt").innerText.trim(), text: e.querySelector(".tel").innerText.trim(), href: e.querySelector(".tel").getAttribute("href")
      })));
      const wantContacts = p.contacts || [];
      if (shownContacts.length !== wantContacts.length) fail(`${width}px ${p.patientNo}: ${shownContacts.length} phone numbers shown, data has ${wantContacts.length}`);
      wantContacts.forEach((c, i) => {
        const s = shownContacts[i] || {};
        if ((s.label || "").toLowerCase() !== c.label.toLowerCase()) fail(`${width}px ${p.patientNo} contact ${i + 1}: label "${s.label}", data "${c.label}"`);
        if ((s.text || "").replace(/\s/g, "") !== c.phone) fail(`${width}px ${p.patientNo} contact ${i + 1}: shown "${s.text}", data "${c.phone}"`);
        if (s.href !== "tel:" + c.phone) fail(`${width}px ${p.patientNo} contact ${i + 1}: call link "${s.href}", data "${c.phone}"`);
      });
      has(p.patientNo, "patient no."); has(p.barcode, "barcode"); has(p.sex, "sex"); has(p.age + " years", "age");
      if (p.summary) has(p.summary, "summary");
      if (!!p.summary !== !!(await page.$("#sec-summary"))) fail(`${p.patientNo}: summary card shown/hidden wrongly`);
      if (p.conclusion) {
        const box = await page.$("#sec-conclusion .concl-box");
        const shown = box ? squash(await box.innerText()) : "(no conclusion card)";
        if (shown !== squash(plain(p.conclusion))) fail(`${p.patientNo}: conclusion shown "${shown}", data "${p.conclusion}"`);
      } else if (await page.$("#sec-conclusion")) fail(`${p.patientNo}: conclusion card shown without a conclusion`);
      const chips = await page.$$eval(".chip", (els) => els.map((e) => e.textContent.trim()));
      const wantChips = [...(p.summary ? ["Summary"] : []), ...p.sections.map((s) => s.title), ...(p.conclusion ? ["Conclusion"] : []), ...(p.clinical ? ["Clinical significance"] : []), "CXR & ECG"];
      if (chips.join("|") !== wantChips.join("|")) fail(`${p.patientNo}: chips "${chips.join("|")}", expected "${wantChips.join("|")}"`);

      const tables = await page.$$("table.lab:not(.lab-qual)");
      const qtables = await page.$$("table.lab-qual");
      let t = 0, q = 0;
      for (const [si, s] of p.sections.entries()) {
        has(s.title, "section title");
        const badge = squash(await page.$eval(`#sec-${si} .card-head`, (h) => [...h.querySelectorAll(":scope > .date, :scope > .dates .date")].map((d) => d.textContent).join(" ")));
        if (badge !== wantDates(s)) fail(`${width}px ${p.patientNo} ${s.title}: date shown "${badge}", data "${wantDates(s)}"`);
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
            const want = {
              test: r.test, result: r.result, flag: r.flag === null ? "Not stated" : r.flag,
              unit: r.unit === null ? "" : unsup(r.unit),
              ref: r.ref === null ? "Not stated" : r.ref[0] === null ? `< ${r.ref[1]}` : `${r.ref[0]} – ${r.ref[1]}`,
            };
            for (const k of Object.keys(want)) {
              if (shown[k] !== want[k]) fail(`${width}px ${p.patientNo} ${s.title} row ${i + 1} ${k}: shown "${shown[k]}", data "${want[k]}"`);
            }
            if (!shown.statusVisible) fail(`${width}px ${p.patientNo} ${s.title} ${r.test}: status not fully visible`);
          });
          const noted = !!(await page.$(`#sec-${si} .tbl-note`));
          if (noted !== s.rows.some((r) => r.ref === null || r.unit === null || r.flag === null)) fail(`${p.patientNo} ${s.title}: "Not stated" note shown/hidden wrongly`);
          // The line under the title must never say "all normal" when some results could not be classified.
          const abn = s.rows.filter((r) => r.flag === "High" || r.flag === "Low").length;
          const un = s.rows.filter((r) => r.flag === null).length;
          const wantSub = abn ? `${abn} of ${s.rows.length} abnormal` : !un ? `All ${s.rows.length} within normal limits` : `No abnormal flags · ${un} not classified (no range)`;
          const sub = squash(await page.innerText(`#sec-${si} .card-sub`));
          if (sub !== wantSub) fail(`${p.patientNo} ${s.title}: subtitle "${sub}", expected "${wantSub}"`);
        } else if (s.type === "qual") {
          const rows = await qtables[q++].$$eval("tbody tr", (trs) => trs.map((tr) => {
            const pill = tr.querySelector(".pill");
            return {
              test: tr.querySelector(".c-test").textContent.trim(),
              result: pill.textContent.trim(),
              visible: pill.getClientRects().length > 0 && pill.getBoundingClientRect().right <= window.innerWidth,
            };
          }));
          if (rows.length !== s.rows.length) fail(`${p.patientNo} ${s.title}: ${rows.length} rows shown, ${s.rows.length} in data`);
          s.rows.forEach((r, i) => {
            const shown = rows[i] || {};
            if (shown.test !== r.test || shown.result !== r.result) fail(`${width}px ${p.patientNo} ${s.title} row ${i + 1}: shown "${shown.test}: ${shown.result}", data "${r.test}: ${r.result}"`);
            if (!shown.visible) fail(`${width}px ${p.patientNo} ${s.title} ${r.test}: result not fully visible`);
          });
        } else if (s.type === "echo" || s.type === "report") {
          const metrics = s.metrics || [];
          if (!metrics.length && (await page.$(`#sec-${si} .metrics`))) fail(`${p.patientNo}: empty measurements strip shown`);
          // Tile labels are styled in capitals, so compare them case-insensitively.
          metrics.forEach((m) => {
            if (!text.toLowerCase().includes(squash(`${m.label} ${m.value}${m.unit}`).toLowerCase())) fail(`${width}px ${p.patientNo}: missing echo metric ${m.label}`);
          });
          s.findings.forEach((f) => has(f, "echo finding"));
          if (s.conclusion) {
            const box = squash(await page.innerText(`#sec-${si} .conclusion`));
            const want = squash(`${s.conclusionLabel || "Conclusion"} ${plain(s.conclusion)}`);
            if (box.toLowerCase() !== want.toLowerCase()) fail(`${p.patientNo} ${s.title}: closing line "${box}", data "${want}"`);
          }
          const older = await page.$(`#sec-${si} .older`);
          if (s.olderThan) {
            const newer = p.sections.find((x) => x.title === s.olderThan);
            const want = `Older than the ${newer.title} of ${fmt(newer.date)}. Where they differ, rely on the newer report.`;
            const shown = older ? squash(await older.innerText()) : "(no note)";
            if (shown !== want) fail(`${p.patientNo} ${s.title}: older-report note "${shown}"`);
          } else if (older) fail(`${p.patientNo} ${s.title}: older-report note shown without olderThan`);
        } else {
          s.items.forEach((f) => has(f, "finding"));
        }
      }
      const c = p.clinical;
      if (c) {
        has(c.criticalText, "critical text");
        c.items.forEach((it) => { has(it.finding, "clinical finding"); if (it.detail) has(it.detail, "clinical detail"); has(it.note, "clinical note"); });
        if (c.footnote) has(c.footnote, "footnote");
        if (!!c.compiled !== !!(await page.$("#sec-clinical .ci-compiled"))) fail(`${p.patientNo}: "compiled" note shown/hidden wrongly`);
      } else if (await page.$("#sec-clinical")) fail(`${p.patientNo}: clinical card shown without data`);

      const unchecked = p.sections.filter((s) => s.type === "labs").flatMap((s) => s.rows).filter((r) => r.ref === null).length;
      const foot = squash(await page.innerText(".foot-ok"));
      const wantFoot = unchecked
        ? `Checks passed: every lab flag with a stated reference range matches it (${unchecked} result${unchecked === 1 ? " has" : "s have"} no range in the report); age matches DOB.`
        : "Checks passed: every lab flag matches its reference range; age matches DOB.";
      if (foot !== wantFoot) fail(`${p.patientNo}: footer says "${foot}"`);

      // CXR & ECG: always the last card, one slot each; an image must load; no comment is said plainly.
      const lastId = await page.$eval("main", (m) => [...m.querySelectorAll("section.card")].pop().id);
      if (lastId !== "sec-imaging") fail(`${p.patientNo}: CXR & ECG is not the last section (${lastId})`);
      for (const kind of ["CXR", "ECG"]) {
        const x = (p.imaging || []).find((i) => i.kind === kind);
        const tile = await page.$(`#sec-imaging [data-kind="${kind}"]`);
        if (!tile) { fail(`${p.patientNo}: no ${kind} slot`); continue; }
        const t = squash(await tile.innerText());
        if (!x) {
          if (!t.includes("Not available yet")) fail(`${p.patientNo}: empty ${kind} slot does not say "Not available yet"`);
          continue;
        }
        const wantDate = x.date === null ? "Date not stated" : fmt(x.date);
        const shownDate = await tile.$eval(".img-head .date", (d) => d.innerText).catch(() => "");
        if (squash(shownDate) !== wantDate) fail(`${p.patientNo}: ${kind} date shows "${squash(shownDate)}", expected "${wantDate}"`);
        const img = await tile.$eval("img.img-film", (i) => ({ ok: i.complete && i.naturalWidth > 0, src: i.getAttribute("src"), href: i.parentNode.getAttribute("href"), alt: i.alt })).catch(() => ({ ok: false }));
        if (!img.ok || img.src !== x.image || img.href !== x.image) fail(`${width}px ${p.patientNo}: ${kind} image ${x.image} did not load`);
        const name = kind === "ECG" ? "Electrocardiogram" : "Chest X-ray";
        if (img.ok && img.alt !== `${name}, ${x.date === null ? "date not stated" : fmt(x.date)}`) fail(`${p.patientNo}: ${kind} image description is "${img.alt}"`);
        if (x.comment === null) {
          if (!t.includes("No comment added. Read the original.")) fail(`${p.patientNo}: ${kind} missing comment not said plainly`);
        } else {
          // Always under the violet "<kind> by AI eyes" label with the not-confirmed warning; a list stays a list.
          const ai = await tile.$eval(".ai-read", (f) => ({
            tag: f.querySelector(".ai-tag")?.innerText ?? "", bg: f.querySelector(".ai-tag") ? getComputedStyle(f.querySelector(".ai-tag")).backgroundColor : "",
            warn: f.querySelector(".ai-warn")?.innerText ?? "", li: [...f.querySelectorAll(".ai-points li")].map((l) => l.innerText),
            text: f.querySelector(".ai-text")?.innerText ?? null
          })).catch(() => null);
          const list = Array.isArray(x.comment), expert = kind === "ECG" ? "ECG expert" : "radiologist";
          const wantLi = list ? x.comment.map((c) => squash(plain(c))) : [];
          if (!ai || squash(ai.tag) !== `${kind} by AI eyes` || ai.bg !== "rgb(109, 74, 216)" || squash(ai.warn) !== `Not confirmed by a human ${expert}`) fail(`${p.patientNo}: ${kind} comment is not labelled as an unconfirmed AI reading`);
          else if (JSON.stringify(ai.li.map(squash)) !== JSON.stringify(wantLi) || (list ? ai.text !== null : squash(ai.text ?? "") !== squash(plain(x.comment)))) fail(`${p.patientNo}: ${kind} comment shown wrongly`);
        }
        const note = await tile.$eval(".img-note", (n) => n.innerText).catch(() => null);
        if ((x.note === undefined) !== (note === null) || (note !== null && squash(note) !== squash(plain(x.note)))) fail(`${p.patientNo}: ${kind} note shown wrongly`);
        // Shown in its own shape at full tile width (no black bands), unless capped by the height limit.
        const fit = await tile.$eval("img.img-film", (i) => {
          const r = i.getBoundingClientRect(), k = i.naturalWidth / i.naturalHeight;
          const shownW = Math.min(r.width, r.height * k), shownH = Math.min(r.height, r.width / k);
          return { fills: shownW >= r.width * 0.98 && shownH >= r.height * 0.98, capped: r.height >= innerHeight * 0.74, wide: r.width / i.closest(".img-tile").clientWidth };
        }).catch(() => null);
        if (!fit || (!fit.fills && !fit.capped) || fit.wide < 0.85) fail(`${width}px ${p.patientNo}: ${kind} image is not shown in its own shape at full width`);
      }
      // Once a patient has any image, tiles stack at full width; with none, the two empty slots sit side by side.
      const tileW = await page.$eval("#sec-imaging .img-grid", (g) => [...g.children].map((c) => c.getBoundingClientRect().width / g.clientWidth));
      const stacked = tileW.every((w) => w > 0.99), side = tileW.every((w) => w < 0.6);
      if ((p.imaging || []).length ? !stacked : !side) fail(`${width}px ${p.patientNo}: CXR & ECG tiles laid out wrongly (${tileW.map((w) => w.toFixed(2))})`);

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
  // Only the first patient's photo is broken (333859): it must fall back to the avatar, while other photos still show.
  if (await page.$('.pcard[href="#/patient/333859"] img.photo')) fail("missing photo was not replaced by the avatar");
  if (!(await page.$('.pcard[href="#/patient/334028"] img.photo'))) fail("a working photo was hidden when another photo was missing");
  await page.click('.pcard[href="#/patient/333859"]');
  await page.waitForSelector(".hero");
  const warn = await page.$(".integrity");
  if (!warn || !(await warn.innerText()).includes("Hb: flag says Normal")) fail("broken record did not show the integrity warning");

  await browser.close();
  server.close();
  if (failures) { console.error(`\n✗ ${failures} rendering problem(s).`); process.exit(1); }
  console.log("✓ Every value renders exactly as in the data (320 / 390 / 800 px); safeguards work.");
})().catch((e) => { console.error(e); process.exit(1); });
