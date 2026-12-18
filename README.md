# Pre-operative Patients

A mobile web app for preparing patients before surgery at Ibn Al-Bitar Specialized Center for Cardiac Surgery.
It opens from a link in any phone browser. The first screen shows every patient's photo with their name (in Arabic) underneath, or an avatar when there is no photo.
Tap a patient to see their reports and result tables.

The app is in English; only patient names are in Arabic.

## Accuracy safeguards

Mistakes are not acceptable here, so the app checks itself in three places:

1. **Before publishing:** GitHub Actions runs `scripts/validate.mjs` on every change. If anything fails, the site is **not** updated and the previous version stays online.
2. **In the app:** every patient page runs the same checks again. A record that fails shows a red *"Data check failed — do not rely on this record"* warning, and its card on the patient list is marked.
3. **On screen:** `tests/render-check.cjs` checks report sections, navigation and individual results at phone and desktop widths.

What is checked:
- Each lab's High / Low / Normal label must agree with its result and reference range (limits are inclusive). A mistyped number is caught as soon as it changes the label.
- A range printed with only an upper limit (e.g. "< 34") is entered as `[null, "34"]` and shown as **"< 34"**; the result must then be strictly below it to be Normal.
- If a report prints no unit, reference range or status for a test, the app shows **"Not stated"** rather than guessing one, and never calls such a table "all normal". The page footer says how many results have no range.
- **Most recent date applies.** A test may appear only once per patient: when it was done more than once, enter only the result with the latest date (the check refuses duplicates). An older report that overlaps a newer one, such as a catheterization done before the latest echo, carries the note *"Where they differ, rely on the newer report."*
- Yes/no results such as virology must be spelled exactly (Negative, Positive, Non-reactive, Reactive, Equivocal).
- Age must match the date of birth.
- Dates must be real dates (2026-02-30 is refused) and not in the future.
- Patient numbers and barcodes must be unique, and a link opens one exact patient or nobody at all.
- The displayed name must be Arabic script.
- A photo must exist if one is listed.

Patient data is downloaded fresh every time the app opens, so a phone never shows an outdated copy after a correction.

Results are stored as text (`"7.80"`, `"12.0"`) so they appear exactly as printed in the report. Dates are shown as `03 Dec 2026` so they cannot be confused with the US format.

## Private patient cards

Open the **Private patient** card matching the public record label. Paste the access key into **Access key**. Records with attached imaging open automatically when the key is complete. **Open record** also works. Use **Lock record** when done. Switching tabs or leaving the page also locks the view. Public search can find only the label of a locked record.

Only the encrypted entry goes in `data/locked.js`. Keep the key, original JSON, and source documents outside Git, URLs and CI. This protection applies only to locked entries. The existing records in `data/patients.js` are public. Anyone with the key can open its record, including copies in Git history.

For maintenance, validate the patient together with the current roster locally before encryption. Each entry has a random eight-character uppercase hex ID, a fresh 12-byte IV (base64) and AES-256-GCM ciphertext followed by the 16-byte authentication tag (together in base64). The plaintext is one UTF-8 JSON patient. The additional authenticated data is UTF-8 `preop/v1/<id>`. Use a random 32-byte key encoded as unpadded base64url. CI checks envelope structure only. The browser authenticates the ciphertext and checks the decrypted record against the public roster before showing it.

### Imaging on the record page

For records with a hosted bundle, the complete illustration opens directly below the identifiers. Tap the drawing to see the full view, then use **+** and **−** to inspect details. Scroll below the enlarged drawing for the verification note, source dates and explanatory points. The studies at the end open automatically. The second navigation chip jumps straight to them. Use **Retry** on an unavailable image. The diagrams summarize reports. Check the original studies before clinical decisions.

The optional `bundle` in a locked entry contains only an IV and ciphertext. The decrypted supplement includes the illustrations, captions, geometry, and a SHA-256 digest (`asset`) for each encrypted study. After authentication the browser retrieves `data/media/<digest>.bin` from the same origin without credentials. It verifies the digest, authentication tag and dimensions before showing a study. Locking cancels outstanding requests and releases decoded images. No key, decrypted content or local file is uploaded by the viewer.

Before publishing any authorized attachment, permanently mask identifying labels in the display copy, remove personal metadata and check the entire image. Never commit original files, offline HTML, keys or unencrypted patient details. Anyone can copy published ciphertext from Git history and anyone with its key can read it.

