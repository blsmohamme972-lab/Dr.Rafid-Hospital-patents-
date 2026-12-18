#!/usr/bin/env node
// Checks data/patients.js before it is published. Exits with code 1 on any problem.
// Usage: node scripts/validate.mjs
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const V = require(join(root, "js", "validate.js"));

export function loadData(file = join(root, "data", "patients.js")) {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(file, "utf8"), sandbox, { filename: file });
  return sandbox.window.PREOP;
}

export function checkAll(data, { today } = {}) {
  const { errors } = V.validateAll(data, { today });
  const problems = [...errors];
  for (const p of data?.patients ?? []) {
    if (p?.studies !== undefined || p?.overview !== undefined) problems.push("Private studies must stay inside an encrypted record.");
    if (p && typeof p.photo === "string" && p.photo !== "" && !existsSync(join(root, p.photo))) {
      problems.push(`Patient ${p.patientNo}: photo file "${p.photo}" does not exist.`);
    }
    for (const x of Array.isArray(p?.imaging) ? p.imaging : []) {
      if (x && typeof x.image === "string" && !existsSync(join(root, x.image))) {
        problems.push(`Patient ${p.patientNo}: ${x.kind} image "${x.image}" does not exist.`);
      }
    }
  }
  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let data;
  try {
    data = loadData();
  } catch (e) {
    console.error("✗ data/patients.js could not be read:\n  " + e.message);
    process.exit(1);
  }
  const problems = checkAll(data);
  if (problems.length) {
    console.error(`✗ ${problems.length} problem(s) found — nothing will be published:\n`);
    for (const m of problems) console.error("  • " + m);
    process.exit(1);
  }
  const n = data.patients.length;
  const rows = data.patients.reduce((t, p) => t + p.sections.filter(s => s.type === "labs").reduce((u, s) => u + s.rows.length, 0), 0);
  console.log(`✓ ${n} patient(s), ${rows} lab result(s): all checks passed.`);
}
