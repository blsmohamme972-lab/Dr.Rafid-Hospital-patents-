// Run with: node --test tests/validate.test.mjs
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { loadData, checkAll } from "../scripts/validate.mjs";

const require = createRequire(import.meta.url);
const V = require("../js/validate.js");
const TODAY = { today: "2026-12-05" };

const fresh = () => structuredClone(loadData());
const firstPatient = (d) => d.patients[0];
const labRow = (p, section, test) =>
  p.sections.find((s) => s.title === section).rows.find((r) => r.test === test);

test("published data passes every check", () => {
  assert.deepEqual(checkAll(fresh(), TODAY), []);
});

test("a wrong High/Low/Normal flag is caught", () => {
  const d = fresh();
  labRow(firstPatient(d), "CBC + ESR", "Hb").flag = "Normal";
  const errs = checkAll(d, TODAY);
  assert.equal(errs.length, 1);
  assert.match(errs[0], /Hb: flag says Normal but 16\.2 against 12\.0–16\.0 is High/);
});

test("a mistyped result that changes the flag is caught", () => {
  const d = fresh();
  labRow(firstPatient(d), "Biochemistry", "Glucose").result = "112"; // typo of 212
  assert.match(checkAll(d, TODAY).join("\n"), /Glucose: flag says High but 112/);
});

test("upper-only range [null, high] means strictly less than high", () => {
  assert.equal(V.computeFlag("19", null, "34"), "Normal");
  assert.equal(V.computeFlag("0.039", null, "0.040"), "Normal");
  assert.equal(V.computeFlag("0.040", null, "0.040"), "High");
  assert.equal(V.computeFlag("35", null, "34"), "High");
  const d = fresh();
  const row = firstPatient(d).sections.find((s) => s.type === "labs").rows[0];
  row.ref = [null, "99"]; row.result = "5"; row.flag = "Normal";
  assert.deepEqual(checkAll(d, TODAY), []);
  row.flag = "Low";
  assert.match(checkAll(d, TODAY).join("\n"), /flag says Low but 5 against < 99 is Normal/);
  row.ref = [null, null];
  assert.match(checkAll(d, TODAY).join("\n"), /reference must be \["low", "high"\]/);
});

test("reference limits are inclusive", () => {
  assert.equal(V.computeFlag("20", "0", "20"), "Normal");
  assert.equal(V.computeFlag("20.1", "0", "20"), "High");
  assert.equal(V.computeFlag("0.25", "0", "0.25"), "Normal");
  assert.equal(V.computeFlag("17.9", "18", "45.3"), "Low");
});

test("results and limits must be text so trailing zeros are kept", () => {
  const d = fresh();
  labRow(firstPatient(d), "HbA1c", "HbA1c").result = 7.8;
  assert.match(checkAll(d, TODAY).join("\n"), /result must be a number written as text/);
});

test("age must match date of birth", () => {
  const d = fresh();
  firstPatient(d).age = 55;
  assert.match(checkAll(d, TODAY).join("\n"), /Age 55 does not match date of birth: expected 54/);
});

test("impossible and future dates are caught", () => {
  const d = fresh();
  firstPatient(d).sections[0].date = "2026-02-30";
  assert.match(checkAll(d, TODAY).join("\n"), /Echocardiography: date is not a valid date/);

  const f = fresh();
  firstPatient(f).sections[0].date = "2026-12-20";
  assert.match(checkAll(f, TODAY).join("\n"), /Echocardiography: date is in the future/);
  assert.doesNotMatch(V.validateAll(f, { ...TODAY, checkFuture: false }).errors.join("\n"), /future/);
});

test("the displayed name must be Arabic", () => {
  const d = fresh();
  firstPatient(d).nameAr = "Khaled Hashem Naama";
  assert.match(checkAll(d, TODAY).join("\n"), /Arabic name must contain Arabic letters only/);
});

