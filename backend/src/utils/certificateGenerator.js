import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { env } from '../config/env.js';

/**
 * Exact layout metrics derived from inspecting the original Canva PDF template:
 * - Page MediaBox: 1118.25 x 791.25 pt
 * - Designated name underline bbox: x=[320.56, 773.80] (center=547.18, width=453.24), y=[395.91, 401.27]
 * - "This is to certify that" baseline: y=472.92 pt
 * - Body text first-line baseline: y=332.96 pt
 * - Template primary ink color: #0A1F52 -> rgb(10/255, 31/255, 82/255)
 */
export const CERTIFICATE_LAYOUT = {
  pageWidth: 1118.25,
  pageHeight: 791.25,
  centerX: 547.18,
  baseY: 414,
  preferredMaxWidth: 440,
  extendedMaxWidth: 620,
  maxFontSize: 38,
  preferredMinFontSize: 13,
  absoluteMinFontSize: 10,
  fontStep: 0.5,
  inkColor: rgb(10 / 255, 31 / 255, 82 / 255),
};

let cachedTemplateBytes = null;
let cachedFontBytes = null;

async function loadTemplateBytes() {
  if (!cachedTemplateBytes) {
    cachedTemplateBytes = await fs.readFile(env.templatePath);
  }
  return cachedTemplateBytes;
}

async function loadFontBytes() {
  if (cachedFontBytes !== null) {
    return cachedFontBytes;
  }

  const candidateFonts = [
    'CormorantGaramond-Bold.ttf',
    'georgiab.ttf',
    'Georgia-Bold.ttf',
    'georgia.ttf',
    'timesbd.ttf',
  ];

  for (const filename of candidateFonts) {
    const fontPath = path.join(env.fontsDir, filename);
    if (existsSync(fontPath)) {
      cachedFontBytes = await fs.readFile(fontPath);
      return cachedFontBytes;
    }
  }

  cachedFontBytes = undefined;
  return undefined;
}

/**
 * Computes optimal font size and coordinates so any participant name
 * stays centered above the designated underline without overlapping borders or text.
 */
export function computeNamePlacement(font, fullName) {
  let fontSize = CERTIFICATE_LAYOUT.maxFontSize;
  let textWidth = font.widthOfTextAtSize(fullName, fontSize);

  while (
    textWidth > CERTIFICATE_LAYOUT.preferredMaxWidth &&
    fontSize > CERTIFICATE_LAYOUT.preferredMinFontSize
  ) {
    fontSize = Math.max(
      CERTIFICATE_LAYOUT.preferredMinFontSize,
      fontSize - CERTIFICATE_LAYOUT.fontStep
    );
    textWidth = font.widthOfTextAtSize(fullName, fontSize);
  }

  // For exceptionally long names (>~45 chars), expand slightly into safe margin
  // or shrink further down to absoluteMinFontSize so it never touches the borders.
  while (
    textWidth > CERTIFICATE_LAYOUT.extendedMaxWidth &&
    fontSize > CERTIFICATE_LAYOUT.absoluteMinFontSize
  ) {
    fontSize = Math.max(
      CERTIFICATE_LAYOUT.absoluteMinFontSize,
      fontSize - CERTIFICATE_LAYOUT.fontStep
    );
    textWidth = font.widthOfTextAtSize(fullName, fontSize);
  }

  const x = CERTIFICATE_LAYOUT.centerX - textWidth / 2;
  const y =
    CERTIFICATE_LAYOUT.baseY +
    (CERTIFICATE_LAYOUT.maxFontSize - fontSize) * 0.25;

  return { x, y, fontSize, textWidth };
}

export function getCertificateFilePath(certificateId) {
  const safeId = path.basename(certificateId).replace(/[^A-Za-z0-9_-]/g, '');
  return path.join(env.certificatesDir, `${safeId}.pdf`);
}

export function getStorageReference(certificateId) {
  const safeId = path.basename(certificateId).replace(/[^A-Za-z0-9_-]/g, '');
  return `certificates/${safeId}.pdf`;
}

/**
 * Generates a personalized PDF certificate by inserting ONLY the participant's name
 * into the original PDF template without rasterizing or altering any other element.
 */
export async function generateCertificatePdfBuffer(fullName) {
  const templateBytes = await loadTemplateBytes();
  const pdfDoc = await PDFDocument.load(templateBytes);
  pdfDoc.registerFontkit(fontkit);

  const pages = pdfDoc.getPages();
  const page = pages[0];

  const customFontBytes = await loadFontBytes();
  let font;
  try {
    font = customFontBytes
      ? await pdfDoc.embedFont(customFontBytes, { subset: true })
      : await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  } catch {
    font = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  }

  let { x, y, fontSize, textWidth } = computeNamePlacement(font, fullName);

  // Guard against any unsupported Unicode characters if standard font fallback is used
  try {
    font.encodeText(fullName);
  } catch {
    font = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
    ({ x, y, fontSize, textWidth } = computeNamePlacement(font, fullName));
  }

  page.drawText(fullName, {
    x,
    y,
    size: fontSize,
    font,
    color: CERTIFICATE_LAYOUT.inkColor,
  });

  const pdfBytes = await pdfDoc.save();
  return {
    buffer: Buffer.from(pdfBytes),
    placement: { x, y, fontSize, textWidth },
  };
}

/**
 * Generates and persists the PDF to reliable storage, returning file metadata.
 */
export async function createAndSaveCertificatePdf({ certificateId, fullName }) {
  await fs.mkdir(env.certificatesDir, { recursive: true });
  const filePath = getCertificateFilePath(certificateId);
  const { buffer, placement } = await generateCertificatePdfBuffer(fullName);
  await fs.writeFile(filePath, buffer);

  return {
    buffer,
    filePath,
    storageReference: getStorageReference(certificateId),
    placement,
  };
}

/**
 * Reads an existing generated PDF from storage. If the local disk file was
 * cleared (e.g., ephemeral cloud container restart), deterministically restores
 * the exact same certificate PDF from the immutable database record without
 * creating a duplicate record.
 */
export async function getOrRestoreCertificatePdf({ certificateId, fullName }) {
  const filePath = getCertificateFilePath(certificateId);
  try {
    return await fs.readFile(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      throw err;
    }
    const { buffer } = await createAndSaveCertificatePdf({
      certificateId,
      fullName,
    });
    return buffer;
  }
}
