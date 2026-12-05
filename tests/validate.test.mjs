// Run with: node --test tests/validate.test.mjs
import test from "node:test";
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

test("a report needs a summary or a conclusion", () => {
  const d = fresh();
  delete firstPatient(d).summary;
  assert.match(checkAll(d, TODAY).join("\n"), /needs a summary or a conclusion/);
});
