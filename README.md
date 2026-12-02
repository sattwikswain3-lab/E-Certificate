# Automated E-Certificate Generation Portal

A full-stack, production-ready e-certificate generation web application built for the **Java AWT Bootcamp** organised by **BrainLogic Club, Trident Group of Institutions, Bhubaneswar**.

Participants enter their full name and email address to generate a personalized PDF e-certificate using the original Canva PDF template — preserving every border, logo, watermark, signature, and typography — while strictly enforcing **one certificate per unique email address** in SQLite.

---

## Key Features

- **Exact PDF Template Preservation**: Uses `pdf-lib` + `@pdf-lib/fontkit` to write only the participant's name directly onto the original vector/image PDF (`backend/assets/certificate-template.pdf`, `1118.25 × 791.25` pt) without rasterizing or altering any other design element.
- **Automatic Name Fitting**: Horizontally centers names above the designated underline (`x = 547.18` pt, `y = 414` pt) in `#0A1F52` navy Georgia Bold serif, automatically stepping down font size (`38` pt down to `12` pt) for long names so they never overlap borders or surrounding text.
- **Strict Duplicate Prevention (One Email = One Certificate)**:
  - Normalized email (`trim().toLowerCase()`) enforced via a SQLite **unique constraint**.
  - Atomic reservation insert (`Certificate.create`) prevents race conditions when simultaneous requests arrive for the same email.
  - Duplicate submissions return HTTP `409 Conflict` with: `"A certificate has already been generated using this email address."`
- **Secure Downloads**: Token-protected downloads (`GET /api/certificates/:certificateId/download?token=...`) prevent unauthorized access to other participants' certificates.
- **Production Hardening**: Rate limiting (`express-rate-limit`), HTTP security headers (`helmet`), CORS allowlisting, input sanitization, SQLite uniqueness constraints, and automatic PDF restoration if a generated file is missing.

---

## Project Structure

```text
e-certificate-portal/
├── backend/
│   ├── assets/
│   │   ├── certificate-template.pdf    # Original untouched certificate template
│   │   └── fonts/georgiab.ttf          # Embedded Georgia Bold font
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                   # SQLite connection and schema
│   │   │   └── env.js                  # Environment configuration
│   │   ├── controllers/
│   │   │   └── certificateController.js
│   │   ├── middleware/
│   │   │   └── rateLimiter.js
│   │   ├── models/
│   │   │   └── Certificate.js          # SQLite certificate store
│   │   ├── routes/
│   │   │   └── certificateRoutes.js
│   │   ├── services/
│   │   │   └── emailService.js         # Nodemailer SMTP delivery
│   │   ├── utils/
│   │   │   ├── certificateGenerator.js # PDF-lib placement & storage
│   │   │   └── validation.js           # Input sanitization & token helpers
│   │   ├── app.js
│   │   └── server.js
│   ├── storage/certificates/           # Generated PDF storage
│   ├── tests/
│   │   └── certificates.test.js        # End-to-end integration test suite
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── CertificateFormCard.jsx
│   │   │   ├── Footer.jsx
│   │   │   ├── Header.jsx
│   │   │   └── RetrievePanel.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── utils/
│   │   │   └── validation.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── package.json
├── render.yaml
└── README.md
```

---

## Certificate Template Inspection Summary

- **Page Dimensions**: `1118.25 × 791.25` pt (Landscape)
- **Underline Position**: `x = 320.56` to `773.80` pt (center `547.18` pt, width `453.24` pt), `y = 395.91` to `401.27` pt
- **Surrounding Text**: `"This is to certify that"` (`y_baseline = 472.92` pt) above; `"has successfully completed..."` (`y_baseline = 332.96` pt) below
- **Primary Ink Color**: `#0A1F52` (`rgb(10, 31, 82)`)
- **Typography**: Georgia Bold (`georgiab.ttf`) matching the template's `GeorgiaPro` family, defaulting to `38` pt and auto-scaling down to fit long names cleanly.

---

## Local Setup & Development

### Prerequisites

- Node.js `>= 22.13`
- No separate database server or database credentials are required; the app creates its SQLite file automatically.

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env`:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
DATABASE_PATH=./storage/ecertificate.sqlite
CERTIFICATES_DIR=./storage/certificates
```

Start the backend:

```bash
npm run dev
```

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
```

Start the frontend:

```bash
npm run dev
```

Open `http://localhost:5173`.

---

## Running Automated Tests

The backend includes an integration suite (`backend/tests/certificates.test.js`) covering certificate generation, duplicate prevention, concurrent submissions, validation, long-name auto-sizing, and secure downloads.

The tests use an in-memory SQLite database by default. Set `TEST_DATABASE_PATH` to use a file instead:

```bash
cd backend
npm test
```

---

## Deployment Guide

### Deployment (Render)

Import the repository on [Render](https://render.com) and use the included `render.yaml` Blueprint. It builds the React frontend and Node API as one service, serves both from the same URL, and stores the SQLite database and generated PDFs on a persistent disk mounted at `/var/data`. No MongoDB account, database URI, or cross-origin frontend configuration is needed. Render persistent disks require a paid web service; disk storage is billed separately (currently `$0.25/GB/month`), and this Blueprint configures `1 GB` of storage ([free plan limitations](https://render.com/docs/free), [pricing](https://render.com/pricing)).

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check |
| `POST` | `/api/certificates/generate` | Validate input, enforce unique email, generate PDF & return download token |
| `GET` | `/api/certificates/check?email=...` | Check if an email already has a generated certificate (no PII exposed) |
| `GET` | `/api/certificates/:certificateId/download?token=...` | Download existing PDF with verified secret token |
