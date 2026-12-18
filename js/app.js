/* Pre-operative patients — single-page app (no build step, no external requests). */
(function () {
  "use strict";

  var app = document.getElementById("app");
  var V = window.PreopValidate;
  var DATA = null; // set once data/patients.js has loaded (see start())

  /* ---------------- helpers ---------------- */

  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }

  var SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };
  /** Escapes text, renders **bold** and superscript digits. Nothing else is interpreted. */
  function rich(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, function (m) {
        return "<sup>" + m.split("").map(function (c) { return SUP[c]; }).join("") + "</sup>";
      });
  }

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  /** "2026-12-03" → "03 Dec 2026" (unambiguous; never reads as March). */
  function fmtDate(iso) {
    var d = V.parseIsoDate(iso);
    if (!d) return "Invalid date";
    return (d.day < 10 ? "0" : "") + d.day + " " + MONTHS[d.month - 1] + " " + d.year;
  }

  /** Arabic search normalisation: strip harakat/tatweel, unify alef, ya and ta marbuta. */
  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/[إأآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* ---------------- icons ---------------- */

  function svg(path, cls) {
    return '<svg class="ico ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + path + "</svg>";
  }
  var I = {
    lock: svg('<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14.5v2"/></g>'),
    back: svg('<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
    print: svg('<path d="M7 8V4h10v4M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v6H7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'),
    search: svg('<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
    logo: svg('<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="currentColor" opacity=".22"/><path d="M3 12.5h4l1.6-3 2.6 6 2-4.2 1.2 1.2H21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'),
    heart: svg('<path d="M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4C19 15.6 12 20 12 20z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.5 12.5h2.2l1.2-2 1.8 4 1.2-2h2.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'),
    drop: svg('<path d="M12 3.5s6 6.6 6 10.9a6 6 0 0 1-12 0C6 10.1 12 3.5 12 3.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.3 14.6a2.8 2.8 0 0 0 2.7 2.7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'),
    flask: svg('<path d="M9.5 3.5h5M10.5 3.5v5.2L5.6 17.4A2 2 0 0 0 7.4 20.5h9.2a2 2 0 0 0 1.8-3.1l-4.9-8.7V3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M7.8 15h8.4" stroke="currentColor" stroke-width="1.6"/>'),
    wave: svg('<path d="M3 12h3l2-5 3 10 3-8 2 3h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
    scan: svg('<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="12" cy="12" rx="4" ry="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/>'),
    virus: svg('<circle cx="12" cy="12" r="4.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3.5v3.9M12 16.6v3.9M3.5 12h3.9M16.6 12h3.9M6 6l2.75 2.75M15.25 15.25L18 18M18 6l-2.75 2.75M8.75 15.25L6 18" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="10.6" cy="11" r=".9" fill="currentColor"/><circle cx="13.3" cy="13.2" r=".9" fill="currentColor"/>'),
    conclusion: svg('<path d="M6 4.5h12a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 9.5l1.6 1.6 2.9-3M14.5 9.5h1.5M8.5 15h7.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'),
    ai: svg('<path d="M11 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7zM18.5 14.5c.3 1.9 1.1 2.7 3 3-1.9.3-2.7 1.1-3 3-.3-1.9-1.1-2.7-3-3 1.9-.3 2.7-1.1 3-3z" fill="currentColor"/>'),
    image: svg('<rect x="3.5" y="5" width="17" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5v9M9 9.5c1.2.6 1.8.6 3 0 1.2.6 1.8.6 3 0M8.5 12.5c1.4.7 2.2.7 3.5 0 1.3.7 2.1.7 3.5 0M9 15.3c1.2.6 1.8.6 3 0 1.2.6 1.8.6 3 0" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'),
    summary: svg('<path d="M7 4h7l4 4v11.5a.5.5 0 0 1-.5.5h-10a.5.5 0 0 1-.5-.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 12h5M9.5 15.5h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'),
    clinical: svg('<path d="M12 3.5l7 2.6v5.4c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9V6.1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 8.5v6M9 11.5h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
    up: svg('<path d="M12 6l6 9H6z" fill="currentColor"/>', "ico-sm"),
    down: svg('<path d="M12 18l6-9H6z" fill="currentColor"/>', "ico-sm"),
    ok: svg('<path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>', "ico-sm"),
    shieldOk: svg('<path d="M12 3.5l7 2.6v5.4c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9V6.1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.8 12.2l2.2 2.2 4.4-4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
    phone: svg('<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" fill="currentColor"/>', "ico-sm"),
    alert: svg('<path d="M12 4l9 16H3z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 10v4.5M12 17.2v.3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>')
  };
  var SECTION_ICON = { echo: "heart", labs: "flask", qual: "virus", notes: "wave" };
  function sectionIcon(s) {
    if (s.icon && I[s.icon]) return I[s.icon];
    if (s.type === "labs" && /cbc|blood/i.test(s.title)) return I.drop;
    return I[SECTION_ICON[s.type]] || I.summary;
  }

  /* ---------------- avatar / photo ---------------- */

  var AVATAR = {
    Male:
      '<svg class="avatar-svg" viewBox="0 0 100 100" aria-hidden="true">' +
      '<rect width="100" height="100" fill="#dfe8f5"/>' +
      '<circle cx="50" cy="39" r="17" fill="#7f98c0"/>' +
      '<path d="M15 100c0-22 15.7-35 35-35s35 13 35 35z" fill="#7f98c0"/>' +
      "</svg>",
    Female:
      '<svg class="avatar-svg" viewBox="0 0 100 100" aria-hidden="true">' +
      '<rect width="100" height="100" fill="#f4e3ea"/>' +
      '<path d="M50 19c-13.5 0-22 10.5-22 24 0 9 3.6 15.6 8 20-12.6 3.4-21 13.4-21 37h70c0-23.6-8.4-33.6-21-37 4.4-4.4 8-11 8-20 0-13.5-8.5-24-22-24z" fill="#b97a95"/>' +
      '<ellipse cx="50" cy="44" rx="12" ry="14.5" fill="#f7e9ef"/>' +
      "</svg>"
  };
  function avatarHtml(sex) {
    return '<span class="avatar" role="img" aria-label="' + (sex === "Female" ? "Female" : "Male") + ' patient, no photo">' +
      (AVATAR[sex] || AVATAR.Male) + "</span>";
  }
  function photoHtml(p) {
    if (p.photo) {
      return '<img class="photo" src="' + esc(p.photo) + '" alt="Photo of patient ' + esc(p.patientNo) + '" data-sex="' + esc(p.sex) + '" decoding="async">';
    }
    return avatarHtml(p.sex);
  }
  /** Any photo that fails to load is replaced by the avatar — never a broken image. */
  function wirePhotos(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll("img.photo"), function (img) {
      var swap = function () {
        var t = document.createElement("span");
        t.innerHTML = avatarHtml(img.getAttribute("data-sex"));
        if (img.parentNode) img.parentNode.replaceChild(t.firstChild, img);
      };
      if (img.complete && img.naturalWidth === 0) swap();
      else img.addEventListener("error", swap, { once: true });
    });
  }

  /* ---------------- data ---------------- */

  var state = { query: "", listScroll: 0, fromList: false };
  var check = null;

  function patients() { return DATA && Array.isArray(DATA.patients) ? DATA.patients : []; }
  function findPatient(no) {
    var list = patients().filter(function (p) { return p && p.patientNo === no; });
    return list.length === 1 ? list[0] : null; // never guess between duplicates
  }
  // The device clock is not trusted for the "future date" check (a phone set to the wrong
  // date must not raise false alarms); that check runs before publishing instead.
  var CHECK_OPTS = { checkFuture: false };
  function problemsFor(p) { return (check && check.byPatient[p.patientNo]) || V.validatePatient(p, CHECK_OPTS); }

  /* ---------------- list screen ---------------- */

  function renderList() {
    document.title = "Pre-operative Patients";
    var list = patients();
    var center = DATA && DATA.center ? DATA.center : "";
    app.innerHTML =
      '<header class="home-hero">' +
        '<div class="wrap">' +
          '<div class="brand"><span class="brand-mark">' + I.logo + "</span>" +
            '<span class="brand-text">' + esc(center) + "</span></div>" +
          '<h1 class="home-title">Pre-operative Patients</h1>' +
          '<p class="home-sub" id="count"></p>' +
          '<label class="search">' + I.search +
            '<input id="q" type="search" inputmode="search" autocomplete="off" placeholder="Search name or patient no." aria-label="Search patients" value="' + esc(state.query) + '">' +
          "</label>" +
        "</div>" +
      "</header>" +
      '<main class="wrap">' +
        '<div class="grid" id="grid">' + list.map(cardHtml).join("") + lockedRecords().map(lockedCard).join("") + "</div>" +
        '<p class="empty" id="empty" hidden>No patient matches your search.</p>' +
      "</main>" +
      footerHtml();

    wirePhotos(app);
    var q = document.getElementById("q");
    q.addEventListener("input", function () { state.query = q.value; filter(); });
    filter();
    window.scrollTo(0, state.listScroll || 0);
  }

  function cardHtml(p) {
    var bad = problemsFor(p).length > 0;
    var hay = norm([p.nameAr, p.nameEn, p.patientNo, p.barcode].join(" "));
    return '<a class="pcard' + (bad ? " pcard-bad" : "") + '" href="#/patient/' + encodeURIComponent(p.patientNo) + '" data-search="' + esc(hay) + '">' +
      (bad ? '<span class="pcard-flag" title="Data check failed">' + I.alert + "</span>" : "") +
      '<span class="pcard-photo">' + photoHtml(p) + "</span>" +
      '<span class="pcard-name" dir="rtl" lang="ar">' + esc(p.nameAr) + "</span>" +
      '<span class="pcard-no">No. ' + esc(p.patientNo) + "</span>" +
      '<span class="pcard-meta">' + esc(p.sex) + " · " + esc(p.age) + " y</span>" +
      "</a>";
  }

  function filter() {
    var q = norm(state.query);
    var shown = 0, total = 0;
    Array.prototype.forEach.call(document.querySelectorAll(".pcard"), function (el) {
      total++;
      var hit = !q || el.getAttribute("data-search").indexOf(q) !== -1;
      el.hidden = !hit;
      if (hit) shown++;
    });
    document.getElementById("empty").hidden = shown !== 0 || total === 0;
    document.getElementById("count").textContent = q
      ? shown + " of " + total + " patients"
      : total + (total === 1 ? " patient" : " patients");
  }

  /* ---------------- private records ---------------- */

  // Only a random public label and an authenticated envelope go in the public site.
  // The key is pasted locally. Never put a key, patient ID or name in this route.
  function lockedRecords() {
    return Array.isArray(window.PREOP_LOCKED) ? window.PREOP_LOCKED : [];
  }

  function lockedCard(box) {
    return '<a class="pcard locked-card" href="#/private/' + esc(box.id) + '" data-search="private ' + esc(norm(box.id)) + '">' +
      '<span class="pcard-photo lock-mark">' + I.lock + '</span>' +
      '<span class="pcard-name">Private patient</span>' +
      '<span class="pcard-no">' + esc(box.id) + '</span>' +
      '<span class="pcard-meta">Access key required</span></a>';
  }

  function unpack(base64) {
    return Uint8Array.from(atob(base64), function (c) { return c.charCodeAt(0); });
  }

  // A 32-byte unpadded base64url key has 43 characters and two unused low bits.
  var keyFormat = /^[\w-]{42}[AEIMQUYcgkosw048]$/;
  var assetFormat = /^[a-f0-9]{64}$/;
  async function decryptRecord(box, code) {
    if (!keyFormat.test(code)) throw new Error("Invalid key");
    var raw = unpack(code.replace(/-/g, "+").replace(/_/g, "/") + "=");
    var key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
    raw.fill(0);
    var clear = await crypto.subtle.decrypt({
      name: "AES-GCM", iv: unpack(box.iv),
      additionalData: new TextEncoder().encode("preop/v1/" + box.id)
    }, key, unpack(box.ciphertext));
    try {
      return { record: JSON.parse(new TextDecoder().decode(clear)), key: key };
    } finally {
      new Uint8Array(clear).fill(0);
    }
  }

  // Locally selected copies are read as text. Only the inert JSON envelope is parsed.
  // No patient image, file contents or access key are submitted to a server.
  var embeddedCopy = null;
  function getCopy(text, box) {
    if (typeof text !== "string" || text.length > 8000000) throw new Error("Invalid copy");
    var marker = '<script type="application/json" id="private-imaging">';
    var start = text.indexOf(marker), end = text.indexOf("</script>", start);
    if (start < 0 || end <= start) throw new Error("Missing imaging data");
    var copy = JSON.parse(text.slice(start + marker.length, end));
    if (copy.version !== 1 || !copy.record || !copy.films || !copy.supplement ||
        copy.record.id !== box.id || copy.record.iv !== box.iv || copy.record.ciphertext !== box.ciphertext) {
      throw new Error("Different record or revision");
    }
    return copy;
  }
  function checkOverview(o) {
    function dimension(n) { return Number.isSafeInteger(n) && n > 0 && n <= 8192; }
    if (!o || ![o.title, o.subtitle, o.notice, o.caution].every(function (v) { return typeof v === "string" && v; }) ||
        !Array.isArray(o.panels) || !o.panels.length || o.panels.length > 6 ||
        !o.panels.every(function (s) {
          return s && [s.tab, s.alt, s.source, s.vector].every(function (v) { return typeof v === "string" && v; }) &&
            ((s.width === undefined && s.height === undefined) || (dimension(s.width) && dimension(s.height))) &&
            /^[a-zA-Z0-9+/]+={0,2}$/.test(s.vector) && Array.isArray(s.points) &&
            s.points.every(function (v) { return typeof v === "string"; });
        })) throw new Error("Invalid overview");
  }
  async function unlockedCopy(copy, key, box) {
    var extra = copy.supplement;
    var clear = new Uint8Array(await crypto.subtle.decrypt({
      name: "AES-GCM", iv: unpack(extra.iv),
      additionalData: new TextEncoder().encode("preop/v1/" + box.id + "/imaging/" + box.iv)
    }, key, unpack(extra.ciphertext)));
    try {
      var data = JSON.parse(new TextDecoder().decode(clear));
      checkOverview(data.overview);
      if (!Array.isArray(data.studies) || !data.studies.length || !data.studies.every(function (s) {
        return s && (copy.films ? typeof copy.films[s.ref] === "string" :
          typeof s.asset === "string" && assetFormat.test(s.asset));
      })) throw new Error("Invalid studies");
      return data;
    } finally { clear.fill(0); }
  }

  function copyControls(box) {
    var file = document.getElementById("imaging-file");
    var notice = document.getElementById("imaging-status");
    var forget = document.getElementById("forget-file");
    var remember = document.getElementById("remember-file");
    var storeKey = "preop.imaging.1." + box.id;
    var stored = null;
    try {
      var old = localStorage.getItem(storeKey);
      if (old) {
        stored = getCopy(old, box);
        notice.textContent = "Using the encrypted imaging copy saved on this device.";
        forget.hidden = false;
      }
    } catch (error) {
      if (old) {
        notice.textContent = "The saved copy does not match this revision. Choose an updated file.";
        forget.hidden = false;
      }
    }
    forget.onclick = function () {
      try { localStorage.removeItem(storeKey); } catch (e) { return; }
      stored = null;
      forget.hidden = true;
      notice.textContent = "Saved copy removed.";
    };
    file.onchange = function () {
      remember.parentNode.hidden = !file.files.length;
      notice.textContent = file.files.length ? "File selected. It will be verified when you unlock." :
        (stored ? "Using the encrypted copy on this device." : "Optional. Select the protected HTML copy before entering your key.");
    };
    return {
      load: async function () {
        var f = file.files[0];
        if (!f) return stored;
        if (f.size > 8000000) throw new Error("File too large");
        return getCopy(await f.text(), box);
      },
      save: function (copy) {
        if (!copy || !file.files.length || !remember.checked) return;
        // Persist the authenticated encrypted envelope only, never the HTML or access key.
        var payload = { version: 1, record: box, supplement: copy.supplement, films: copy.films };
        try {
          localStorage.setItem(storeKey, '<script type="application/json" id="private-imaging">' + JSON.stringify(payload) + '</script>');
        } catch (e) {
          document.getElementById("copy-warning").hidden = false;
        }
      }
    };
  }

  function renderLocked(id) {
    var matches = lockedRecords().filter(function (box) { return box.id === id; });
    if (matches.length !== 1) return renderNotFound(id);
    var box = matches[0];
    var hosted = !embeddedCopy && box.bundle ? { supplement: box.bundle, films: null } : null;
    document.title = "Private patient";
    app.innerHTML =
      '<main class="wrap access">' +
        (embeddedCopy ? '' : '<a class="access-back" href="#/">' + I.back + ' Patients</a>') +
        '<section class="access-box" aria-labelledby="lock-title">' +
          '<span class="lock-mark">' + I.lock + '</span>' +
          '<h1 id="lock-title">' + (embeddedCopy ? "Private imaging review" : "Private patient") + '</h1><p>Record ' + esc(id) + '</p>' +
          (embeddedCopy ? '<p>Offline copy · Verify against the current chart.</p>' :
            hosted ? '<p class="auto-imaging">Your key opens the combined illustration and all study images automatically.</p>' :
            '<div class="imaging-picker">' +
            '<label class="select-copy">Add imaging from device<input id="imaging-file" type="file" accept=".html,text/html"></label>' +
            '<p id="imaging-status" role="status">Optional. Select the protected HTML copy before entering your key.</p>' +
            '<label hidden><input type="checkbox" id="remember-file"> Remember the encrypted copy on this device</label>' +
            '<button type="button" id="forget-file" hidden>Forget saved copy</button></div>') +
          '<form id="unlock" autocomplete="off">' +
            '<label for="access-key">Access key</label>' +
            '<input id="access-key" type="password" required dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="unlock-error">' +
            '<p role="alert" id="unlock-error"></p>' +
            '<button type="submit">Open record</button>' +
          '</form>' +
          '<p>This page checks the key locally. Leaving the page or switching tabs locks the record.</p>' +
        '</section></main>';
    window.scrollTo(0, 0);
    var picker = embeddedCopy || hosted ? null : copyControls(box);
    var form = document.getElementById("unlock");
    var input = document.getElementById("access-key");
    var message = document.getElementById("unlock-error");
    var button = form.querySelector("button");
    if (!window.crypto || !window.crypto.subtle) {
      message.textContent = "Open this page over HTTPS in a browser with Web Crypto support.";
      button.disabled = input.disabled = true;
    }
    if (hosted) input.addEventListener("input", function () {
      if (!button.disabled && keyFormat.test(input.value.trim()) && form.requestSubmit) form.requestSubmit();
    });
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      message.textContent = "";
      var pending = decryptRecord(box, input.value.trim());
      var phase = "unlock";
      input.value = "";
      try {
        var opened = await pending;
        phase = "copy";
        var copy = embeddedCopy || hosted || await picker.load();
        var record = opened.record;
        if (copy) {
          var extra = await unlockedCopy(copy, opened.key, box);
          record.studies = extra.studies;
          record.overview = extra.overview;
        }
        if (!form.isConnected || document.hidden || (!embeddedCopy && location.hash !== "#/private/" + id)) return;
        var checks = V.validateAll({center: DATA.center, patients: patients().concat([record])}, CHECK_OPTS);
        if (checks.byPatient[record.patientNo].length) {
          message.textContent = "Data check failed. Verify the original report before using this record.";
          return;
        }
        renderRecord(record, true);
        document.getElementById("lock-record").addEventListener("click", relock);
        if (copy) wireStudies(record.studies, opened.key, id, copy.films, record.overview);
        if (picker) picker.save(copy);
      } catch (error) {
        if (!form.isConnected) return relock();
        message.textContent = phase === "copy" ? "The imaging could not be verified for this record and revision." :
          "Could not open this record. Check the access key and try again.";
        input.focus();
      } finally {
        button.disabled = false;
      }
    });
  }

  function relock() {
    if (document.getElementById("lock-record")) route();
    else {
      var field = document.getElementById("access-key");
      if (field) field.value = "";
    }
  }
  window.addEventListener("pagehide", relock);
  document.addEventListener("visibilitychange", function () { if (document.hidden) relock(); });

  /* ---------------- patient screen ---------------- */

  function renderPatient(no) {
    var p = findPatient(no);
    if (!p) return renderNotFound(no);
    renderRecord(p, false);
  }

  function renderRecord(p, locked) {
    document.title = locked ? "Private patient" : "Pre-operative Summary · " + p.patientNo;
    var problems = problemsFor(p);
    var secs = Array.isArray(p.sections) ? p.sections : [];
    var studies = locked && p.studies;
    var imageTitle = studies ? Array.from(new Set(studies.map(function (s) { return s.kind; }))).join(" & ") : "CXR & ECG";
    // Chips follow the report: a summary at the top and/or a conclusion at the end.
    var overview = locked && p.overview;
    var imageLink = { id: "sec-imaging", label: imageTitle };
    var nav = (overview ? [{ id: "sec-overview", label: "Illustration" }, imageLink] : [])
      .concat(p.summary ? [{ id: "sec-summary", label: "Summary" }] : [])
      .concat(secs.map(function (s, i) { return { id: "sec-" + i, label: s.title }; }))
      .concat(p.conclusion ? [{ id: "sec-conclusion", label: "Conclusion" }] : [])
      .concat(p.clinical ? [{ id: "sec-clinical", label: "Clinical significance" }] : [])
      .concat(overview ? [] : [imageLink]);

    app.innerHTML =
      '<header class="topbar">' +
        '<div class="wrap topbar-in">' +
          '<button class="icon-btn" id="back" type="button" aria-label="Back to patients">' + I.back + "</button>" +
          (locked ? '<button id="lock-record" type="button">' + I.lock + ' Lock record</button>' :
            '<div class="topbar-title">Pre-operative Summary</div>') +
          '<button class="icon-btn" id="print" type="button" aria-label="Print or save as PDF">' + I.print + "</button>" +
        "</div>" +
      "</header>" +
      '<main class="wrap detail">' +
        (problems.length ? problemsHtml(problems) : "") +
        heroHtml(p, !!overview) +
        '<nav class="chips" id="chips" aria-label="Sections">' +
          nav.map(function (n) { return '<a class="chip" href="#' + n.id + '" data-target="' + n.id + '">' + esc(n.label) + "</a>"; }).join("") +
        "</nav>" +
        (overview ? overviewHtml(overview) : "") +
        (p.summary ? summaryHtml(p) : "") +
        secs.map(sectionHtml).join("") +
        (p.conclusion ? conclusionHtml(p.conclusion) : "") +
        (p.clinical ? clinicalHtml(p.clinical) : "") +
        (studies ? studiesHtml(studies, imageTitle) : imagingHtml(p)) +
        '<p class="source">Source: ' + esc(p.source || "Pre-operative Summary") + " · " + esc(DATA.center) + "</p>" +
      "</main>" +
      footerHtml(problems.length === 0 ? p : null);

    wirePhotos(app);
    wireImaging(app);
    if (embeddedCopy) document.getElementById("back").hidden = true;
    else document.getElementById("back").addEventListener("click", goBack);
    document.getElementById("print").addEventListener("click", function () { window.print(); });
    wireChips(nav.length ? nav[0].id : "");
    window.scrollTo(0, 0);
  }

  function problemsHtml(list) {
    return '<div class="integrity" role="alert">' +
      '<div class="integrity-head">' + I.alert + "<strong>Data check failed — do not rely on this record.</strong></div>" +
      "<p>Confirm every value against the original report. Problems found:</p>" +
      "<ul>" + list.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></div>";
  }

  // 07701234567 -> "0770 123 4567"; the digits are never changed, and tapping the number calls it.
  function phoneText(n) { return /^0\d{10}$/.test(n) ? n.slice(0, 4) + " " + n.slice(4, 7) + " " + n.slice(7) : n; }
  function contactsHtml(p) {
    var list = Array.isArray(p.contacts) ? p.contacts : [];
    if (!list.length) return "";
    return '<dl class="contacts">' + list.map(function (c) {
      return "<div><dt>" + esc(c.label) + '</dt><dd><a class="tel" href="tel:' + esc(c.phone) + '">' + I.phone +
        "<span>" + esc(phoneText(c.phone)) + "</span></a></dd></div>";
    }).join("") + "</dl>";
  }
  function heroHtml(p, compact) {
    return '<section class="hero' + (compact ? ' hero-compact' : '') + '">' +
      (compact && !p.photo ? '' : '<div class="hero-photo">' + photoHtml(p) + "</div>") +
      '<h1 class="hero-name" dir="rtl" lang="ar">' + esc(p.nameAr) + "</h1>" +
      '<p class="hero-meta">' + esc(p.sex) + '<span class="dot"></span>' + esc(p.age) + " years</p>" +
      '<dl class="idgrid">' +
        "<div><dt>Patient No.</dt><dd>" + esc(p.patientNo) + "</dd></div>" +
        "<div><dt>Barcode</dt><dd>" + esc(p.barcode) + "</dd></div>" +
        "<div><dt>DOB</dt><dd>" + esc(fmtDate(p.dob)) + "</dd></div>" +
      "</dl>" +
      contactsHtml(p) +
      '<p class="hero-center">' + esc(DATA.center) + "</p>" +
      "</section>";
  }

  function countsByPriority(c) {
    var order = ["Critical", "Important", "Noteworthy", "Minor"], n = {};
    (c && Array.isArray(c.items) ? c.items : []).forEach(function (it) { n[it.priority] = (n[it.priority] || 0) + 1; });
    return order.filter(function (k) { return n[k]; }).map(function (k) { return { k: k, n: n[k] }; });
  }

  function summaryHtml(p) {
    var c = p.clinical;
    var tags = "";
    if (c) {
      tags = '<div class="sum-tags">' +
        '<a href="#sec-clinical" class="tag ' + (c.critical ? "tag-critical" : "tag-safe") + '">' + (c.critical ? I.alert : I.shieldOk) + esc(c.criticalText) + "</a>" +
        countsByPriority(c).map(function (x) {
          return '<a href="#sec-clinical" class="tag tag-' + x.k.toLowerCase() + '"><b>' + x.n + "</b> " + esc(x.k) + "</a>";
        }).join("") +
        "</div>";
    }
    return '<section class="card" id="sec-summary">' +
      cardHead(I.summary, "Summary", "", "") +
      '<div class="sum-box">' + rich(p.summary) + "</div>" +
      tags +
      "</section>";
  }

  /** Date badge(s) of a section: one date, "Date not stated", or labelled dates (Sample / Reported). */
  function datesHtml(s) {
    var one = function (iso, label) {
      return '<span class="date">' + (label ? '<span class="date-l">' + esc(label) + "</span> " : "") +
        '<time datetime="' + esc(iso) + '">' + esc(fmtDate(iso)) + "</time></span>";
    };
    if (Array.isArray(s.dates)) {
      return '<span class="dates">' + s.dates.map(function (d) { return one(d.date, d.label); }).join("") + "</span>";
    }
    if (s.date === null) return '<span class="date date-missing">Date not stated</span>';
    return s.date === undefined ? "" : one(s.date, "");
  }

  function cardHead(icon, title, sub, badges) {
    return '<div class="card-head">' +
      '<span class="card-ico">' + icon + "</span>" +
      '<div class="card-tt"><h2>' + esc(title) + "</h2>" + (sub ? '<p class="card-sub">' + sub + "</p>" : "") + "</div>" +
      (badges || "") + "</div>";
  }

  function sectionHtml(s, i, all) {
    var id = "sec-" + i;
    if (s.type === "labs") return labsHtml(s, id);
    if (s.type === "echo" || s.type === "report") return echoHtml(s, id, all);
    if (s.type === "qual") return qualHtml(s, id);
    return notesHtml(s, id);
  }

  function labsHtml(s, id) {
    var rows = Array.isArray(s.rows) ? s.rows : [];
    var abn = rows.filter(function (r) { return r.flag === "High" || r.flag === "Low"; }).length;
    var unclassified = rows.filter(function (r) { return r.flag === null; }).length;
    // Never says "all normal" when some results have no range or status to judge them by.
    var sub = abn ? '<span class="sub-abn">' + abn + " of " + rows.length + " abnormal</span>"
      : !unclassified ? '<span class="sub-ok">All ' + rows.length + " within normal limits</span>"
      : '<span class="sub-ok">No abnormal flags</span><span class="sub-ns"> · ' + unclassified + " not classified (no range)</span>";
    return '<section class="card" id="' + id + '">' +
      cardHead(sectionIcon(s), s.title, sub, datesHtml(s)) +
      '<div class="tbl-wrap"><table class="lab">' +
        '<thead><tr><th>Test</th><th>Result</th><th class="c-ref">Reference</th><th class="c-st">Status</th></tr></thead>' +
        "<tbody>" + rows.map(labRowHtml).join("") + "</tbody>" +
      "</table></div>" +
      (rows.some(function (r) { return r.ref === null || r.unit === null || r.flag === null; })
        ? '<p class="tbl-note">“Not stated”: not given in the report. The app never fills in a missing unit, range or status.</p>'
        : "") +
      "</section>";
  }

  function labRowHtml(r) {
    var f = r.flag;
    var cls = f === "High" ? "is-high" : f === "Low" ? "is-low" : "";
    var pill = f === "High" ? '<span class="pill pill-high">' + I.up + "High</span>"
      : f === "Low" ? '<span class="pill pill-low">' + I.down + "Low</span>"
      : f === "Normal" ? '<span class="pill pill-normal">' + I.ok + "Normal</span>"
      : f === null ? '<span class="pill pill-unknown">Not stated</span>'
      : '<span class="pill pill-unknown">' + esc(f) + "</span>";
    // [null, "34"] is an upper-only range, printed in the report as "< 34" / "Less than 34".
    var ref = !Array.isArray(r.ref) ? '<span class="ns">Not stated</span>'
      : r.ref[0] === null ? "&lt; " + esc(r.ref[1]) : esc(r.ref[0]) + " – " + esc(r.ref[1]);
    return '<tr class="' + cls + '">' +
      '<th scope="row" class="c-test">' + esc(r.test) + "</th>" +
      '<td class="c-res"><span class="val">' + esc(r.result) + '</span> <span class="unit">' + (r.unit === null ? "" : rich(r.unit)) + "</span></td>" +
      '<td class="c-ref">' + ref + "</td>" +
      '<td class="c-st">' + pill + "</td></tr>";
  }

  function echoHtml(s, id, all) {
    var metrics = Array.isArray(s.metrics) ? s.metrics : [];
    // Rule: when the same thing was assessed on several dates, the most recent report applies.
    var newer = s.olderThan && Array.isArray(all) ? all.filter(function (x) { return x.title === s.olderThan; })[0] : null;
    return '<section class="card" id="' + id + '">' +
      cardHead(sectionIcon(s), s.title, "", datesHtml(s)) +
      (newer ? '<p class="older">' + I.alert + "<span>Older than the " + esc(newer.title) + " of " + esc(fmtDate(newer.date)) +
        ". Where they differ, rely on the newer report.</span></p>" : "") +
      (metrics.length ? '<div class="metrics">' + metrics.map(function (m) {
        return '<div class="metric' + (m.emphasis ? " metric-em" : "") + '">' +
          '<span class="m-label">' + esc(m.label) + "</span>" +
          '<span class="m-val">' + esc(m.value) + '<small>' + rich(m.unit) + "</small></span></div>";
      }).join("") + "</div>" : "") +
      listHtml(s.findings) +
      (s.conclusion ? '<div class="conclusion"><span>' + esc(s.conclusionLabel || "Conclusion") + "</span>" + rich(s.conclusion) + "</div>" : "") +
      "</section>";
  }

  var QUAL_STYLE = {
    "Negative": "normal", "Non-reactive": "normal",
    "Positive": "high", "Reactive": "high",
    "Equivocal": "eq"
  };
  function qualHtml(s, id) {
    var rows = Array.isArray(s.rows) ? s.rows : [];
    var pos = rows.filter(function (r) { return QUAL_STYLE[r.result] === "high"; }).length;
    var eq = rows.filter(function (r) { return QUAL_STYLE[r.result] === "eq"; }).length;
    var sub = pos || eq
      ? '<span class="sub-abn">' + [pos ? pos + " of " + rows.length + " positive" : "", eq ? eq + " equivocal" : ""].filter(Boolean).join(", ") + "</span>"
      : '<span class="sub-ok">All ' + rows.length + " negative</span>";
    return '<section class="card" id="' + id + '">' +
      cardHead(sectionIcon(s), s.title, sub, datesHtml(s)) +
      '<div class="tbl-wrap"><table class="lab lab-qual">' +
        '<thead><tr><th>Test</th><th class="c-st">Result</th></tr></thead>' +
        "<tbody>" + rows.map(function (r) {
          var k = QUAL_STYLE[r.result];
          var pill = k === "normal" ? '<span class="pill pill-normal">' + I.ok + esc(r.result) + "</span>"
            : k === "high" ? '<span class="pill pill-high">' + I.up + esc(r.result) + "</span>"
            : k === "eq" ? '<span class="pill pill-eq">' + esc(r.result) + "</span>"
            : '<span class="pill pill-unknown">' + esc(r.result) + "</span>";
          return '<tr class="' + (k === "high" ? "is-high" : "") + '">' +
            '<th scope="row" class="c-test">' + esc(r.test) + "</th>" +
            '<td class="c-st">' + pill + "</td></tr>";
        }).join("") + "</tbody>" +
      "</table></div></section>";
  }

  /** The report's closing conclusion, word for word. Neutral colours: it is the report's wording, not an app verdict. */
  function conclusionHtml(text) {
    return '<section class="card" id="sec-conclusion">' +
      cardHead(I.conclusion, "Conclusion", "", "") +
      '<div class="concl-box">' + rich(text) + "</div>" +
      "</section>";
  }

  function overviewHtml(o) {
    return '<section class="card overview" id="sec-overview">' +
      '<div class="overview-kicker">' + I.heart + esc(o.subtitle) + '</div><h2>' + esc(o.title) + '</h2>' +
      '<p class="overview-note">' + esc(o.notice) + '</p>' +
      o.panels.map(function (s) {
        // A combined drawing has one viewport. Older offline copies can have several
        // figures, all visible. Keep each SVG in a passive image context.
        return '<figure class="overview-figure">' +
          '<button class="overview-zoom" type="button" aria-haspopup="dialog" aria-label="Enlarge ' + esc(s.tab) + ' and view verification notes">' +
          '<img width="' + (s.width || 760) + '" height="' + (s.height || 720) + '" src="data:image/svg+xml;base64,' +
          s.vector + '" alt="' + esc(s.alt) + '">' +
          '<span class="overview-hint" aria-hidden="true">' + I.alert + ' Enlarge and view notes</span></button></figure>';
      }).join("") +
      '<p role="alert" id="copy-warning" hidden>Storage unavailable. Reattach the file next time.</p></section>';
  }

  function wireOverview(dialog, openView, overview) {
    var root = document.getElementById("sec-overview");
    if (!root) return;
    root.querySelectorAll(".overview-zoom").forEach(function (button, index) {
      button.onclick = function () {
        var panel = overview.panels[index];
        var image = button.querySelector("img").cloneNode(false);
        var stage = dialog.querySelector(".film-stage");
        stage.replaceChildren(image);
        // Keep the notes at a readable width, separate from the zoomed drawing.
        stage.insertAdjacentHTML("afterend", '<div class="overview-caption">' +
          '<p class="overview-caution">' + esc(overview.caution) + '</p>' +
          '<p class="overview-source">' + esc(panel.source) + '</p>' +
          '<ul>' + panel.points.map(function (line) { return '<li>' + esc(line) + '</li>'; }).join("") + '</ul></div>');
        openView(panel.tab);
      };
    });
  }

  /* Encrypted film viewer. Only the authenticated patient has references and annotations. */
  var clearStudies = null;
  function arrowSvg(s) {
    if (!s.arrow) return "";
    var a = s.arrow, dx = a[2] - a[0], dy = a[3] - a[1];
    var angle = Math.atan2(dy, dx) * 180 / Math.PI;
    var length = Math.hypot(dx, dy);
    var unit = Math.min(s.crop[2] / 200, length / 15);
    return '<svg aria-hidden="true" class="film-arrow" viewBox="' + s.crop.join(" ") + '">' +
      '<path transform="translate(' + a[2] + ' ' + a[3] + ') rotate(' + angle + ') scale(' + unit + ')" ' +
        'd="M0 0 L-12 -6 L-10 -1.9 H-' + length / unit + ' v3.8 H-10 L-12 6 Z" ' +
        'fill="#ffcf39" stroke="#171b27" stroke-width="1.1" stroke-linejoin="round"/></svg>';
  }

  function studiesHtml(studies, title) {
    var controls = studies.some(function (s) { return s.arrow; })
      ? '<button type="button" class="film-toggle" aria-pressed="true">Hide arrows</button>' : "";
    return '<section class="card film-section" id="sec-imaging">' +
      cardHead(I.image, title, '<span class="ai-warn">AI annotations · Verify on original studies</span>', controls) +
      '<div class="film-grid">' + studies.map(function (s) {
        return '<figure class="film" data-kind="' + esc(s.kind) + '">' +
          '<header><h3>' + esc(s.label) + '</h3>' +
            '<button type="button" class="film-full" disabled>Full ' + (s.kind === "CT" ? "film" : "ECG") + '</button></header>' +
          '<button type="button" class="film-crop" aria-label="Enlarge ' + esc(s.label) + '" disabled>' +
            '<canvas width="' + s.crop[2] + '" height="' + s.crop[3] + '"></canvas>' + arrowSvg(s) + '</button>' +
          '<p class="film-status" role="status">Opening image…</p>' +
          '<figcaption hidden>' + esc(s.note) + '</figcaption></figure>';
      }).join("") + '</div>' +
      '<p class="film-source">Photos supplied for this record. Verify identifiers and dates on the original studies.</p>' +
      '<dialog class="film-dialog" aria-labelledby="film-title">' +
        '<div class="film-bar"><strong id="film-title"></strong>' +
          '<button type="button" data-step="-1" aria-label="Zoom out">−</button>' +
          '<button type="button" data-step="1" aria-label="Zoom in">+</button>' +
          '<button type="button" class="film-close" aria-label="Close viewer" autofocus>×</button></div>' +
        '<div class="film-scroll" tabindex="0"><div class="film-stage"></div></div></dialog></section>';
  }

  // Only the authenticated supplement supplies asset hashes. Never send a key or a record label.
  async function fetchFilm(asset, signal) {
    if (typeof asset !== "string" || !assetFormat.test(asset)) throw new Error("Invalid asset");
    var response = await fetch("data/media/" + asset + ".bin", {
      mode: "same-origin", credentials: "omit", cache: "no-store", redirect: "error",
      referrerPolicy: "no-referrer", signal: signal
    });
    if (!response.ok || Number(response.headers.get("Content-Length")) > 8000000) throw new Error("Image unavailable");
    var bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length <= 28 || bytes.length > 8000000) throw new Error("Unexpected size");
    var hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    var hex = Array.from(hash, function (n) { return n.toString(16).padStart(2, "0"); }).join("");
    if (hex !== asset) throw new Error("Unexpected image");
    return bytes;
  }

  async function readFilm(s, key, id, files, signal) {
    var bytes = files ? unpack(files[s.ref]) : await fetchFilm(s.asset, signal);
    var plain = new Uint8Array(await crypto.subtle.decrypt({
      name: "AES-GCM", iv: bytes.subarray(0, 12),
      additionalData: new TextEncoder().encode("preop/v1/" + id + "/film/" + s.ref)
    }, key, bytes.subarray(12)));
    try {
      return await createImageBitmap(new Blob([plain], { type: "image/webp" }));
    } finally {
      plain.fill(0);
    }
  }

  // The same source pixels back both views. The SVG arrow never covers the full film.
  function paintFilm(canvas, bitmap, s, full) {
    var rect = full ? [0, 0].concat(s.size) : s.crop;
    canvas.width = rect[2];
    canvas.height = rect[3];
    var ctx = canvas.getContext("2d");
    ctx.translate(-rect[0], -rect[1]);
    if (s.rotation === 90) {
      ctx.translate(bitmap.height, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.drawImage(bitmap, 0, 0);
  }

  function wireStudies(studies, key, id, files, overview) {
    var section = document.getElementById("sec-imaging");
    var requests = new AbortController();
    var closed = false;
    var bitmaps = [];
    var dialog = section.querySelector("dialog");
    var stage = dialog.querySelector(".film-stage");
    var scroller = dialog.querySelector(".film-scroll");
    var steps = dialog.querySelectorAll("[data-step]");
    var toggle = section.querySelector(".film-toggle");
    var level = 0;
    if (toggle) toggle.onclick = function () {
      var off = section.classList.toggle("arrows-off");
      toggle.setAttribute("aria-pressed", String(!off));
      toggle.textContent = off ? "Show arrows" : "Hide arrows";
    };

    function zoom(next) {
      var x = (scroller.scrollLeft + scroller.clientWidth / 2) / scroller.scrollWidth;
      // Centre zoom on the image itself, excluding any notes below it.
      var height = stage.offsetHeight || 1;
      var y = (scroller.scrollTop + Math.min(scroller.clientHeight, height) / 2) / height;
      level = Math.min(3, Math.max(0, next));
      stage.dataset.zoom = level;
      steps[0].disabled = level === 0;
      steps[1].disabled = level === 3;
      scroller.scrollLeft = x * scroller.scrollWidth - scroller.clientWidth / 2;
      scroller.scrollTop = Math.min(1, y) * stage.offsetHeight - scroller.clientHeight / 2;
    }
    steps.forEach(function (button) {
      button.onclick = function () { zoom(level + Number(button.dataset.step)); };
    });
    dialog.querySelector(".film-close").onclick = function () { dialog.close(); };
    function clearStage() {
      var canvas = stage.querySelector("canvas");
      if (canvas) canvas.width = 0;
      stage.replaceChildren();
      scroller.replaceChildren(stage);
    }
    dialog.onclose = clearStage;
    function showFilm(s, bitmap, full) {
      var canvas = document.createElement("canvas");
      paintFilm(canvas, bitmap, s, full);
      stage.replaceChildren(canvas);
      if (!full) stage.insertAdjacentHTML("beforeend", arrowSvg(s));
      openView(s.label);
    }
    wireOverview(dialog, openView, overview);
    function openView(label) {
      dialog.querySelector("strong").textContent = label;
      stage.dataset.zoom = 0;
      dialog.showModal();
      scroller.scrollTo(0, 0);
      zoom(0);
    }

    clearStudies = function () {
      closed = true;
      requests.abort();
      if (dialog.open) dialog.close();
      clearStage();
      bitmaps.forEach(function (image) { image.close(); });
      section.querySelectorAll("canvas").forEach(function (c) { c.width = 0; });
    };
    section.querySelectorAll(".film").forEach(function (tile, i) {
      var s = studies[i], status = tile.querySelector(".film-status");
      var crop = tile.querySelector(".film-crop"), full = tile.querySelector(".film-full");
      async function load() {
        if (closed) return;
        status.textContent = "Opening image…";
        try {
          var bitmap = await readFilm(s, key, id, files, requests.signal);
          if (closed || !section.isConnected) { bitmap.close(); return; }
          if (bitmap.width !== s.size[s.rotation ? 1 : 0] || bitmap.height !== s.size[s.rotation ? 0 : 1]) {
            bitmap.close();
            throw new Error("Unexpected film dimensions");
          }
          bitmaps.push(bitmap);
          paintFilm(crop.querySelector("canvas"), bitmap, s, false);
          crop.onclick = function () { showFilm(s, bitmap, false); };
          full.onclick = function () { showFilm(s, bitmap, true); };
          crop.disabled = full.disabled = false;
          tile.querySelector("figcaption").hidden = false;
          status.hidden = true;
        } catch (error) {
          if (closed) return;
          status.textContent = "Image unavailable or failed verification. ";
          var retry = document.createElement("button");
          retry.type = "button";
          retry.className = "film-full";
          retry.textContent = "Retry";
          retry.onclick = load;
          status.appendChild(retry);
        }
      }
      load();
    });
  }

  /** CXR and ECG, always last. An empty slot says so; a missing comment is never read as "normal". */
  var IMAGING = [
    { kind: "CXR", name: "Chest X-ray", expert: "radiologist" },
    { kind: "ECG", name: "Electrocardiogram", expert: "ECG expert" }
  ];
  /** A comment on an image is always shown as an AI reading, never as a confirmed report. */
  function aiReadHtml(k, c) {
    return '<figcaption class="img-comment ai-read">' +
      '<div class="ai-head"><span class="ai-tag">' + I.ai + esc(k.kind) + " by AI eyes</span>" +
      '<span class="ai-warn">Not confirmed by a human ' + esc(k.expert) + "</span></div>" +
      (Array.isArray(c)
        ? '<ul class="ai-points">' + c.map(function (t) { return "<li>" + rich(t) + "</li>"; }).join("") + "</ul>"
        : '<p class="ai-text">' + rich(c) + "</p>") +
      "</figcaption>";
  }
  function imagingHtml(p) {
    var list = Array.isArray(p.imaging) ? p.imaging : [];
    // With any image, tiles stack at full width so a landscape ECG stays readable.
    return '<section class="card" id="sec-imaging">' +
      cardHead(I.image, "CXR & ECG", "", "") +
      '<div class="img-grid' + (list.length ? " img-stack" : "") + '">' + IMAGING.map(function (k) {
        var x = list.filter(function (i) { return i && i.kind === k.kind; })[0];
        var head = '<div class="img-head"><span class="img-kind">' + esc(k.kind) + '<small>' + esc(k.name) + "</small></span>" +
          (x ? datesHtml(x) : "") + "</div>";
        if (!x) {
          return '<div class="img-tile img-empty" data-kind="' + esc(k.kind) + '">' + head +
            '<div class="img-ph">' + I.image + "<span>Not available yet</span></div></div>";
        }
        return '<figure class="img-tile" data-kind="' + esc(k.kind) + '">' + head +
          (x.note !== undefined ? '<p class="img-note">' + rich(x.note) + "</p>" : "") +
          '<a class="img-link" href="' + esc(x.image) + '" target="_blank" rel="noopener">' +
            '<img class="img-film" src="' + esc(x.image) + '" alt="' + esc(k.name + ", " + (x.date === null ? "date not stated" : fmtDate(x.date))) + '">' +
            '<span class="img-zoom">Tap to enlarge</span></a>' +
          (x.comment !== null && x.comment !== undefined
            ? aiReadHtml(k, x.comment)
            : '<figcaption class="img-nocomment">No comment added. Read the original.</figcaption>') +
          "</figure>";
      }).join("") + "</div></section>";
  }

  function wireImaging(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll("img.img-film"), function (img) {
      var fail = function () {
        var a = img.parentNode;
        if (a && a.parentNode) a.parentNode.replaceChild(Object.assign(document.createElement("p"), { className: "img-error", textContent: "Image could not be loaded." }), a);
      };
      if (img.complete && img.naturalWidth === 0) fail();
      else img.addEventListener("error", fail, { once: true });
    });
  }

  function notesHtml(s, id) {
    return '<section class="card" id="' + id + '">' +
      cardHead(sectionIcon(s), s.title, "", datesHtml(s)) +
      listHtml(s.items) +
      "</section>";
  }

  function listHtml(items) {
    if (!Array.isArray(items) || !items.length) return "";
    return '<ul class="findings">' + items.map(function (t) { return "<li>" + rich(t) + "</li>"; }).join("") + "</ul>";
  }

  function clinicalHtml(c) {
    var items = Array.isArray(c.items) ? c.items : [];
    return '<section class="card" id="sec-clinical">' +
      cardHead(I.clinical, "Clinical Significance of Findings", "", "") +
      '<div class="crit ' + (c.critical ? "crit-yes" : "crit-no") + '">' + (c.critical ? I.alert : I.shieldOk) + "<strong>" + esc(c.criticalText) + "</strong></div>" +
      '<div class="ci-list">' +
        '<div class="ci ci-headrow" aria-hidden="true"><span>Priority</span><span>Finding</span><span>Clinical note</span></div>' +
        items.map(function (it) {
          var k = String(it.priority).toLowerCase();
          return '<article class="ci ci-' + esc(k) + '">' +
            '<div class="ci-left"><span class="prio prio-' + esc(k) + '">' + esc(it.priority) + "</span></div>" +
            '<div class="ci-mid">' +
              '<h3 class="ci-finding"><span>' + rich(it.finding) + "</span></h3>" +
              (it.detail ? '<p class="ci-detail">' + rich(it.detail) + "</p>" : "") +
            "</div>" +
            '<p class="ci-note">' + rich(it.note) + "</p>" +
            "</article>";
        }).join("") + "</div>" +
      (c.footnote ? '<p class="ci-foot">' + rich(c.footnote) + "</p>" : "") +
      // A table the report did not contain, prepared from the reports above, says so.
      (c.compiled ? '<p class="ci-compiled">Compiled from the reports above; not part of the original reports.</p>' : "") +
      "</section>";
  }

  function wireChips(firstId) {
    var chips = document.getElementById("chips");
    var links = Array.prototype.slice.call(chips.querySelectorAll(".chip"));
    links.forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault(); // keep the #/patient/... route in the address bar
        var el = document.getElementById(a.getAttribute("data-target"));
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.sum-tags a[href^="#sec-"]'), function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var el = document.getElementById(a.getAttribute("href").slice(1));
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    if (!("IntersectionObserver" in window)) return;
    var setActive = function (id) {
      links.forEach(function (a) {
        var on = a.getAttribute("data-target") === id;
        a.classList.toggle("is-active", on);
        if (on && chips.scrollWidth > chips.clientWidth) {
          chips.scrollTo({ left: a.offsetLeft - 16, behavior: "smooth" });
        }
      });
    };
    chipObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id); });
    }, { rootMargin: "-130px 0px -65% 0px" });
    links.forEach(function (a) {
      var el = document.getElementById(a.getAttribute("data-target"));
      if (el) chipObserver.observe(el);
    });
    if (firstId) setActive(firstId);
  }

  function renderNotFound(no) {
    document.title = "Patient not found";
    app.innerHTML =
      '<main class="wrap state">' +
        '<span class="state-ico">' + I.alert + "</span>" +
        "<h1>Patient not found</h1>" +
        "<p>No single record matches patient no. <b>" + esc(no) + "</b>. Nothing is shown to avoid displaying the wrong patient.</p>" +
        '<a class="btn" href="#/">Back to patients</a>' +
      "</main>";
  }

  function renderLoadError() {
    document.title = "Data unavailable";
    app.innerHTML =
      '<main class="wrap state">' +
        '<span class="state-ico">' + I.alert + "</span>" +
        "<h1>Patient data could not be loaded</h1>" +
        "<p>Please reload the page. If this persists, contact the coordinator.</p>" +
        '<button class="btn" id="reload" type="button">Reload</button>' +
      "</main>";
    document.getElementById("reload").addEventListener("click", function () { location.reload(); });
  }

  /** passedFor: the patient whose checks all passed (omitted on other screens). Says only what was checked. */
  function footerHtml(passedFor) {
    var msg = "";
    if (passedFor) {
      var rows = [];
      (passedFor.sections || []).forEach(function (s) { if (s.type === "labs") rows = rows.concat(s.rows); });
      var unchecked = rows.filter(function (r) { return r.ref === null; }).length;
      msg = "Checks passed: " + (unchecked
        ? "every lab flag with a stated reference range matches it (" + unchecked + " result" + (unchecked === 1 ? " has" : "s have") + " no range in the report)"
        : "every lab flag matches its reference range") + "; age matches DOB.";
    }
    return '<footer class="foot wrap">' +
      (msg ? '<p class="foot-ok">' + I.ok + "<span>" + esc(msg) + "</span></p>" : "") +
      "<p>Always confirm against the original report before clinical decisions.</p>" +
      "</footer>";
  }

  /* ---------------- routing ---------------- */

  function goBack() {
    if (state.fromList && history.length > 1) history.back();
    else location.hash = "#/";
  }

  var chipObserver = null;
  function route() {
    if (clearStudies) { clearStudies(); clearStudies = null; }
    if (chipObserver) { chipObserver.disconnect(); chipObserver = null; }
    if (!V || !DATA || !Array.isArray(DATA.patients)) return renderLoadError();
    var m = /^#\/patient\/([^/?#]+)$/.exec(location.hash);
    var box = /^#\/private\/([A-F0-9]{8})$/.exec(location.hash);
    if (embeddedCopy) return renderLocked(embeddedCopy.record.id);
    if (box) return renderLocked(box[1]);
    if (m) {
      var no;
      try { no = decodeURIComponent(m[1]); } catch (e) { no = m[1]; }
      renderPatient(no);
    } else {
      if (location.hash && location.hash !== "#/" && !/^#sec-/.test(location.hash)) {
        history.replaceState(null, "", "#/");
      }
      renderList();
    }
  }

  function start() {
    DATA = window.PREOP || null;
    if (V && DATA) check = V.validateAll(DATA, CHECK_OPTS);
    if (check && check.errors.length && window.console) console.warn("Data check problems:", check.errors);

    var lastHash = location.hash;
    window.addEventListener("hashchange", function () {
      var leavingList = !/^#\/patient\//.test(lastHash);
      var goingToPatient = /^#\/patient\//.test(location.hash);
      if (leavingList && goingToPatient) {
        state.listScroll = window.scrollY;
        state.fromList = true;
      } else if (!goingToPatient) {
        state.fromList = false;
      }
      lastHash = location.hash;
      route();
    });
    route();
  }

  // Patient data is downloaded fresh on every visit (a unique address each time), so a
  // corrected value is never hidden behind a copy the phone saved earlier.
  var localCopy = document.getElementById("private-imaging");
  if (localCopy) {
    embeddedCopy = JSON.parse(localCopy.textContent);
    window.PREOP = { center: "Private offline copy", patients: [] };
    window.PREOP_LOCKED = [embeddedCopy.record];
    start();
    return;
  }
  var lockedScript = document.createElement("script");
  lockedScript.async = false;
  lockedScript.src = "data/locked.js?v=" + Date.now();
  document.head.appendChild(lockedScript);
  var dataScript = document.createElement("script");
  dataScript.async = false;
  dataScript.src = "data/patients.js?v=" + Date.now();
  dataScript.onload = start;
  dataScript.onerror = renderLoadError;
  document.head.appendChild(dataScript);
})();
