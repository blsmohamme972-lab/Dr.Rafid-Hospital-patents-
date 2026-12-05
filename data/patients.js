/*
 * PATIENT RECORDS
 * ---------------
 * Every value below is copied word-for-word from the patient's source report.
 * Do not round, re-word or "correct" anything: if the report says 7.80 %, write "7.80".
 *
 * Rules (enforced by scripts/validate.mjs and again inside the app):
 *  - Dates are ISO "YYYY-MM-DD". Use null when the report says "Date not stated".
 *  - Lab results and reference limits are strings, exactly as printed ("12.0", not 12).
 *  - Each lab "flag" (High / Low / Normal) must match its value against its reference range.
 *    A range printed only as "< 34" is written [null, "34"] (shown "< 34"; Normal only below 34).
 *  - "age" must match "dob" on the date of the most recent dated section (or "ageAsOf").
 *  - "photo" is optional: a file in photos/ (e.g. "photos/333859.jpg"), or "" for the avatar.
 *  - "contacts" is optional: [{ label: "Patient", phone: "07701234567" }]. Phone = 11 digits starting 07,
 *    no spaces (shown as 0770 123 4567; tapping it calls the number).
 *  - If the report prints no unit, reference range or status, write null: the app shows "Not stated".
 *    Never fill one in from memory.
 *  - A test done more than once: enter only the result with the most recent date.
 *  - CXR / ECG images go in imaging/ (name: <patientNo>-cxr-<date>.jpg or <patientNo>-ecg-<date>.jpg),
 *    turned upright, and in "imaging" at the end.
 *    Add a short comment only when the image can be read with confidence; otherwise comment: null.
 *    A comment is text or a list of points; the app always shows it under "<CXR|ECG> by AI eyes"
 *    with "Not confirmed by a human radiologist / ECG expert".
 *    Optional "note": short text shown under the date (e.g. where the date came from).
 *    If no reliable date is known, date: null ("Date not stated") with a note saying why.
 *  - Every patient gets a clinical-significance table at the end. If the report has none,
 *    compile one from the reports (findings and dates as written) and set compiled: true.
 *    An older report that overlaps a newer one gets olderThan: "<newer section title>".
 *  - **double asterisks** mark text that is bold in the report.
 */
