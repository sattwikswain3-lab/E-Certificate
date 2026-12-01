import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter = null;

export function isSmtpConfigured() {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
}

export function setMailTransporterForTesting(customTransporter) {
  cachedTransporter = customTransporter;
}

export function getMailTransporter() {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  if (!isSmtpConfigured()) {
    return null;
  }

  cachedTransporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  return cachedTransporter;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function sendCertificateEmail({
  toEmail,
  fullName,
  certificateId,
  pdfBuffer,
}) {
  const transporter = getMailTransporter();
  if (!transporter) {
    const err = new Error(
      'SMTP email service is not configured on this server.'
    );
    err.code = 'SMTP_NOT_CONFIGURED';
    throw err;
  }

  const safeName = escapeHtml(fullName);
  const safeEvent = escapeHtml(env.eventName);
  const safeOrg = escapeHtml(env.organizationName);
  const safeCertId = escapeHtml(certificateId);
  const filenameSafeName = fullName
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_') || 'Participant';

  const info = await transporter.sendMail({
    from: env.smtp.from,
    to: toEmail,
    subject: `Your E-Certificate for ${env.eventName} (${certificateId})`,
    text: [
      `Dear ${fullName},`,
      '',
      `Congratulations on successfully completing the ${env.eventName}, organised by ${env.organizationName}.`,
      '',
      `Your personalized e-certificate is attached to this email as a PDF.`,
      `Certificate ID: ${certificateId}`,
      '',
      'Best regards,',
      env.organizationName,
    ].join('\n'),
    html: `
      <div style="font-family: Georgia, 'Times New Roman', serif; max-width: 600px; margin: 0 auto; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #0a1f52; color: #ffffff; padding: 24px 28px;">
          <p style="margin: 0; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; opacity: 0.85;">${safeOrg}</p>
          <h1 style="margin: 8px 0 0; font-size: 22px; font-weight: 600;">Certificate of Completion</h1>
        </div>
        <div style="padding: 28px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #334155;">
          <p style="margin-top: 0;">Dear <strong>${safeName}</strong>,</p>
          <p>Congratulations on successfully completing the <strong>${safeEvent}</strong> (17 November 2026 – 21 November 2026), organised by ${safeOrg}.</p>
          <p>Please find your official personalized e-certificate attached to this email as a PDF document.</p>
          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin: 20px 0;">
            <p style="margin: 0; font-size: 13px; color: #64748b;">Certificate ID</p>
            <p style="margin: 4px 0 0; font-size: 15px; font-weight: 600; color: #0a1f52; font-family: monospace;">${safeCertId}</p>
          </div>
          <p style="margin-bottom: 0; font-size: 14px; color: #64748b;">Warm regards,<br/><strong style="color: #0f172a;">${safeOrg}</strong></p>
        </div>
      </div>
    `,
    attachments: [
      {
        filename: `${filenameSafeName}_Certificate.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  });

  return info;
}

export async function sendRetrievalCodeEmail({ toEmail, fullName, code }) {
  const transporter = getMailTransporter();
  if (!transporter) {
    const err = new Error(
      'SMTP email service is not configured on this server.'
    );
    err.code = 'SMTP_NOT_CONFIGURED';
    throw err;
  }

  const safeName = escapeHtml(fullName);
  const safeCode = escapeHtml(code);
  const safeEvent = escapeHtml(env.eventName);

  return transporter.sendMail({
    from: env.smtp.from,
    to: toEmail,
    subject: `Verification Code to Retrieve Your ${env.eventName} Certificate`,
    text: [
      `Hello ${fullName},`,
      '',
      `Use the verification code below to securely retrieve and download your existing ${env.eventName} e-certificate:`,
      '',
      `Verification Code: ${code}`,
      '',
      'This code expires in 10 minutes. If you did not request this, you can safely ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; color: #334155; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px;">
        <h2 style="margin-top: 0; color: #0a1f52;">Certificate Retrieval Verification</h2>
        <p>Hello <strong>${safeName}</strong>,</p>
        <p>Enter this 6-digit verification code on the portal to download your existing <strong>${safeEvent}</strong> certificate:</p>
        <div style="background: #f1f5f9; border-radius: 8px; padding: 16px; text-align: center; margin: 20px 0;">
          <span style="font-size: 28px; font-weight: 700; letter-spacing: 0.25em; color: #0a1f52; font-family: monospace;">${safeCode}</span>
        </div>
        <p style="font-size: 13px; color: #64748b; margin-bottom: 0;">This code expires in 10 minutes.</p>
      </div>
    `,
  });
}
