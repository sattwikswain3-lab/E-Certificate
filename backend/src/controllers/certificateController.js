import { Certificate } from '../models/Certificate.js';
import {
  sanitizeFullName,
  normalizeAndValidateEmail,
  hashSecret,
  verifySecretHash,
  generateCertificateId,
  generateAccessToken,
} from '../utils/validation.js';
import {
  createAndSaveCertificatePdf,
  getOrRestoreCertificatePdf,
} from '../utils/certificateGenerator.js';

const DUPLICATE_EMAIL_MESSAGE =
  'A certificate has already been generated using this email address.';

function buildDownloadFilename(fullName) {
  const safeName =
    fullName
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '_') || 'Participant';
  return `${safeName}_Certificate.pdf`;
}

function isDuplicateKeyError(err) {
  return Boolean(err && (err.code === 11000 || err.code === 11001));
}

/**
 * POST /api/certificates/generate
 * Enforces ONE EMAIL = ONE CERTIFICATE using an atomic MongoDB insert
 * backed by a unique index on normalizedEmail.
 */
export async function generateCertificate(req, res, next) {
  try {
    const nameResult = sanitizeFullName(req.body?.fullName);
    if (!nameResult.valid) {
      return res.status(400).json({ message: nameResult.error });
    }

    const emailResult = normalizeAndValidateEmail(req.body?.email);
    if (!emailResult.valid) {
      return res.status(400).json({ message: emailResult.error });
    }

    const fullName = nameResult.value;
    const normalizedEmail = emailResult.value;

    // Fast pre-check (the authoritative guarantee is the unique index insert below)
    const existing = await Certificate.findOne({ normalizedEmail })
      .select('_id status')
      .lean();
    if (existing) {
      return res.status(409).json({
        message: DUPLICATE_EMAIL_MESSAGE,
        alreadyExists: true,
      });
    }

    const accessToken = generateAccessToken();
    const accessTokenHash = hashSecret(accessToken);

    let reservation = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const certificateId = generateCertificateId();
      try {
        reservation = await Certificate.create({
          fullName,
          normalizedEmail,
          certificateId,
          accessTokenHash,
          status: 'processing',
          emailStatus: 'pending',
          generatedAt: new Date(),
        });
        break;
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          const isCertIdCollision =
            err.keyPattern &&
            err.keyPattern.certificateId &&
            !err.keyPattern.normalizedEmail;
          if (isCertIdCollision && attempt < 2) {
            continue;
          }
          return res.status(409).json({
            message: DUPLICATE_EMAIL_MESSAGE,
            alreadyExists: true,
          });
        }
        throw err;
      }
    }

    let pdfResult;
    try {
      pdfResult = await createAndSaveCertificatePdf({
        certificateId: reservation.certificateId,
        fullName,
      });

      reservation.status = 'generated';
      reservation.storageReference = pdfResult.storageReference;
      reservation.generatedAt = new Date();
      await reservation.save();
    } catch (pdfErr) {
      // Roll back incomplete reservation only if PDF creation itself failed
      await Certificate.deleteOne({
        _id: reservation._id,
        status: 'processing',
      }).catch(() => {});
      throw pdfErr;
    }

    return res.status(201).json({
      message:
        'Your certificate has been generated and is ready to download.',
      certificate: {
        certificateId: reservation.certificateId,
        fullName: reservation.fullName,
        generatedAt: reservation.generatedAt,
        status: reservation.status,
        downloadToken: accessToken,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/certificates/check?email=...
 * Returns only whether a certificate exists for the given email without exposing PII.
 */
export async function checkCertificateExists(req, res, next) {
  try {
    const emailResult = normalizeAndValidateEmail(req.query?.email);
    if (!emailResult.valid) {
      return res.status(400).json({ message: emailResult.error });
    }

    const exists = Boolean(
      await Certificate.exists({
        normalizedEmail: emailResult.value,
        status: 'generated',
      })
    );

    return res.status(200).json({
      exists,
      message: exists ? DUPLICATE_EMAIL_MESSAGE : 'Email is eligible.',
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/certificates/:certificateId/download?token=...
 * Streams the existing certificate PDF after verifying the secret download token.
 */
export async function downloadCertificate(req, res, next) {
  try {
    const certificateId = String(req.params.certificateId || '').trim();
    const authHeader = req.get('authorization') || '';
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const token =
      String(req.query?.token || req.get('x-download-token') || bearerToken || '').trim();

    if (!certificateId) {
      return res.status(400).json({ message: 'Certificate ID is required.' });
    }

    if (!token) {
      return res.status(401).json({
        message: 'A valid verification token is required to download this certificate.',
      });
    }

    const cert = await Certificate.findOne({ certificateId })
      .select('+accessTokenHash')
      .lean();

    if (!cert || cert.status !== 'generated') {
      return res.status(404).json({ message: 'Certificate not found.' });
    }

    if (!verifySecretHash(token, cert.accessTokenHash)) {
      return res.status(403).json({
        message: 'Invalid or unauthorized certificate download token.',
      });
    }

    const pdfBuffer = await getOrRestoreCertificatePdf({
      certificateId: cert.certificateId,
      fullName: cert.fullName,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${buildDownloadFilename(cert.fullName)}"`
    );
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
}