test("two patients can never share a patient number", () => {
  const d = fresh();
  const copy = structuredClone(firstPatient(d));
  copy.barcode = "999999";
  d.patients.push(copy);
  assert.match(checkAll(d, TODAY).join("\n"), /Patient No\. 333859 is used by more than one patient/);
});

test("phone numbers: 11 digits starting 07, labelled, never listed twice", () => {
  const d = fresh();
  const z = d.patients.find((p) => p.patientNo === "333824");
  assert.deepEqual(V.validatePatient(z, TODAY), []);
  const errsWith = (contacts) => V.validatePatient({ ...z, contacts }, TODAY);
  assert.match(errsWith([{ label: "Patient", phone: "0770407790" }]).join(" "), /11 digits starting 07/);   // a digit dropped
  assert.match(errsWith([{ label: "Patient", phone: "077040779033" }]).join(" "), /11 digits starting 07/); // a digit added
  assert.match(errsWith([{ label: "Patient", phone: "0770 407 7903" }]).join(" "), /no spaces/);
  assert.match(errsWith([{ label: "Patient", phone: 7704077903 }]).join(" "), /11 digits starting 07/);
  assert.match(errsWith([{ label: "", phone: "07704077903" }]).join(" "), /label is missing/);
  assert.match(errsWith([{ label: "A", phone: "07704077903" }, { label: "B", phone: "07704077903" }]).join(" "), /listed twice/);
  assert.match(errsWith([]).join(" "), /contacts must be a list/);
  const none = { ...z }; delete none.contacts;
  assert.deepEqual(V.validatePatient(none, TODAY), []);
});

test("a photo path that does not exist is caught", () => {
  const d = fresh();
  firstPatient(d).photo = "photos/does-not-exist.jpg";
  assert.match(checkAll(d, TODAY).join("\n"), /photo file "photos\/does-not-exist\.jpg" does not exist/);
});

test('a "Critical" finding requires clinical.critical = true', () => {
  const d = fresh();
  firstPatient(d).clinical.items[0].priority = "Critical";
  assert.match(checkAll(d, TODAY).join("\n"), /critical is false but a finding is marked "Critical"/);
});

test('a missing unit or range is allowed only as null ("not stated in the report")', () => {
  const d = fresh();
  labRow(firstPatient(d), "Biochemistry", "Urea").unit = "";
  assert.match(checkAll(d, TODAY).join("\n"), /Urea: unit is missing/);

  const ok = fresh();
  const urea = labRow(firstPatient(ok), "Biochemistry", "Urea");
  urea.unit = null; urea.ref = null;
  assert.deepEqual(checkAll(ok, TODAY), []);
});

test("yes/no results must be spelled exactly", () => {
  const d = fresh();
  firstPatient(d).sections.push({ type: "qual", title: "Virology", date: "2026-12-03", rows: [{ test: "HIV Ab", result: "negative" }] });
  assert.match(checkAll(d, TODAY).join("\n"), /Virology \/ HIV Ab: result must be one of Negative, Positive/);
});

test("labelled dates (Sample / Reported) are each checked", () => {
  const d = fresh();
  firstPatient(d).sections.push({ type: "qual", title: "Virology", dates: [{ label: "Sample", date: "2026-12-03" }, { label: "Reported", date: "2026-13-05" }], rows: [{ test: "HIV Ab", result: "Negative" }] });
  assert.match(checkAll(d, TODAY).join("\n"), /Virology: Reported date is not a valid date/);
});

test("summary and conclusion are optional, but never empty", () => {
  const d = fresh();
  delete firstPatient(d).summary;
  assert.deepEqual(checkAll(d, TODAY), []);
  firstPatient(d).conclusion = " ";
  assert.match(checkAll(d, TODAY).join("\n"), /Conclusion is empty/);
});

test("a result without a range may have no status, but a result with a range must have one", () => {
  const d = fresh();
  const urea = labRow(firstPatient(d), "Biochemistry", "Urea");
  urea.ref = null; urea.flag = null;
  assert.deepEqual(checkAll(d, TODAY), []);

  const e = fresh();
  labRow(firstPatient(e), "Biochemistry", "Urea").flag = null;
  assert.match(checkAll(e, TODAY).join("\n"), /Urea: flag must be High, Low or Normal/);
});