window.PREOP = {
  center: "Ibn Al-Bitar Specialized Center for Cardiac Surgery",

  patients: [
    {
      patientNo: "333859",
      barcode: "408299",
      nameAr: "خالد هاشم نعمة",
      nameEn: "Khaled Hashem Naama",
      sex: "Male",
      age: 54,
      dob: "1972-01-01",
      photo: "photos/333859.jpg",
      // Coagulation and lipid reports of 5 Dec 2026 added on 2026-12-05, both confirmed as his by the care team.
      // The coagulation report (barcode 167354, lab patient no. 90116) prints MALE, 45, born 1.01.1981 and
      // the name خالد هاشم نعمه حاجم; the care team confirmed age 54 (born 1972) and the name as shown.
      // The lipid sheet (barcode 408477) carries no name.
      source: "Pre-operative Summary — DOC-20261205-WA0041; original coagulation and lipid reports (5 Dec 2026)",

      summary:
        "IHD with mild LV dysfunction (EF 48%). Abnormal labs: high glucose (212) and HbA1c (7.8%), " +
        "high ALP (207), mildly high Hb and RBC, neutrophilia with lymphopenia, high PT (15.3 sec; INR 1.2). " +
        "Other results within normal limits.",

      sections: [
        {
          type: "echo",
          title: "Echocardiography",
          date: "2026-12-03",
          metrics: [
            { label: "EF", value: "48", unit: "%", emphasis: true },
            { label: "LVDD", value: "55", unit: "mm" },
            { label: "Septum", value: "11", unit: "mm" },
            { label: "LA", value: "36", unit: "mm" }
          ],
          findings: [
            "Normal LV internal dimensions, mild LVH",
            "Basal inferoseptal, mid and basal inferior wall hypokinesia",
            "**Mild LV systolic dysfunction**; grade 1 LV diastolic dysfunction",
            "Normal LA size",
            "Mild MR, trace AR, trace TR",
            "Normal RV size and function, normal RA size",
            "No pericardial effusion"
          ],
          conclusion: "IHD, mild LV dysfunction."
        },
        {
          type: "labs",
          title: "CBC + ESR",
          date: "2026-12-03",
          rows: [
            { test: "Hb",          result: "16.2", unit: "g/dL",    ref: ["12.0", "16.0"], flag: "High" },
            { test: "HCT",         result: "45.5", unit: "%",       ref: ["38", "52"],     flag: "Normal" },
            { test: "RBC",         result: "5.34", unit: "×10⁶/µL", ref: ["4.06", "5.30"], flag: "High" },
            { test: "WBC",         result: "6.7",  unit: "×10³/µL", ref: ["3.7", "11.0"],  flag: "Normal" },
            { test: "Neutrophils", result: "78.2", unit: "%",       ref: ["39.3", "73.7"], flag: "High" },
            { test: "Lymphocytes", result: "14.4", unit: "%",       ref: ["18", "45.3"],   flag: "Low" },
            { test: "PLT",         result: "210",  unit: "×10³/µL", ref: ["155", "450"],   flag: "Normal" },
            { test: "MCV",         result: "85.2", unit: "fL",      ref: ["76", "96"],     flag: "Normal" },
            { test: "ESR",         result: "20",   unit: "mm/hr",   ref: ["0", "20"],      flag: "Normal" }
          ]
        },
        {
          type: "labs",
          title: "Coagulation",
          date: "2026-12-05",
          rows: [
            { test: "APTT",       result: "28.2",  unit: null,    ref: ["23", "35"],    flag: "Normal" },
            // The report prints fibrinogen ranges by age; ">18 year 180-420" applies.
            { test: "Fibrinogen", result: "328.4", unit: "mg/dl", ref: ["180", "420"],  flag: "Normal" },
            { test: "PT",         result: "15.3",  unit: "sec",   ref: ["9.5", "14.5"], flag: "High" },
            { test: "INR",        result: "1.2",   unit: null,    ref: [null, "1.3"],   flag: "Normal" }
          ]
        },
        {
          type: "labs",
          title: "Biochemistry",
          date: "2026-12-03",
          rows: [
            { test: "Glucose",              result: "212",   unit: "mg/dL",  ref: ["75", "120"],  flag: "High" },
            { test: "Urea",                 result: "28.5",  unit: "mg/dL",  ref: ["15", "45"],   flag: "Normal" },
            { test: "Creatinine",           result: "0.96",  unit: "mg/dL",  ref: ["0.6", "1.2"], flag: "Normal" },
            { test: "Potassium (K)",        result: "3.89",  unit: "mmol/L", ref: ["3.5", "5.5"], flag: "Normal" },
            { test: "Sodium (Na)",          result: "137.7", unit: "mmol/L", ref: ["135", "145"], flag: "Normal" },
            { test: "ALT",                  result: "23.5",  unit: "U/L",    ref: ["0", "41"],    flag: "Normal" },
            { test: "AST",                  result: "22.3",  unit: "U/L",    ref: ["0", "38"],    flag: "Normal" },
            { test: "Direct bilirubin",     result: "0.25",  unit: "mg/dL",  ref: ["0", "0.25"],  flag: "Normal" },
            { test: "Alkaline phosphatase", result: "207",   unit: "U/L",    ref: ["40", "130"],  flag: "High" },
            { test: "Phosphorus",           result: "2.7",   unit: "mg/dL",  ref: ["2.4", "5.1"], flag: "Normal" }
          ]
        },
        {
          type: "labs",
          title: "Lipid Profile",
          date: "2026-12-05",
          rows: [
            { test: "Total cholesterol (TC)",  result: "135",   unit: "mg/dL", ref: ["0", "200"], flag: "Normal" },
            { test: "Triglycerides (TG)",      result: "94.09", unit: "mg/dL", ref: ["0", "150"], flag: "Normal" },
            { test: "LDL cholesterol (LDL-C)", result: "28",    unit: "mg/dL", ref: ["0", "130"], flag: "Normal" }
          ]
        },
        {
          type: "labs",
          title: "HbA1c",
          date: "2026-11-17",
          rows: [
            { test: "HbA1c", result: "7.80", unit: "%", ref: ["4", "6"], flag: "High" }
          ]
        },
        {
          type: "notes",
          icon: "wave",
          title: "Carotid Doppler",
          date: "2026-09-29",
          items: [
            "Both common and internal carotid arteries: normal diameter with increased intimal medial thickness; normal velocity and waveform",
            "Both external carotid arteries normal",
            "Visualized vertebral arteries normal"
          ]
        },
        {
          type: "notes",
          icon: "wave",
          title: "Lower Limbs Doppler",
          date: null,
          items: [
            "Severe bilateral atherosclerotic changes with calcified plaques, **no significant stenosis**",
            "CFA, SFA, popliteal, ATA and PT arteries patent, triphasic flow",
            "Deep veins patent, no DVT",
            "Superficial veins normal, no varicosity"
          ]
        },
        {
          type: "notes",
          icon: "scan",
          title: "Abdominal Ultrasound",
          date: "2026-09-29",
          items: [
            "Suboptimal exam due to severe gaseous abdomen",
            "Liver, gallbladder, spleen and both kidneys normal",
            "Pancreas obscured by gases",
            "Prostate normal size; no ascites or effusion"
          ]
        }
      ],

      clinical: {
        critical: false,
        criticalText: "No critical (panic) values identified.",
        items: [
          {
            priority: "Important",
            finding: "Hyperglycemia",
            detail: "Glucose 212 mg/dL; HbA1c 7.8%",
            note: "Suboptimally controlled diabetes; increased peri-operative infection and wound-healing risk. Glycemic control to be optimized before surgery."
          },
          {
            priority: "Important",
            finding: "Mild LV systolic dysfunction",
            detail: "EF 48%",
            note: "Inferior and inferoseptal hypokinesia, consistent with known IHD."
          },
          {
            priority: "Noteworthy",
            finding: "Elevated ALP",
            detail: "207 U/L",
            note: "Isolated rise; ALT, AST and bilirubin within normal limits."
          },
          {
            priority: "Noteworthy",
            finding: "High PT: 15.3 sec",
            detail: "Coagulation 5 Dec 2026 (range 9.5–14.5)",
            note: "INR 1.2 (< 1.3), APTT 28.2 and fibrinogen 328.4 within range."
          },
          {
            priority: "Noteworthy",
            finding: "Peripheral atherosclerosis",
            detail: "",
            note: "Severe bilateral lower-limb atherosclerosis without significant stenosis; relevant to planning of femoral access."
          },
          {
            priority: "Minor",
            finding: "Hb 16.2 g/dL; RBC 5.34",
            detail: "",
            note: "Marginally above upper limit; not clinically significant."
          },
          {
            priority: "Minor",
            finding: "Neutrophilia / lymphopenia",
            detail: "",
            note: "Total WBC normal (6.7); not clinically significant."
          },
          {
            priority: "Minor",
            finding: "Age differs between reports",
            detail: "54 (born 1972) on the pre-operative summary; 45 (born 1981) on the coagulation report of 5 Dec 2026",
            note: "54 is used here, as confirmed by the care team."
          }
        ],
        footnote: "Renal function, electrolytes (K, Na) and platelet count are within normal limits. Lipid profile (5 Dec 2026) within range."
      },

      // Shown at the end of the page. comment: null = no comment added (phone photo of the film:
      // too angled and reflective to read reliably). Read the original film.
      imaging: [
        { kind: "CXR", date: "2026-12-03", image: "imaging/333859-cxr-2026-12-03.jpg", comment: null },
        {
          kind: "ECG", date: "2026-12-05", image: "imaging/333859-ecg-2026-12-05.jpg",
          // Points read by AI from the photo: the machine's printed interpretation and measurements, word for word.
          comment: [
            "Normal sinus rhythm",
            "Left ventricular hypertrophy with repolarization abnormality (Sokolow-Lyon)",
            "Cannot rule out Inferior infarct, age undetermined",
            "Abnormal ECG",
            "Vent. rate 81 BPM · PR 148 ms · QRS 100 ms · QT/QTc 390/453 ms"
          ],
          note: "Date and time as handwritten on the ECG (05 Dec 2026, 3:30 PM). The machine clock prints 03/09/2018."
        }
      ]
    },

    {
      patientNo: "333824",
      barcode: "408264",
      nameAr: "زينة جمال حسان",
      nameEn: "Zeina Jamal Hassan",
      sex: "Female",
      age: 20,
      dob: "2006-01-01",
      photo: "",
      // Phone numbers from a handwritten note (5 Dec 2026), confirmed by the care team.
      contacts: [
        { label: "Patient", phone: "07704077903" },
        { label: "Family contact", phone: "07733443744" }
      ],
      // Entered from the original papers (photographed), not from a typed summary.
      source: "Original reports: echocardiography, cardiac catheterization, laboratory, abdominal ultrasound",

      sections: [
        {
          type: "echo",
          title: "Echocardiography",
          date: "2026-12-03",
          // The report's measurement boxes (EF, LVDD, septum, LA, PA pressure, aortic ring) are blank.
          findings: [
            "Situs solitus, levocardia",
            "Normal systemic and pulmonary venous drainage",
            "Normally related great arteries",
            "Dilated right side of the heart",
            "Intact IAS",
            "**Small restrictive VSD**",
            "**Severe RVOTO**",
            "No PH",
            "No PDA",
            "No CoA",
            "Normal pericardium",
            "No pericardial effusion"
          ],
          conclusion: "Small restrictive VSD, severe RVOTO."
        },
        {
          type: "report",
          icon: "heart",
          title: "Cardiac Catheterization",
          date: "2026-10-12",
          // Rule: when the same thing was assessed on several dates, the most recent report applies.
          olderThan: "Echocardiography",
          findings: [
            "Moderate size SA-VSD, severe RVOTO",
            "LV angio: moderate size SA-VSD",
            "Aortogram: left aortic arch, mild AR, RCC prolapsed, normal coronaries origin and flow",
            "RV hemodynamic & angio: severe RVOTO",
            "Right SVC",
            "Pressures (mmHg): RV 130 / 0 / 15 · PA 25 / 16 / 19 · LV 130 / 0 / 15 · A AO 130 / 67 / 80"
          ],
          conclusionLabel: "Recommendations",
          conclusion: "Moderate size SA-VSD, severe RVOTO … for surgery."
        },
        {
          type: "labs",
          title: "CBC + ESR",
          date: "2026-12-03",
          rows: [
            { test: "ESR",                  result: "14",   unit: "mm/hr",   ref: ["0", "20"],       flag: "Normal" },
            { test: "HCT (Haematocrit)",    result: "38.4", unit: "%",       ref: ["38", "52"],      flag: "Normal" },
            { test: "HGB (Hemoglobin)",     result: "13.3", unit: "g/dL",    ref: ["12.0", "16.0"],  flag: "Normal" },
            { test: "MCV",                  result: "86.3", unit: "fL",      ref: ["76", "96"],      flag: "Normal" },
            { test: "MCH",                  result: "29.9", unit: "pg",      ref: ["26", "32"],      flag: "Normal" },
            { test: "MCHC",                 result: "34.6", unit: "g/dL",    ref: ["32", "36"],      flag: "Normal" },
            { test: "RDW-SD",               result: "41.6", unit: "fL",      ref: ["37", "54"],      flag: "Normal" },
            { test: "RDW-CV",               result: "12.8", unit: "%",       ref: ["11.5", "14.5"],  flag: "Normal" },
            { test: "WBC (Leukocyte)",      result: "7.8",  unit: "×10³/µL", ref: ["3.70", "11.00"], flag: "Normal" },
            { test: "NEU%",                 result: "55.7", unit: "%",       ref: ["39.3", "73.7"],  flag: "Normal" },
            { test: "NEU#",                 result: "4.3",  unit: "×10³/µL", ref: ["1.63", "6.96"],  flag: "Normal" },
            { test: "LYM%",                 result: "35.4", unit: "%",       ref: ["18", "45.3"],    flag: "Normal" },
            { test: "LYM#",                 result: "2.8",  unit: "×10³/µL", ref: ["1.09", "2.99"],  flag: "Normal" },
            { test: "PLT (Platelet Count)", result: "180",  unit: "×10³/µL", ref: ["155", "450"],    flag: "Normal" },
            { test: "MPV",                  result: "10.6", unit: "fL",      ref: ["6.9", "10.6"],   flag: "Normal" },
            { test: "PDW",                  result: "13.8", unit: "fL",      ref: ["9", "17"],       flag: "Normal" },
            { test: "PCT",                  result: "0.19", unit: "%",       ref: ["0.17", "0.35"],  flag: "Normal" },
            { test: "RBC (Erythrocytes)",   result: "4.45", unit: "×10⁶/µL", ref: ["4.06", "5.30"],  flag: "Normal" },
            { test: "P-LCR",                result: "30.0", unit: "%",       ref: ["13", "43"],      flag: "Normal" },
            { test: "MXD#",                 result: "0.7",  unit: null,      ref: null,              flag: null },
            { test: "MXD%",                 result: "8.9",  unit: null,      ref: ["1", "20"],       flag: "Normal" }
          ]
        },
        {
          type: "labs",
          title: "Biochemistry",
          date: "2026-12-03",
          // The analyser printout gives results only: no unit, range or status (null = "Not stated").
          // Alkaline phosphatase comes from a separate report that does give them.
          rows: [
            { test: "Urea",                    result: "24.3", unit: null,  ref: null,          flag: null },
            { test: "ALT",                     result: "13.9", unit: null,  ref: null,          flag: null },
            { test: "AST",                     result: "22.3", unit: null,  ref: null,          flag: null },
            { test: "Direct bilirubin (DBIL)", result: "0.07", unit: null,  ref: null,          flag: null },
            { test: "Creatinine (CRE-E)",      result: "0.68", unit: null,  ref: null,          flag: null },
            { test: "Alkaline phosphatase",    result: "73",   unit: "U/L", ref: ["35", "105"], flag: "Normal" }
          ]
        },
        {
          type: "qual",
          icon: "virus",
          title: "Virology",
          dates: [
            { label: "Sample", date: "2026-12-03" },
            { label: "Reported", date: "2026-12-05" }
          ],
          rows: [
            { test: "HIV Ab", result: "Negative" },
            { test: "HBsAg",  result: "Negative" },
            { test: "HCV Ab", result: "Negative" }
          ]
        },
        {
          type: "notes",
          icon: "scan",
          title: "Abdominal Ultrasound",
          date: "2026-12-03",
          items: [
            "**Liver:** normal size, homogeneous echotexture, no focal mass is seen, normal IHBD, normal hepatic and portal venous system",
            "**Gallbladder:** normal size and wall thickness, no stone, normal CBD",
            "**Spleen:** normal size, normal homogeneous texture, no focal mass is seen",
            "**Pancreas:** obscured by gases",
            "**Right kidney:** normal size and position, normal parenchymal thickness, normal echogenicity, normal CMD, normal PCS, no stone, no focal lesion",
            "**Left kidney:** normal size and position, normal parenchymal thickness, normal echogenicity, normal CMD, normal PCS, no stone, no focal lesion",
            "**Urinary bladder:** partially filled",
            "No ascites or effusion",
            "Severe gaseous abdomen"
          ]
        }
      ],

      // Her reports contain no clinical-significance table: this one is compiled from them (compiled: true).
      clinical: {
        compiled: true,
        critical: false,
        criticalText: "No critical (panic) values identified among results with reference ranges.",
        items: [
          {
            priority: "Important",
            finding: "Severe RVOTO",
            detail: "Echo 03 Dec 2026; cath 12 Oct 2026",
            note: "Cath recommendation: for surgery."
          },
          {
            priority: "Important",
            finding: "Small restrictive VSD",
            detail: "Echo 03 Dec 2026",
            note: "The older cath (12 Oct 2026) reported a moderate-size SA-VSD; the newer echo applies."
          },
          {
            priority: "Noteworthy",
            finding: "Mild AR, RCC prolapsed",
            detail: "Aortogram, 12 Oct 2026",
            note: "Coronary origin and flow normal."
          },
          {
            priority: "Noteworthy",
            finding: "Dilated right side of the heart",
            detail: "Echo 03 Dec 2026",
            note: "No PH, no PDA, no CoA."
          },
          {
            priority: "Minor",
            finding: "Pending results: RBS, T3, T4, TSH",
            detail: "",
            note: "Requested by the doctor; no results in the reports received."
          }
        ],
        footnote: "All results with a reference range (CBC, ALP) are within it. Urea, creatinine, ALT, AST, direct bilirubin and MXD# are printed without ranges. Virology is negative."
      },
      imaging: [
        {
          kind: "CXR", date: null, image: "imaging/333824-cxr-undated.jpg", comment: null,
          // Film label: IBN AL-BITAR HOSPITAL, Patient's Name: ZENA, Study Date: 05/01/2005, Study Time: 7:42.
          note: "The film prints Study Date 05/01/2005, which cannot be right (it is before the date of birth). Correct date not received."
        },
        {
          kind: "ECG", date: "2026-12-05", image: "imaging/333824-ecg-2026-12-05.jpg",
          // Points read by AI from the photo: the machine's printed interpretation and measurements, word for word
          // (no units are printed). QT 337 is partly cut off on the photo; it agrees with QTc 431 at rate 98 (Bazett).
          comment: [
            "Age not entered, assumed to be 50 years old for purpose of ECG interpretation — **actual age: 20 years**",
            "Sinus tachycardia — rate> 99",
            "Ventricular premature complex — V complex w/ short R-R interval",
            "Probable right ventricular hypertrophy — prominent R or R' w/ RAD or RAE",
            "ST elevation, consider lateral injury — ST >0.10mV, I aVL V5 V6",
            "Baseline wander in lead(s) V1,V2,V4,V5,V6",
            "ABNORMAL ECG",
            "Rate 98 · PR 167 · QRSD 97 · QT 337 · QTc 431"
          ],
          note: "Date as handwritten on the ECG (05 Dec 2026)."
        }
      ]
    },

    {
      // Patient No. and barcode from the newest named report (CBC, 5 Dec 2026).
      patientNo: "334028",
      barcode: "408456",
      nameAr: "قاسم خضير عباس محسن",
      nameEn: "Qasim Khdeir Abbaas Muhsen",
      sex: "Male",
      // Reports differ: 60 / born 1966 (echo x2, ferritin, biochemistry, troponin) and 65 / born 1961
      // (angiogram, CBC 5 Dec). 60 confirmed by the care team on 2026-12-05.
      age: 60,
      dob: "1966-01-01",
      photo: "photos/334028.jpg",
      // Entered from the original papers (photographed). Latest-date rule: the 16 Nov echo, the 28 Nov CBC,
      // the earlier urea / creatinine sheets (16 Nov – 4 Dec) and the 16 Nov K / Na are superseded and not shown.
      source: "Original reports: echocardiography, coronary angiogram, laboratory, carotid and lower-limb Doppler, abdominal ultrasound",

      sections: [
        {
          type: "echo",
          title: "Echocardiography",
          date: "2026-11-22",
          // LVESd and the other boxes (E/e', TR Vmax, SPAP, RVD1, TAPSE, aortic sizes, RA area) are blank.
          metrics: [
            { label: "EF", value: "35", unit: "%", emphasis: true },
            { label: "LVEDd", value: "44", unit: "mm" },
            { label: "IVS", value: "10", unit: "mm" },
            { label: "LA", value: "30", unit: "mm" }
          ],
          findings: [
            "LV: normal internal dimensions, normal wall thickness",
            "anterior, septal and apical wall hypokinesia",
            "modrate LV systolic dysfunction",
            "Grade I diastolic dysfunction",
            "LA: normal size",
            "Mitral valve: normal function, trace MR",
            "Aortic valve: normal function, three cusped valve",
            "Normal RV size and function",
            "normal RA size",
            "tricuspid valve: normal structure and function",
            "No pericardial effusion"
          ],
          conclusion: "Moderate LV systolic dysfunction, normal RV systolic function."
        },
        {
          type: "report",
          icon: "heart",
          title: "Coronary Angiogram",
          date: "2026-09-29",
          // LV-angio / aortogram, LV pressure, LVEDP and Note are blank. The AO pressure unit is cut off in the photo.
          findings: [
            "**LMS:** mid critical Lesion",
            "**LAD:** distal Intermediate ISR",
            "**LCX:** proximal critical Lesion, OM1 proximal critical Lesion",
            "**RCA:** Dominant, proximal critical Lesion, mid Intermediate Lesion",
            "Access Site: RT FEMORAL · LMS-Cath: JL-4 · RCA-Cath: JR 4/6F",
            "AO-Pres: 160-80-120"
          ],
          conclusionLabel: "Recommendation",
          conclusion: "for CABG"
        },
        {
          type: "labs",
          title: "CBC + ESR",
          date: "2026-12-05",
          rows: [
            { test: "ESR",                  result: "25",   unit: "mm/hr",   ref: ["0", "20"],       flag: "High" },
            { test: "HCT (Haematocrit)",    result: "37.4", unit: "%",       ref: ["38", "52"],      flag: "Low" },
            { test: "HGB (Hemoglobin)",     result: "13.0", unit: "g/dL",    ref: ["12.0", "16.0"],  flag: "Normal" },
            { test: "MCV",                  result: "85.0", unit: "fL",      ref: ["76", "96"],      flag: "Normal" },
            { test: "MCH",                  result: "29.5", unit: "pg",      ref: ["26", "32"],      flag: "Normal" },
            { test: "MCHC",                 result: "34.8", unit: "g/dL",    ref: ["32", "36"],      flag: "Normal" },
            { test: "RDW-SD",               result: "41.3", unit: "fL",      ref: ["37", "54"],      flag: "Normal" },
            { test: "RDW-CV",               result: "13.1", unit: "%",       ref: ["11.5", "14.5"],  flag: "Normal" },
            { test: "WBC (Leukocyte)",      result: "6.6",  unit: "×10³/µL", ref: ["3.70", "11.00"], flag: "Normal" },
            { test: "NEU%",                 result: "59.3", unit: "%",       ref: ["39.3", "73.7"],  flag: "Normal" },
            { test: "NEU#",                 result: "3.9",  unit: "×10³/µL", ref: ["1.63", "6.96"],  flag: "Normal" },
            { test: "LYM%",                 result: "30.0", unit: "%",       ref: ["18", "45.3"],    flag: "Normal" },
            { test: "LYM#",                 result: "2.0",  unit: "×10³/µL", ref: ["1.09", "2.99"],  flag: "Normal" },
            { test: "PLT (Platelet Count)", result: "349",  unit: "×10³/µL", ref: ["155", "450"],    flag: "Normal" },
            { test: "MPV",                  result: "8.3",  unit: "fL",      ref: ["6.9", "10.6"],   flag: "Normal" },
            { test: "PDW",                  result: "10.0", unit: "fL",      ref: ["9", "17"],       flag: "Normal" },
            { test: "PCT",                  result: "0.29", unit: "%",       ref: ["0.17", "0.35"],  flag: "Normal" },
            { test: "RBC (Erythrocytes)",   result: "4.40", unit: "×10⁶/µL", ref: ["4.06", "5.30"],  flag: "Normal" },
            { test: "P-LCR",                result: "13.4", unit: "%",       ref: ["13", "43"],      flag: "Normal" },
            { test: "MXD#",                 result: "0.7",  unit: null,      ref: null,              flag: null },
            { test: "MXD%",                 result: "10.7", unit: null,      ref: ["1", "20"],       flag: "Normal" }
          ]
        },
        {
          type: "labs",
          title: "Urea & Creatinine",
          date: "2026-12-05",
          // Barcode 408456, the same sample as the CBC of 5 Dec. Daily results since 28 Nov are older.
          rows: [
            { test: "Urea",               result: "55.7", unit: "mg/dL", ref: ["15", "45"],  flag: "High" },
            { test: "Creatinine (CRE-E)", result: "1.72", unit: "mg/dL", ref: ["0.6", "1.2"], flag: "High" }
          ]
        },
        {
          type: "labs",
          title: "Electrolytes",
          date: "2026-11-28",
          // Barcode 407475, the same sample as the (older) CBC of 28 Nov.
          rows: [
            { test: "Potassium (ISE-K+)", result: "4.61",  unit: "mmol/L", ref: ["3.5", "5.5"], flag: "Normal" },
            { test: "Sodium (ISE-Na+)",   result: "134.7", unit: "mmol/L", ref: ["135", "145"], flag: "Low" }
          ]
        },
        {
          type: "labs",
          title: "Biochemistry",
          date: "2026-11-16",
          // Two printouts of the same sample (barcode 405924). Its urea, K and Na are superseded by newer results.
          rows: [
            { test: "Glucose (GLU)",                   result: "408",  unit: "mg/dL", ref: ["75", "120"],  flag: "High" },
            { test: "Total cholesterol (TC)",          result: "149",  unit: "mg/dL", ref: ["0", "200"],   flag: "Normal" },
            { test: "Total bilirubin (TBIL)",          result: "0.34", unit: "mg/dL", ref: ["0", "1"],     flag: "Normal" },
            { test: "Uric acid (UA)",                  result: "6.38", unit: "mg/dL", ref: ["3.4", "7"],   flag: "Normal" },
            { test: "Phosphorus (P)",                  result: "2.7",  unit: "mg/dL", ref: ["2.4", "5.1"], flag: "Normal" },
            { test: "Alkaline Phosphatase",            result: "71",   unit: "U/L",   ref: ["40", "130"],  flag: "Normal" },
            { test: "Aspartate Transaminase (AST)",    result: "19",   unit: "U/L",   ref: [null, "34"],   flag: "Normal" },
            { test: "Alanine Aminotransferase (ALT)",  result: "22",   unit: "U/L",   ref: ["10", "49"],   flag: "Normal" },
            { test: "Fe (Iron)",                       result: "90",   unit: "ug/dL", ref: ["65", "175"],  flag: "Normal" }
          ]
        },
        {
          type: "labs",
          title: "Ferritin",
          date: "2026-11-29",
          rows: [
            { test: "Ferritin", result: "239.3", unit: "ng/ml", ref: ["30", "400"], flag: "Normal" }
          ]
        },
        {
          type: "labs",
          title: "Troponin-I",
          date: "2026-10-13",
          // Outside laboratory. Normal range printed as "Less than : 0.040".
          rows: [
            { test: "Troponin-I", result: "0.01", unit: "ng/ml", ref: [null, "0.040"], flag: "Normal" }
          ]
        },
        {
          type: "report",
          icon: "scan",
          title: "Carotid Doppler",
          date: "2026-11-16",
          findings: [
            "Both common carotid arteries show normal diameter with increase intimal medial thickness, normal velocity and spectral wave form",
            "Both internal carotid arteries show normal diameter with increase intimal medial thickness, normal velocity and spectral wave form",
            "Normal both external carotid arteries",
            "Normal visualized part of vertebral arteries"
          ],
          conclusion: "normal Doppler study of carotid arteries."
        },
        {
          type: "report",
          icon: "scan",
          title: "Lower-limb Doppler",
          date: null,
          // No date is printed on this report.
          findings: [
            "**Atherosclerotic changes seen bilaterally with increased intimal thickness but** no significant stenosis",
            "Both common femoral, SF, popliteal, ATA and PT arteries are patent, normal flow velocity of triphasic waveform, no stenosis",
            "All deep veins of both limbs are totally patent with full compressibility and phasicity, normal flow pattern, no evidence of thrombosis",
            "Superficial veins: compressible, normal flow, no thrombosis or varicosity, normal bilateral SPJ & SPJ",
            "incidental finding: left side at pop. fossa there is (39x15 mm) fluid containing cyst with intact capsule ...picture of baker cyst",
            "**Right side:** GSV at thigh level measures =6.5 mm · at knee measures =4.5mm · lower leg measures=3.7mm",
            "**Left side:** GSV at thigh level measures =4.5mm · at knee measures =3.7mm · lower leg measures=2.2mm"
          ]
        },
        {
          type: "notes",
          icon: "scan",
          title: "Abdominal Ultrasound",
          date: "2026-11-16",
          items: [
            "**Liver:** normal size, homogeneous echotexture, no focal mass is seen, normal IHBD, normal hepatic and portal venous system",
            "**Gall bladder:** contracted, with 6 mm stone, no signs of acute cholycystitis at time of exam .no normal CBD",
            "**Spleen:** normal size, normal homogeneous texture, no focal mass is seen",
            "**Pancreas:** visible part is normal, others are obscured by gases",
            "**Right kidney** show normal size and position, normal parenchymal thickness, normal echogenicity, normal CMD, normal PCS, no stone, no focal lesion apart from parapelvic simple cyst measures (51x40mm)",
            "**Left kidney** show normal size and position, normal parenchymal thickness, normal echogenicity, normal CMD, normal PCS, no stone, no focal lesion apart from mid pole simple cortical cyst measures (41x30mm)",
            "**Urinary bladder:** partially filled",
            "no ascites or effusion"
          ]
        }
      ],

      // Compiled from the reports above (no clinical-significance table in the reports).
      clinical: {
        compiled: true,
        critical: false,
        criticalText: "No result is marked as a critical (panic) value in the reports.",
        items: [
          {
            priority: "Important",
            finding: "Critical coronary lesions: LMS, LCX, OM1 and RCA",
            detail: "Coronary angiogram, 29 Sep 2026",
            note: "LMS mid, LCX and OM1 proximal, RCA (dominant) proximal critical lesions; RCA mid and LAD distal intermediate (ISR). Recommendation: for CABG."
          },
          {
            priority: "Important",
            finding: "Moderate LV systolic dysfunction, EF 35%",
            detail: "Echo 22 Nov 2026",
            note: "Anterior, septal and apical wall hypokinesia; grade I diastolic dysfunction; normal RV systolic function."
          },
          {
            priority: "Important",
            finding: "High glucose: 408 mg/dL",
            detail: "16 Nov 2026 (range 75–120)",
            note: "No later glucose and no HbA1c in the reports received."
          },
          {
            priority: "Important",
            finding: "High urea 55.7 and creatinine 1.72 mg/dL",
            detail: "5 Dec 2026",
            note: "Creatinine was 2.05 mg/dL on 28 Nov 2026."
          },
          {
            priority: "Noteworthy",
            finding: "Low sodium: 134.7 mmol/L",
            detail: "28 Nov 2026 (range 135–145)",
            note: "Potassium 4.61 mmol/L, within range."
          },
          {
            priority: "Noteworthy",
            finding: "Low HCT 37.4%, high ESR 25 mm/hr",
            detail: "CBC 5 Dec 2026",
            note: "Hemoglobin 13.0 g/dL is within range."
          },
          {
            priority: "Noteworthy",
            finding: "Great saphenous vein (GSV) sizes",
            detail: "Lower-limb Doppler (date not stated)",
            note: "Right 6.5 / 4.5 / 3.7 mm, left 4.5 / 3.7 / 2.2 mm (thigh / knee / lower leg). Deep veins patent, no thrombosis; no significant arterial stenosis."
          },
          {
            priority: "Minor",
            finding: "Gallbladder stone 6 mm; simple renal cysts",
            detail: "Abdominal ultrasound, 16 Nov 2026",
            note: "No signs of acute cholecystitis at time of exam. Right parapelvic cyst 51x40 mm, left cortical cyst 41x30 mm."
          },
          {
            priority: "Minor",
            finding: "Left Baker cyst, 39x15 mm",
            detail: "Lower-limb Doppler (date not stated)",
            note: "Incidental finding."
          },
          {
            priority: "Minor",
            finding: "Increased carotid intimal medial thickness",
            detail: "Carotid Doppler, 16 Nov 2026",
            note: "Conclusion: normal Doppler study of carotid arteries."
          }
        ],
        footnote: "Within range: CBC apart from HCT and ESR; potassium; cholesterol, bilirubin, uric acid, phosphorus, ALP, AST, ALT and iron; ferritin; troponin-I (13 Oct 2026). MXD# is printed without a range."
      }
    }
  ]
};
