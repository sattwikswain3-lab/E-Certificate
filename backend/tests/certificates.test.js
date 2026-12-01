import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';

import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Certificate } from '../src/models/Certificate.js';
import { env } from '../src/config/env.js';
import {
  CERTIFICATE_LAYOUT,
  generateCertificatePdfBuffer,
} from '../src/utils/certificateGenerator.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27017/ecertificate_test_suite';

let server;
let baseUrl;

async function jsonRequest(route, { method = 'GET', body } = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

describe('E-Certificate Portal Full-Stack Integration Tests', () => {
  before(async () => {
    await connectDatabase(TEST_DB_URI);
    await Certificate.syncIndexes();

    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  beforeEach(async () => {
    await Certificate.deleteMany({});
  });

  after(async () => {
    await Certificate.deleteMany({});
    await disconnectDatabase();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('1. New email + valid name: generates personalized PDF, saves record, and downloads with token', async () => {
    const res = await jsonRequest('/api/certificates/generate', {
      method: 'POST',
      body: {
        fullName: '  Sattwik Swain  ',
        email: '  Sattwik@Example.com  ',
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.data.certificate.fullName, 'Sattwik Swain');
    assert.equal(res.data.certificate.status, 'generated');
    assert.equal(
      res.data.message,
      'Your certificate has been generated and is ready to download.'
    );
    assert.ok(res.data.certificate.certificateId.startsWith('BLC-2026-'));
    assert.ok(res.data.certificate.downloadToken);

    // Saved PDF exists and preserves template dimensions
    const pdfRes = await fetch(
      `${baseUrl}/api/certificates/${res.data.certificate.certificateId}/download?token=${res.data.certificate.downloadToken}`
    );
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');

    const pdfBytes = Buffer.from(await pdfRes.arrayBuffer());
    const loadedDoc = await PDFDocument.load(pdfBytes);
    assert.equal(loadedDoc.getPageCount(), 1);
    const { width, height } = loadedDoc.getPage(0).getSize();
    assert.ok(Math.abs(width - CERTIFICATE_LAYOUT.pageWidth) < 0.01);
    assert.ok(Math.abs(height - CERTIFICATE_LAYOUT.pageHeight) < 0.01);
  });

  it('2 & 3 & 9. Same email submitted again (different casing/spaces/sessions) is rejected with 409', async () => {
    const first = await jsonRequest('/api/certificates/generate', {
      method: 'POST',
      body: { fullName: 'Ananya Das', email: 'ananya.das@example.com' },
    });
    assert.equal(first.status, 201);

    const second = await jsonRequest('/api/certificates/generate', {
      method: 'POST',
      body: { fullName: 'Ananya Das', email: '  ANANYA.DAS@example.com ' },
    });
    assert.equal(second.status, 409);
    assert.equal(
      second.data.message,
      'A certificate has already been generated using this email address.'
    );
    assert.equal(second.data.alreadyExists, true);
    assert.equal(second.data.certificate, undefined);

    // Check endpoint confirms existence without leaking PII
    const check = await jsonRequest(
      '/api/certificates/check?email=ANANYA.DAS@example.com'
    );
    assert.equal(check.status, 200);
    assert.equal(check.data.exists, true);
    assert.equal(check.data.fullName, undefined);

    const count = await Certificate.countDocuments({
      normalizedEmail: 'ananya.das@example.com',
    });
    assert.equal(count, 1);
  });

  it('4. Simultaneous concurrent requests with the same email produce strictly ONE certificate', async () => {
    const requests = Array.from({ length: 5 }, (_, idx) =>
      jsonRequest('/api/certificates/generate', {
        method: 'POST',
        body: {
          fullName: `Concurrent User ${idx}`,
          email: 'race.condition@example.com',
        },
      })
    );

    const results = await Promise.all(requests);
    const created = results.filter((r) => r.status === 201);
    const duplicates = results.filter((r) => r.status === 409);

    assert.equal(created.length, 1);
    assert.equal(duplicates.length, 4);

    const count = await Certificate.countDocuments({
      normalizedEmail: 'race.condition@example.com',
    });
    assert.equal(count, 1);
  });

  it('5 & 6. Rejects invalid email and empty/whitespace-only full name', async () => {
    const badEmail = await jsonRequest('/api/certificates/generate', {
      method: 'POST',
      body: { fullName: 'Valid Name', email: 'not-an-email' },
    });
    assert.equal(badEmail.status, 400);

    const emptyName = await jsonRequest('/api/certificates/generate', {
      method: 'POST',
      body: { fullName: '    ', email: 'valid@example.com' },
    });
    assert.equal(emptyName.status, 400);

    const count = await Certificate.countDocuments({});
    assert.equal(count, 0);
  });

  it('7. Automatically shrinks font size for long participant names to fit the designated line', async () => {
    const shortRes = await generateCertificatePdfBuffer('Asha Rao');
    const longRes = await generateCertificatePdfBuffer(
      'Subrahmanya Venkata Ramana Murthy Krishnamachari'
    );

    assert.equal(shortRes.placement.fontSize, CERTIFICATE_LAYOUT.maxFontSize);
    assert.ok(longRes.placement.fontSize < shortRes.placement.fontSize);
    assert.ok(
      longRes.placement.textWidth <= CERTIFICATE_LAYOUT.extendedMaxWidth
    );
    assert.ok(longRes.placement.x > 60);
  });

  it('8. Unauthorized download is rejected and stored PDF can be restored if missing from disk', async () => {
    const gen = await jsonRequest('/api/certificates/generate', {
      method: 'POST',
      body: { fullName: 'Priya Sharma', email: 'priya@example.com' },
    });
    assert.equal(gen.status, 201);
    const certId = gen.data.certificate.certificateId;
    const token = gen.data.certificate.downloadToken;

    // Missing or invalid token is rejected
    const noToken = await fetch(`${baseUrl}/api/certificates/${certId}/download`);
    assert.equal(noToken.status, 401);

    const badToken = await fetch(
      `${baseUrl}/api/certificates/${certId}/download?token=wrong-token`
    );
    assert.equal(badToken.status, 403);

    // Valid token downloads stored PDF
    const dl = await fetch(
      `${baseUrl}/api/certificates/${certId}/download?token=${token}`
    );
    assert.equal(dl.status, 200);

    // Even if disk cache is cleared, PDF is restored deterministically from DB record
    const savedFile = path.join(env.certificatesDir, `${certId}.pdf`);
    await fs.unlink(savedFile);
    const restoredDl = await fetch(
      `${baseUrl}/api/certificates/${certId}/download?token=${token}`
    );
    assert.equal(restoredDl.status, 200);
  });
});
