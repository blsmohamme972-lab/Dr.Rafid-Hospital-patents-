/*
 * Data integrity checks. Shared by the app (runs on every patient page) and by
 * scripts/validate.mjs (runs in GitHub Actions before anything is published).
 * A record that fails any check is shown with a red warning, never silently.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PreopValidate = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SEXES = ["Male", "Female"];
  var FLAGS = ["High", "Low", "Normal"];
  var PRIORITIES = ["Critical", "Important", "Noteworthy", "Minor"];
  // "report" = a written report with findings and a closing line (e.g. cardiac catheterization).
  var SECTION_TYPES = ["echo", "report", "labs", "qual", "notes"];
  var ICONS = ["heart", "drop", "flask", "wave", "scan", "virus"];
  // Results of yes/no tests (e.g. virology), spelled exactly as reports print them.
  var QUAL_RESULTS = ["Negative", "Positive", "Non-reactive", "Reactive", "Equivocal"];
  // Images kept at the end of every patient page. One of each: the most recent.
  var IMAGING_KINDS = ["CXR", "ECG"];
  var IMAGING_FILE = /^imaging\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i;
  var DECIMAL = /^\d+(\.\d+)?$/;
  // Arabic letters (incl. Persian/Kurdish forms) and harakat, words separated by single spaces.
  var ARABIC_NAME = /^[\u0621-\u0652\u0671-\u06D3]+( [\u0621-\u0652\u0671-\u06D3]+)*$/;
  var DIGITS = /^\d+$/;

  function isStr(v) { return typeof v === "string"; }
  function isFilled(v) { return isStr(v) && v.trim() !== ""; }

  // Private studies use pixel coordinates in the upright film, never arbitrary URLs.
  function checkStudies(studies, add) {
    if (!Array.isArray(studies) || !studies.length) return add("Missing study list.");
    var seen = new Set();
    function tuple(a, n) { return Array.isArray(a) && a.length === n && a.every(Number.isSafeInteger); }
    studies.forEach(function (s) {
      if (!s || !isStr(s.ref) || !/^[a-f0-9]{32}$/.test(s.ref) || seen.has(s.ref)) {
        return add("Invalid or duplicate study reference.");
      }
      seen.add(s.ref);
      if (["CT", "ECG"].indexOf(s.kind) < 0 || !isFilled(s.label) || !isFilled(s.note) ||
          (s.rotation !== 0 && s.rotation !== 90)) add("Invalid study description.");
      if (!tuple(s.size, 2) || !s.size.every(function (n) { return n > 0 && n <= 8192; }) ||
          !tuple(s.crop, 4)) return add("Invalid study geometry.");
      var x = s.crop[0], y = s.crop[1], w = s.crop[2], h = s.crop[3];
      if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > s.size[0] || y + h > s.size[1]) {
        add("Study crop outside film.");
      }
      function inside(a, b) { return x <= a && a < x + w && y <= b && b < y + h; }
      var a = s.arrow;
      if (a !== undefined && (!tuple(a, 4) || !inside(a[0], a[1]) || !inside(a[2], a[3]) ||
          (a[0] === a[2] && a[1] === a[3]))) add("Invalid study arrow.");
    });
  }

  /** Parses a strict ISO date (YYYY-MM-DD) and rejects impossible dates like 2026-02-30. */
  function parseIsoDate(s) {
    if (!isStr(s)) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return { year: y, month: mo, day: d, time: dt.getTime(), iso: s };
  }

  /** Completed years between two parsed dates. */
  function ageOn(dob, on) {
    var a = on.year - dob.year;
    if (on.month < dob.month || (on.month === dob.month && on.day < dob.day)) a -= 1;
    return a;
  }

  /**
   * High / Low / Normal from a result and an inclusive reference range.
   * lo === null is an upper-only range printed as "less than hi": strictly below hi is Normal.
   */
  function computeFlag(result, lo, hi) {
    var v = parseFloat(result), l = parseFloat(lo), h = parseFloat(hi);
    if (lo === null) return v < h ? "Normal" : "High";
    if (v < l) return "Low";
    if (v > h) return "High";
    return "Normal";
  }

  function todayIso() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  /**
   * Validates one patient record. Returns a list of human-readable problems
   * (empty list = all checks passed).
   * opts.today: ISO date treated as "today" (defaults to the device date).
   * opts.checkFuture: set false to skip "date is in the future" checks.
   */
  function validatePatient(p, opts) {
    opts = opts || {};
    var errs = [];
    var add = function (msg) { errs.push(msg); };
    if (!p || typeof p !== "object") return ["Record is missing or not an object."];

    var today = parseIsoDate(opts.today || todayIso());
    // One day of tolerance so a report dated "today" in Baghdad never fails on a UTC clock.
    var latestAllowed = today && opts.checkFuture !== false ? today.time + 86400000 : Infinity;

    if (!isStr(p.patientNo) || !DIGITS.test(p.patientNo)) add("Patient No. must be digits only.");
    if (!isStr(p.barcode) || !DIGITS.test(p.barcode)) add("Barcode must be digits only.");
    if (!isFilled(p.nameAr)) add("Arabic name is missing.");
    else if (!ARABIC_NAME.test(p.nameAr.trim())) add("Arabic name must contain Arabic letters only.");
    if (p.nameEn !== undefined && !isStr(p.nameEn)) add("English name must be text.");
    if (SEXES.indexOf(p.sex) === -1) add('Sex must be "Male" or "Female".');
    if (typeof p.age !== "number" || p.age % 1 !== 0 || p.age < 0 || p.age > 120) add("Age must be a whole number of years.");
    if (p.photo !== undefined && p.photo !== "" && !(isStr(p.photo) && /^photos\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i.test(p.photo))) {
      add('Photo must be "" or a file inside photos/ (jpg, png or webp).');
    }
    // Phone numbers are optional: a list of { label, phone }, e.g. { label: "Patient", phone: "07701234567" }.
    // An Iraqi mobile number is exactly 11 digits starting 07, so a dropped or extra digit is caught.
    if (p.contacts !== undefined) {
      if (!Array.isArray(p.contacts) || p.contacts.length === 0) add("contacts must be a list of { label, phone }.");
      else {
        var seenPhones = {};
        p.contacts.forEach(function (c, i) {
          var cw = "Contact " + (i + 1);
          if (!c || typeof c !== "object") { add(cw + ": invalid entry."); return; }
          if (!isFilled(c.label)) add(cw + ": label is missing (e.g. Patient).");
          if (!isStr(c.phone) || !/^07\d{9}$/.test(c.phone)) add(cw + ": phone must be 11 digits starting 07, with no spaces (e.g. 07701234567).");
          else if (seenPhones[c.phone]) add(cw + ": phone " + c.phone + " is listed twice.");
          else seenPhones[c.phone] = true;
        });
      }
    }
    // An overall summary (top) and conclusion (end) are optional: original reports often have neither.
    if (p.summary !== undefined && !isFilled(p.summary)) add("Summary is empty.");
    if (p.conclusion !== undefined && !isFilled(p.conclusion)) add("Conclusion is empty.");

    var dob = parseIsoDate(p.dob);
    if (!dob) add("Date of birth is not a valid date (YYYY-MM-DD).");
    else if (dob.time > latestAllowed) add("Date of birth is in the future.");

    // Sections
    var latest = null;
    if (!Array.isArray(p.sections) || p.sections.length === 0) {
      add("No report sections.");
    } else {
      p.sections.forEach(function (s, i) {
        var where = (s && isFilled(s.title) ? s.title : "Section " + (i + 1));
        if (!s || typeof s !== "object") { add(where + ": invalid section."); return; }
        if (!isFilled(s.title)) add("Section " + (i + 1) + ": title is missing.");
        if (SECTION_TYPES.indexOf(s.type) === -1) add(where + ": unknown section type.");
        if (s.icon !== undefined && ICONS.indexOf(s.icon) === -1) add(where + ": unknown icon.");

        // Either one "date" (null = "Date not stated") or labelled "dates" such as Sample / Reported.
        var checkDate = function (value, label) {
          var d = parseIsoDate(value);
          if (!d) { add(where + ": " + label + " is not a valid date (YYYY-MM-DD)."); return; }
          if (d.time > latestAllowed) add(where + ": " + label + " is in the future.");
          if (dob && d.time < dob.time) add(where + ": " + label + " is before date of birth.");
          if (!latest || d.time > latest.time) latest = d;
        };
        if (s.dates !== undefined) {
          if (s.date !== undefined) add(where + ': use either "date" or "dates", not both.');
          if (!Array.isArray(s.dates) || s.dates.length === 0) add(where + ": dates must be a list.");
          else s.dates.forEach(function (x) {
            if (!x || !isFilled(x.label)) add(where + ": each date needs a label (e.g. Sample).");
            else checkDate(x.date, x.label + " date");
          });
        } else if (s.date !== null) {
          checkDate(s.date, "date");
        }

        if (s.type === "labs") {
          if (!Array.isArray(s.rows) || s.rows.length === 0) { add(where + ": no lab rows."); return; }
          s.rows.forEach(function (r, j) {
            var rw = where + " / " + (r && isFilled(r.test) ? r.test : "row " + (j + 1));
            if (!r || typeof r !== "object") { add(rw + ": invalid row."); return; }
            if (!isFilled(r.test)) add(rw + ": test name is missing.");
            // null means "not stated in the report" and is shown that way; it is never guessed.
            if (r.unit !== null && !isFilled(r.unit)) add(rw + ': unit is missing (use null only if the report states none).');
            var okNum = true;
            if (!isStr(r.result) || !DECIMAL.test(r.result)) { add(rw + ": result must be a number written as text."); okNum = false; }
            if (r.ref === null) {
              // No range: nothing to check a flag against. null = no status in the report either.
              okNum = false;
              if (r.flag !== null && FLAGS.indexOf(r.flag) === -1) add(rw + ": flag must be High, Low, Normal or null.");
            } else if (!Array.isArray(r.ref) || r.ref.length !== 2 || !(r.ref[0] === null || DECIMAL.test(r.ref[0])) || !DECIMAL.test(r.ref[1])) {
              add(rw + ': reference must be ["low", "high"] numbers written as text, or [null, "high"] for "less than high".'); okNum = false;
            } else if (r.ref[0] !== null && parseFloat(r.ref[0]) > parseFloat(r.ref[1])) {
              add(rw + ": reference low limit is above the high limit."); okNum = false;
            }
            if (r.ref !== null && FLAGS.indexOf(r.flag) === -1) { add(rw + ": flag must be High, Low or Normal."); okNum = false; }
            if (okNum) {
              var expected = computeFlag(r.result, r.ref[0], r.ref[1]);
              if (expected !== r.flag) {
                add(rw + ": flag says " + r.flag + " but " + r.result + " against " + (r.ref[0] === null ? "< " + r.ref[1] : r.ref[0] + "–" + r.ref[1]) + " is " + expected + ".");
              }
            }
          });
        } else if (s.type === "echo" || s.type === "report") {
          if (s.metrics !== undefined && !Array.isArray(s.metrics)) add(where + ": metrics must be a list.");
          else (s.metrics || []).forEach(function (m, j) {
            if (!m || !isFilled(m.label) || !isStr(m.value) || !DECIMAL.test(m.value) || !isStr(m.unit)) {
              add(where + ": measurement " + (j + 1) + " is incomplete.");
            }
          });
          if (!Array.isArray(s.findings) || !s.findings.every(isFilled)) add(where + ": findings must be a list of text.");
          if (s.conclusion !== undefined && !isFilled(s.conclusion)) add(where + ": conclusion is empty.");
          if (s.conclusionLabel !== undefined && !isFilled(s.conclusionLabel)) add(where + ": conclusion label is empty.");
        } else if (s.type === "qual") {
          if (!Array.isArray(s.rows) || s.rows.length === 0) { add(where + ": no test rows."); return; }
          s.rows.forEach(function (r, j) {
            var rw = where + " / " + (r && isFilled(r.test) ? r.test : "row " + (j + 1));
            if (!r || !isFilled(r.test)) add(rw + ": test name is missing.");
            if (!r || QUAL_RESULTS.indexOf(r.result) === -1) add(rw + ": result must be one of " + QUAL_RESULTS.join(", ") + ".");
          });
        } else if (s.type === "notes") {
          if (!Array.isArray(s.items) || s.items.length === 0 || !s.items.every(isFilled)) add(where + ": items must be a list of text.");
        }
      });
    }

    if (Array.isArray(p.sections)) {
      // When a test was done more than once, only the most recent result is entered.
      var seenTest = {};
      p.sections.forEach(function (s) {
        if (!s || (s.type !== "labs" && s.type !== "qual") || !Array.isArray(s.rows)) return;
        s.rows.forEach(function (r) {
          if (!r || !isFilled(r.test)) return;
          var key = r.test.trim().toLowerCase();
          if (seenTest[key]) add(r.test + " appears in more than one section: keep only the most recent result.");
          seenTest[key] = true;
        });
      });
      // An older report that overlaps a newer one names it, so the screen can say which one applies.
      p.sections.forEach(function (s) {
        if (!s || s.olderThan === undefined) return;
        var where = isFilled(s.title) ? s.title : "Section";
        var newer = p.sections.filter(function (x) { return x && x.title === s.olderThan; });
        var mine = parseIsoDate(s.date), theirs = newer.length === 1 ? parseIsoDate(newer[0].date) : null;
        if (newer.length !== 1) add(where + ': olderThan must name exactly one other section ("' + s.olderThan + '").');
        else if (!mine || !theirs) add(where + ": olderThan needs a single date on both sections.");
        else if (mine.time >= theirs.time) add(where + " is not older than " + s.olderThan + ".");
      });
    }

    if (p.studies !== undefined) checkStudies(p.studies, add);
    // CXR / ECG images. comment: null = no comment added (never a guessed reading).
    if (p.imaging !== undefined) {
      if (!Array.isArray(p.imaging)) add("imaging must be a list.");
      else {
        var seenKind = {};
        p.imaging.forEach(function (x, i) {
          var w = x && isFilled(x.kind) ? x.kind : "Image " + (i + 1);
          if (!x || IMAGING_KINDS.indexOf(x.kind) === -1) add(w + ": kind must be CXR or ECG.");
          else {
            if (seenKind[x.kind]) add(x.kind + " appears more than once: keep only the most recent.");
            seenKind[x.kind] = true;
          }
          var d = x ? parseIsoDate(x.date) : null;
          if (x && x.date === null) {
            if (x.note === undefined) add(w + ": a missing date (null) needs a note saying why.");
          } else if (!d) add(w + ": date is not a valid date (YYYY-MM-DD), or null with a note.");
          else {
            if (d.time > latestAllowed) add(w + ": date is in the future.");
            if (dob && d.time < dob.time) add(w + ": date is before date of birth.");
          }
          if (!x || !isStr(x.image) || !IMAGING_FILE.test(x.image)) add(w + ": image must be a file inside imaging/ (jpg, png or webp).");
          var pointsOk = x && Array.isArray(x.comment) && x.comment.length > 0 && x.comment.every(isFilled);
          if (!x || (x.comment !== null && !isFilled(x.comment) && !pointsOk)) add(w + ": comment must be text, a list of points, or null when no comment is added.");
          if (x && x.note !== undefined && !isFilled(x.note)) add(w + ": note must be text when given.");
          // "actual age: N years" written next to a machine's assumed age must be the patient's age.
          [].concat(x && x.comment ? x.comment : [], x && x.note ? [x.note] : []).forEach(function (t) {
            var m = isStr(t) ? /actual age: (\d+) years/i.exec(t) : null;
            if (m && +m[1] !== p.age) add(w + ": says actual age " + m[1] + " years, but the patient's age is " + p.age + ".");
          });
        });
      }
    }

    // Age must agree with date of birth.
    if (dob && typeof p.age === "number") {
      var asOf = p.ageAsOf !== undefined ? parseIsoDate(p.ageAsOf) : latest;
      if (p.ageAsOf !== undefined && !asOf) add("ageAsOf is not a valid date.");
      if (asOf) {
        var expectedAge = ageOn(dob, asOf);
        var when = p.ageAsOf !== undefined ? p.ageAsOf : "the latest report date, " + asOf.iso;
        if (expectedAge !== p.age) add("Age " + p.age + " does not match date of birth: expected " + expectedAge + " on " + when + ".");
      }
    }

    // Clinical significance
    var c = p.clinical;
    if (c === undefined) { /* not every report has a clinical-significance table */ }
    else if (!c || typeof c !== "object") add("Clinical significance block is invalid.");
    else {
      if (typeof c.critical !== "boolean") add("clinical.critical must be true or false.");
      if (!isFilled(c.criticalText)) add("clinical.criticalText is missing.");
      if (!Array.isArray(c.items)) add("clinical.items must be a list.");
      else c.items.forEach(function (it, k) {
        var w = "Clinical finding " + (k + 1);
        if (!it || PRIORITIES.indexOf(it.priority) === -1) add(w + ": priority must be Critical, Important, Noteworthy or Minor.");
        if (!it || !isFilled(it.finding)) add(w + ": finding is missing.");
        if (it && it.detail !== undefined && !isStr(it.detail)) add(w + ": detail must be text.");
        if (!it || !isFilled(it.note)) add(w + ": clinical note is missing.");
      });
      if (c.critical === false && Array.isArray(c.items) && c.items.some(function (it) { return it && it.priority === "Critical"; })) {
        add('clinical.critical is false but a finding is marked "Critical".');
      }
      if (c.footnote !== undefined && !isStr(c.footnote)) add("clinical.footnote must be text.");
      if (c.compiled !== undefined && typeof c.compiled !== "boolean") add("clinical.compiled must be true or false.");
    }
    return errs;
  }

  /** Validates the whole data file. Returns { errors: [..], byPatient: {patientNo: [..]} }. */
  function validateAll(data, opts) {
    var errors = [], byPatient = {};
    if (!data || !Array.isArray(data.patients)) return { errors: ["Data file is missing the patients list."], byPatient: byPatient };
    if (!isFilled(data.center)) errors.push("Center name is missing.");
    var seenNo = {}, seenBarcode = {};
    data.patients.forEach(function (p, i) {
      var key = p && isStr(p.patientNo) ? p.patientNo : "#" + (i + 1);
      var list = validatePatient(p, opts);
      if (p && isStr(p.patientNo)) {
        if (seenNo[p.patientNo]) list.push("Patient No. " + p.patientNo + " is used by more than one patient.");
        seenNo[p.patientNo] = true;
      }
      if (p && isStr(p.barcode)) {
        if (seenBarcode[p.barcode]) list.push("Barcode " + p.barcode + " is used by more than one patient.");
        seenBarcode[p.barcode] = true;
      }
      byPatient[key] = list;
      list.forEach(function (m) { errors.push("Patient " + key + ": " + m); });
    });
    return { errors: errors, byPatient: byPatient };
  }

  return {
    parseIsoDate: parseIsoDate,
    ageOn: ageOn,
    computeFlag: computeFlag,
    validatePatient: validatePatient,
    validateAll: validateAll
  };
});
