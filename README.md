# Automated E-Certificate Generation Portal

A full-stack, production-ready e-certificate generation web application built for the **Java AWT Bootcamp** organised by **BrainLogic Club, Trident Group of Institutions, Bhubaneswar**.

Participants enter their full name and email address to immediately receive a personalized PDF e-certificate using the original Canva PDF template — preserving every border, logo, watermark, signature, and typography — while strictly enforcing **one certificate per unique email address** at the database layer.

---

## Key Features

- **Exact PDF Template Preservation**: Uses `pdf-lib` + `@pdf-lib/fontkit` to write only the participant's name directly onto the original vector/image PDF (`backend/assets/certificate-template.pdf`, `1118.25 × 791.25` pt) without rasterizing or altering any other design element.
- **Automatic Name Fitting**: Horizontally centers names above the designated underline (`x = 547.18` pt, `y = 414` pt) in `#0A1F52` navy Georgia Bold serif, automatically stepping down font size (`38` pt down to `12` pt) for long names so they never overlap borders or surrounding text.
- **Strict Duplicate Prevention (One Email = One Certificate)**:
  - Normalized email (`trim().toLowerCase()`) enforced via a MongoDB **unique index**.
  - Atomic reservation insert (`Certificate.create`) prevents race conditions when simultaneous requests arrive for the same email.
  - Duplicate submissions return HTTP `409 Conflict` with: `"A certificate has already been generated using this email address."`
- **Resilient Email Delivery & Secure Retrieval**:
  - Emails the generated PDF certificate via Nodemailer (`SMTP`).
  - If SMTP fails, the certificate record and PDF remain intact for instant download and safe email retry (`/api/certificates/resend`) without creating a second certificate.
  - Existing participants can securely retrieve their certificate from any browser via a 6-digit email verification code (`/api/certificates/retrieval/request` & `/verify`).
  - Token-protected downloads (`GET /api/certificates/:certificateId/download?token=...`) prevent unauthorized access to other participants' certificates.
- **Production Hardening**: Rate limiting (`express-rate-limit`), HTTP security headers (`helmet`), CORS allowlisting, input sanitization, and automatic PDF restoration if ephemeral disk storage is reset.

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
│   │   │   ├── db.js                   # MongoDB connection
│   │   │   └── env.js                  # Environment configuration
│   │   ├── controllers/
│   │   │   └── certificateController.js
│   │   ├── middleware/
│   │   │   └── rateLimiter.js
│   │   ├── models/
│   │   │   └── Certificate.js          # 'certificates' collection schema & indexes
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
│   ├── vercel.json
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

- Node.js `>= 18`
- MongoDB Atlas URI (or local MongoDB server)
- SMTP credentials (e.g. Gmail App Password, Brevo, Resend SMTP, or Mailgun)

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
MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/ecertificate?retryWrites=true&w=majority
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-16-char-app-password
EMAIL_FROM="BrainLogic Club <your-email@gmail.com>"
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

The backend includes a full integration suite (`backend/tests/certificates.test.js`) covering all 10 required scenarios (new generation, duplicate prevention across browsers/refreshes, concurrent race conditions, validation, long-name auto-sizing, email failure resilience, and secure retrieval).

With MongoDB running locally on `127.0.0.1:27017` (or with `TEST_MONGODB_URI` set):

```bash
cd backend
npm test
```

---

## Deployment Guide

### Backend Deployment (Render)

1. Push this repository to GitHub/GitLab.
2. Create a new **Web Service** on [Render](https://render.com) (or import `render.yaml`):
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Add the environment variables in Render Dashboard:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your MongoDB Atlas connection string>`
   - `CLIENT_URL=https://<your-vercel-domain>.vercel.app`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
4. Ensure MongoDB Atlas **Network Access** allows connections from Render (or `0.0.0.0/0` with strong database user credentials).

### Frontend Deployment (Vercel)

1. Import the repository into [Vercel](https://vercel.com).
2. Set the **Root Directory** to `frontend`.
3. Add the environment variable:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`
4. Deploy. Update `CLIENT_URL` on Render with your final Vercel production URL.

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check |
| `POST` | `/api/certificates/generate` | Validate input, enforce unique email, generate PDF, email & return download token |
| `GET` | `/api/certificates/check?email=...` | Check if an email already has a generated certificate (no PII exposed) |
| `GET` | `/api/certificates/:certificateId/download?token=...` | Download existing PDF with verified secret token |
| `POST` | `/api/certificates/resend` | Safely retry emailing an existing certificate PDF |
| `POST` | `/api/certificates/retrieval/request` | Send a 6-digit OTP to retrieve an existing certificate |
| `POST` | `/api/certificates/retrieval/verify` | Verify OTP and issue a fresh download token |
