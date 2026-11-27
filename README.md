# PRIVACY//ZERO

**Tagline:** *Don't just redact. Prove protection.*

PRIVACY//ZERO is a client-side privacy intelligence platform that detects, classifies, validates, sanitizes, and independently verifies Personally Identifiable Information (PII) in text and CSV documents directly inside the browser.

Its signature capability is the **Sanitization Assurance Engine**, which executes an independent post-sanitization scan over the redacted output (or re-parsed CSV cells) rather than assuming redaction succeeded.

---

## Key Features

- **100% Client-Side Local Processing**
  - Zero backend services, zero external AI APIs, zero telemetry, zero document uploads, and no `localStorage`/`sessionStorage` persistence of sensitive inputs or pseudonym maps.
- **Deterministic Detection & Validation Engine** (`src/engine/`)
  - **Email:** Conventional email validation rejecting incomplete fragments (`user@`, `@domain.com`, missing TLD).
  - **Phone:** Indian (`+91`, `91`, 10-digit mobile) and formatted international numbers with boundary checks to avoid matching arbitrary long numeric strings.
  - **IPv4 Address:** Validates exactly 4 dot-separated octets within `0–255` without leading zeros.
  - **Indian PAN:** Validates the `AAAAA9999A` structure and explicitly labels matches as format-valid (not official registry verification).
  - **Aadhaar:** Validates 12-digit ungrouped or `4-4-4` grouped candidates and runs the **Verhoeff checksum** algorithm to distinguish `CHECKSUM_VALID` from `FORMAT_VALID` (without claiming official UIDAI verification).
  - **Credit Card:** Enforces 13–19 digit length bounds and **Luhn checksum** validation; Luhn-invalid candidates are rejected and suppressed from triggering partial phone/Aadhaar false positives.
- **Deterministic Overlap Resolution**
  - Priority hierarchy: `EMAIL (6) > CREDIT_CARD (5) > AADHAAR (4) > PAN (3) > IPV4 (2) > PHONE (1)`, preventing double redaction and text corruption.
- **Three Redaction Modes**
  - **Full Mask:** Replaces matches with `[REDACTED]`.
  - **Partial Mask:** Preserves minimal non-identifying context (e.g., `ra***@example.com`, `XXXX-XXXX-XXXX-0366`, `XXXX XXXX 0125`, `AB***1234F`).
  - **Consistent Pseudonymization:** Deterministic in-memory session tokens (`USER_01_EMAIL`, `PHONE_01`, `PAN_01`, `AADHAAR_01`, `CARD_01`, `IP_01`) normalized across case/formatting variations and excluded from exported audit logs.
- **Privacy Policy Profiles & Manual Overrides**
  - Presets for *General Privacy*, *Resume Sharing*, *Customer Support*, and *Clinical Notes*, plus per-category toggle overrides.
- **Sanitization Assurance Engine**
  - Independently re-scans sanitized text and re-parsed CSV cells, reporting `VERIFIED`, `NEEDS ATTENTION`, or `NOT VERIFIED` alongside residual counts and honest scope explanations.
- **TXT & CSV Handling + Safe Exports**
  - Local File API ingestion, Papa Parse CSV parsing/unparsing preserving headers, quoted commas, and multiline cells, side-by-side color-coded diff with synchronized scrolling, and Blob exports for sanitized TXT, sanitized CSV, and PII-free Audit JSON.

---

## Technology Stack

- React 19
- Vite 6
- Plain JavaScript (ES Modules)
- HTML5 & CSS3 (zero external fonts, CDNs, or UI component libraries)
- Papa Parse (`papaparse`) for RFC-4180 CSV parsing and serialization
- Node.js built-in test runner (`node --test`)

---

## Getting Started

### Prerequisites

- Node.js 20+ (tested on Node.js v24.22.1)
- npm 10+

### Installation

```bash
npm install
```

### Development Server

```bash
npm run dev
```