Use AES-256-GCM with a fresh random 12-byte IV for every message. The supplement's additional authenticated data is UTF-8 `preop/v1/<id>/imaging/<record IV in base64>`. Each film uses `preop/v1/<id>/film/<random 32-character hex ref>`. Store the IV, ciphertext and 16-byte tag in that order as raw bytes for hosted films or as a single base64 string for offline copies. All coordinates refer to the upright image. Verify all files locally before publishing. CI can check file structure and hashes without the key. A new chart revision needs a freshly verified supplement.

### Offline copies

An existing protected HTML copy still works offline as a snapshot. Only records without a hosted bundle offer **Add imaging from device** on the website. The viewer reads only the JSON block in a selected file. On trusted devices **Remember the encrypted copy on this device** saves its encrypted payload. **Forget saved copy** removes it.

## Adding a patient

1. Optional: put the photo in `photos/`, named after the patient number, e.g. `photos/333859.jpg` (square, under 300 KB).
   Optional phone numbers: `contacts: [{ label: "Patient", phone: "07701234567" }]`. Each phone is 11 digits starting 07, with no spaces (the check refuses a missing or extra digit). It is shown under the patient's details as *0770 123 4567*, and tapping it calls the number. The repository is public, so anything added here can be seen on GitHub.
2. Copy an existing patient block in `data/patients.js` and replace every value with the new report's values, word for word.
   Section types: `echo`, `report` (written report, e.g. catheterization), `labs`, `qual` (yes/no results), `notes`. A report can include a `conclusion` and a `clinical` table. The optional `summary` field is retained in the source data and omitted from the profile, navigation and printout.
   Every patient gets a **clinical-significance table** at the end. If the report has none, compile one from the reports (findings and dates as written, nothing added) and set `compiled: true`: the table then says *"Compiled from the reports above; not part of the original reports."*
   **CXR & ECG** are the final section for public entries. Put the image in `imaging/`, turned upright (e.g. `imaging/333859-cxr-2026-12-03.jpg`, `imaging/333859-ecg-2026-12-05.jpg`), and add `{ kind, date, image, comment }`. Write a short comment only when the image can be read with confidence; otherwise `comment: null`, which shows *"No comment added. Read the original."* A comment can be text or a list of points; it is always shown under a violet *"ECG by AI eyes"* (or *"CXR by AI eyes"*) label with *"Not confirmed by a human ECG expert"* (or *radiologist*). An optional `note` is shown under the date (e.g. where the date came from). If no reliable date is known, use `date: null` (shown as *"Date not stated"*); a note saying why is then required. Only the most recent CXR and ECG are kept. Once a patient has an image, the slots stack at full width so a landscape ECG stays readable.
   Use `null` for a unit or reference range the report does not give, and `dates: [{ label: "Sample", date: … }, { label: "Reported", date: … }]` when a section has more than one date.
3. Check locally (optional): `node scripts/validate.mjs`
4. Commit to `main`. The workflow checks the data and publishes the site.

## One-time GitHub Pages setup

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. Merge to `main` (or open **Actions → Check data and publish → Run workflow**).
3. The site will be at `https://blsmohamme972-lab.github.io/Dr.Rafid-Hospital-patents-/`

> **Privacy:** a GitHub Pages site can be opened by anyone who has the link, even when the repository is private (GitHub Pages for private repositories needs a paid GitHub plan). The pages ask search engines not to index them, but this is not access control. Share the link only with the care team.

## Local preview

```sh
python3 -m http.server 8000      # then open http://localhost:8000
node scripts/validate.mjs        # data checks
node --test tests/validate.test.mjs
node tests/render-check.cjs      # needs Playwright + Chromium
```

## Structure

| Path | Contents |
| --- | --- |
| `index.html` | App shell |
| `TODO.md` | Internal todo list (not published, never shown in the app) |
| `data/patients.js` | All patient records |
| `photos/` | Patient photos (optional) |
| `imaging/` | CXR and ECG images, shown at the end of each patient page |
| `js/app.js` | Screens and navigation |
| `js/validate.js` | Data checks, shared by the app and the publishing workflow |
| `css/styles.css` | Design |
| `assets/` | Icons and self-hosted fonts (Inter, IBM Plex Sans Arabic, both under the SIL Open Font License) |

The app makes no requests to outside servers: fonts and icons are served from the repository.

**Text size** scales with the viewport from 9 to 16 px for body text and tables. Adjust `clamp(9px, 2.3vw, 16px)` near the top of `css/styles.css` to change this scale.

**Highlights** follow the report's existing emphasis and labels across all patient profiles. Yellow marks emphasized text and measurements, Important findings and Equivocal results. Red marks Critical findings and High, Low, Positive or Reactive results. The original labels and values remain visible.