test("the same test entered twice is refused: only the most recent result is kept", () => {
  const d = fresh();
  firstPatient(d).sections.push({ type: "labs", title: "Repeat CBC", date: "2026-12-04", rows: [{ test: "hb", result: "15.0", unit: "g/dL", ref: ["12.0", "16.0"], flag: "Normal" }] });
  assert.match(checkAll(d, TODAY).join("\n"), /hb appears in more than one section: keep only the most recent result/);
});

test('"olderThan" must name a newer section', () => {
  const d = fresh();
  const p = firstPatient(d);
  p.sections.find((s) => s.title === "Carotid Doppler").olderThan = "Echocardiography"; // 29 Sep is older than 03 Dec
  assert.deepEqual(checkAll(d, TODAY), []);
  p.sections.find((s) => s.title === "Echocardiography").olderThan = "Carotid Doppler";
  assert.match(checkAll(d, TODAY).join("\n"), /Echocardiography is not older than Carotid Doppler/);
  p.sections.find((s) => s.title === "Echocardiography").olderThan = "Cath";
  assert.match(checkAll(d, TODAY).join("\n"), /olderThan must name exactly one other section/);
});

test("CXR / ECG: one of each, real date, existing image, comment text or null", () => {
  const ok = fresh();
  firstPatient(ok).imaging = [
    { kind: "CXR", date: "2026-12-03", image: "imaging/333859-cxr-2026-12-03.jpg", comment: null },
    { kind: "ECG", date: "2026-12-05", image: "imaging/333859-ecg-2026-12-05.jpg", comment: "Text", note: "Date as handwritten." }
  ];
  assert.deepEqual(checkAll(ok, TODAY), []);
  firstPatient(ok).imaging[1].comment = ["Point one", "Point two"];
  assert.deepEqual(checkAll(ok, TODAY), []);
  firstPatient(ok).imaging[0].date = null;
  firstPatient(ok).imaging[0].note = "Printed date is wrong; correct date not received.";
  assert.deepEqual(checkAll(ok, TODAY), []);
  delete firstPatient(ok).imaging[0].note;
  assert.match(checkAll(ok, TODAY).join("\n"), /CXR: a missing date \(null\) needs a note saying why/);
  firstPatient(ok).imaging[0].note = "Why";
  const age = firstPatient(ok).age;
  firstPatient(ok).imaging[1].comment = ["Age not entered — **actual age: " + age + " years**"];
  assert.deepEqual(checkAll(ok, TODAY), []);
  firstPatient(ok).imaging[1].comment = ["Age not entered — **actual age: " + (age + 1) + " years**"];
  assert.match(checkAll(ok, TODAY).join("\n"), new RegExp("ECG: says actual age " + (age + 1) + " years, but the patient's age is " + age));
  for (const bad of [[], ["Point", " "], [1]]) {
    firstPatient(ok).imaging[1].comment = bad;
    assert.match(checkAll(ok, TODAY).join("\n"), /ECG: comment must be text, a list of points, or null/);
  }

  const d = fresh();
  firstPatient(d).imaging = [
    { kind: "CXR", date: "2026-12-03", image: "imaging/333859-cxr-2026-12-03.jpg", comment: null },
    { kind: "CXR", date: "2026-12-01", image: "imaging/333859-cxr-2026-12-03.jpg", comment: null },
    { kind: "MRI", date: "2026-12-40", image: "photos/x.jpg", comment: "", note: " " },
    { kind: "ECG", date: "2026-12-03", image: "imaging/missing.jpg", comment: null }
  ];
  const all = checkAll(d, TODAY).join("\n");
  assert.match(all, /CXR appears more than once: keep only the most recent/);
  assert.match(all, /MRI: kind must be CXR or ECG/);
  assert.match(all, /MRI: date is not a valid date/);
  assert.match(all, /MRI: image must be a file inside imaging\//);
  assert.match(all, /MRI: comment must be text, a list of points, or null/);
  assert.match(all, /MRI: note must be text when given/);
  assert.match(all, /ECG image "imaging\/missing\.jpg" does not exist/);
});

test("locked records contain only unique random labels, IVs and ciphertext", () => {
  const raw = readFileSync(new URL("../data/locked.js", import.meta.url), "utf8");
  const match = /^window\.PREOP_LOCKED = (\[[\s\S]*\]);\s*$/.exec(raw.replace(/^\/\/[^\n]*\n/, ""));
  assert.ok(match);
  const ids = new Set();
  const ivs = new Set();
  function checkEnvelope(value) {
    for (const field of ["iv", "ciphertext"]) {
      const bytes = Buffer.from(value[field], "base64");
      assert.equal(bytes.toString("base64"), value[field]);
      if (field === "iv") {
        assert.equal(bytes.length, 12);
        assert.ok(!ivs.has(value.iv), "Repeated IV");
        ivs.add(value.iv);
      } else assert.ok(bytes.length > 16);
    }
  }
  for (const box of JSON.parse(match[1])) {
    const keys = ["ciphertext", "id", "iv"];
    if (Object.hasOwn(box, "bundle")) {
      keys.unshift("bundle");
      assert.deepEqual(Object.keys(box.bundle).sort(), ["ciphertext", "iv"]);
      checkEnvelope(box.bundle);
    }
    assert.deepEqual(Object.keys(box).sort(), keys);
    assert.match(box.id, /^[A-F0-9]{8}$/);
    assert.ok(!ids.has(box.id));
    ids.add(box.id);
    checkEnvelope(box);
  }
});

test("hosted assets use opaque SHA-256 file names and contain no raw images", () => {
  const dir = new URL("../data/media/", import.meta.url);
  const files = readdirSync(dir);
  assert.ok(files.length > 0);
  const ivs = new Set();
  for (const file of files) {
    assert.match(file, /^[0-9a-f]{64}\.bin$/);
    const bytes = readFileSync(new URL(file, dir));
    assert.ok(bytes.length > 28 && bytes.length <= 8000000);
    assert.equal(createHash("sha256").update(bytes).digest("hex") + ".bin", file);
    assert.doesNotMatch(bytes.subarray(0, 16).toString("hex"), /^(52494646|89504e47|ffd8ff|47494638|3c737667|25504446)/);
    assert.notEqual(bytes.subarray(128, 132).toString(), "DICM");
    const iv = bytes.subarray(0, 12).toString("hex");
    assert.ok(!ivs.has(iv), "Repeated media IV");
    ivs.add(iv);
  }
});

test("private film coordinates are bounded and excluded from public data", () => {
  const data = fresh(), patient = firstPatient(data);
  const view = {
    kind: "CT", ref: "d".repeat(32), label: "Test view", note: "Test annotation",
    rotation: 0, size: [240, 320], crop: [30, 40, 180, 120], arrow: [45, 70, 170, 80]
  };
  patient.studies = [view];
  assert.deepEqual(V.validatePatient(patient, TODAY), []);
  assert.match(checkAll(data, TODAY).join(" "), /encrypted record/);
  for (const edit of [
    {ref: "../other"}, {size: [120, 130]}, {crop: [0, -1, 20, 20]},
    {rotation: 180}, {crop: [50, 60, 0, 15]}, {arrow: [40, 65, 210, 55]},
    {arrow: [90, 90, 90, 90]}, {arrow: [55, 55, 75, "60"]}, {note: ""}
  ]) {
    patient.studies = [{ ...view, ...edit }];
    assert.ok(V.validatePatient(patient, TODAY).length > 0);
  }
  patient.studies = [view, view];
  assert.match(V.validatePatient(patient, TODAY).join(" "), /duplicate study/);
});