### Run Automated Tests

```bash
npm test
```

### Production Build

```bash
npm run build
npm run preview
```

---

## Architecture Overview

```text
src/
├── engine/
│   ├── constants.js     # Category metadata, priority weights, redaction modes, statuses
│   ├── validators.js    # Luhn, Verhoeff, Email, IPv4, PAN, Aadhaar, Phone validators
│   ├── detector.js      # Candidate extraction, suppression spans, overlap resolution
│   ├── redactor.js      # Single-pass redaction, partial masks, in-memory pseudonym store
│   ├── policies.js      # Privacy policy profiles and disclaimers
│   ├── verifier.js      # Independent Sanitization Assurance Engine
│   ├── csvProcessor.js  # Papa Parse CSV ingestion, cell-level sanitization, re-parse verification
│   ├── audit.js         # PII-free Audit JSON builder
│   └── sampleData.js    # Synthetic TXT and CSV test corpora
├── components/          # Modular React workspace panels
├── styles/app.css       # Graphite/lime/orange enterprise cybersecurity theme
└── App.jsx              # Local in-memory state orchestration and Blob export handlers
tests/
├── engine.test.js       # Detection, validation, overlap, redaction, and assurance tests
└── csv-and-audit.test.js# CSV structure preservation and PII-free audit tests
```

---

## Client-Side Privacy Architecture

1. **In-Memory Processing Only:** Documents, entities, and pseudonym maps stay strictly in React/JS memory and are wiped when clicking **Reset Workspace** or **Clear Session**.
2. **Safe Text Rendering:** Document content is rendered strictly as React text nodes inside segment spans—never via `dangerouslySetInnerHTML`.
3. **Zero PII in Logs & Exports:** The Privacy Session Log and downloadable Audit JSON record timestamps, action types, counts, policy configuration, and verification status—never raw document content, complete card/Aadhaar/PAN values, or pseudonym lookup tables.
4. **Blob Lifecycle Hygiene:** Download object URLs created via `URL.createObjectURL` are revoked immediately after download dispatch.

---

## Example Demonstration Workflow

1. Start the app with `npm run dev` and open the local URL in your browser.
2. Click **Load Sample** in the Input panel to load the synthetic customer escalation memo.
3. Keep **Consistent Pseudonymization** selected and observe how repeated emails (`aarav.mehta@example.in` / `Aarav.Mehta@example.in`) and phones (`+91 98765 43210` / `9876543210`) resolve consistently to `USER_01_EMAIL` and `PHONE_01`, while invalid Luhn (`4532-0151-1283-0367`) and invalid IPv4 (`256.100.50.25`) controls remain untouched.
4. Inspect the **Sanitization Assurance Engine** panel showing `VERIFIED` with `0` residual patterns.
5. Toggle off a category (e.g., `IPv4 Address`) to confirm the Assurance Engine immediately switches to `NEEDS ATTENTION` and highlights the remaining IPv4 patterns.
6. Re-enable the category, click **Sample CSV** to test structured CSV sanitization and table/raw diff views, then export the sanitized CSV and Audit JSON.

---

## Known Limitations

- Pattern-based detection covers the 6 configured identifier categories (`EMAIL`, `PHONE`, `IPV4`, `PAN`, `AADHAAR`, `CREDIT_CARD`). It does not detect freeform personal names, street addresses, dates of birth, or unstructured secrets, and a `VERIFIED` status establishes only that configured detectors found zero matches—not an absolute privacy guarantee.
- PAN and Aadhaar validation verify structure and (for Aadhaar) Verhoeff checksum math; they do not perform official government registry lookups.
- International phone detection targets common `+CC` and Indian formats (`+91` / `91` / 10-digit `[6-9]xxxxxxxxx`) to keep false positives low on numeric IDs and dates.
- Very large files above 8 MB are blocked at upload to keep single-threaded browser UI responsiveness smooth.
