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
 *  - "age" must match "dob" on the date of the most recent dated section (or "ageAsOf").
 *  - "photo" is optional: a file in photos/ (e.g. "photos/333859.jpg"), or "" for the avatar.
 *  - If the report prints no unit or reference range, write null: the app shows "Not stated".
 *    Never fill one in from memory.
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
      source: "Pre-operative Summary — DOC-20261205-WA0041",

      summary:
        "IHD with mild LV dysfunction (EF 48%). Abnormal labs: high glucose (212) and HbA1c (7.8%), " +
        "high ALP (207), mildly high Hb and RBC, neutrophilia with lymphopenia. " +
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
          }
        ],
        footnote: "Renal function, electrolytes (K, Na) and platelet count are within normal limits."
      }
    },

    {
      patientNo: "333824",
      barcode: "408264",
      nameAr: "زينة جمال حسن",
      nameEn: "Zeina Jamal Hassan",
      sex: "Female",
      age: 20,
      dob: "2006-01-01",
      photo: "",
      source: "Pre-operative Summary — DOC-20261205-WA0040",

      sections: [
        {
          type: "echo",
          title: "Echocardiography",
          date: "2026-12-03",
          findings: [
            "Situs solitus, levocardia",
            "Normal systemic and pulmonary venous drainage; normally related great arteries",
            "Dilated right side of the heart",
            "Intact IAS",
            "**Small restrictive VSD**",
            "**Severe RVOTO**",
            "No PH, no PDA, no CoA; normal pericardium, no effusion"
          ],
          conclusion: "Small restrictive VSD, severe RVOTO."
        },
        {
          type: "labs",
          title: "CBC + ESR",
          date: "2026-12-03",
          rows: [
            { test: "Hb",  result: "13.3", unit: "g/dL",    ref: ["12.0", "16.0"], flag: "Normal" },
            { test: "HCT", result: "38.4", unit: "%",       ref: ["38", "52"],     flag: "Normal" },
            { test: "WBC", result: "7.8",  unit: "×10³/µL", ref: ["3.7", "11.0"],  flag: "Normal" },
            { test: "PLT", result: "180",  unit: "×10³/µL", ref: ["155", "450"],   flag: "Normal" },
            { test: "RBC", result: "4.45", unit: "×10⁶/µL", ref: ["4.06", "5.30"], flag: "Normal" },
            { test: "MCV", result: "86.3", unit: "fL",      ref: ["76", "96"],     flag: "Normal" },
            { test: "ESR", result: "14",   unit: "mm/hr",   ref: ["0", "20"],      flag: "Normal" }
          ]
        },
        {
          type: "labs",
          title: "Biochemistry",
          date: "2026-12-03",
          // This report prints no unit or reference range for these tests (except ALP): null = "not stated".
          rows: [
            { test: "Urea",                 result: "24.3", unit: null,  ref: null,         flag: "Normal" },
            { test: "Creatinine",           result: "0.68", unit: null,  ref: null,         flag: "Normal" },
            { test: "ALT",                  result: "13.9", unit: null,  ref: null,         flag: "Normal" },
            { test: "AST",                  result: "22.3", unit: null,  ref: null,         flag: "Normal" },
            { test: "Direct bilirubin",     result: "0.07", unit: null,  ref: null,         flag: "Normal" },
            { test: "Alkaline phosphatase", result: "73",   unit: "U/L", ref: ["35", "105"], flag: "Normal" }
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
            "Liver, gallbladder, spleen: normal",
            "Both kidneys: normal size, position and echogenicity; no stones or focal lesions",
            "Pancreas: obscured by gases",
            "No ascites or effusion; severe gaseous abdomen"
          ]
        }
      ],

      conclusion: "All available results are within normal limits."
    }
  ]
};
