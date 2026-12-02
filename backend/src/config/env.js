import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  databasePath: process.env.DATABASE_PATH
    ? path.resolve(backendRoot, process.env.DATABASE_PATH)
    : path.join(backendRoot, 'storage', 'ecertificate.sqlite'),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from:
      process.env.EMAIL_FROM ||
      'BrainLogic Club <no-reply@brainlogic.trident.edu.in>',
  },
  eventName: process.env.EVENT_NAME || 'Java AWT Bootcamp',
  organizationName:
    process.env.ORGANIZATION_NAME ||
    'BrainLogic Club, Trident Group of Institutions',
  certificatesDir: process.env.CERTIFICATES_DIR
    ? path.resolve(backendRoot, process.env.CERTIFICATES_DIR)
    : path.join(backendRoot, 'storage', 'certificates'),
  templatePath: path.join(backendRoot, 'assets', 'certificate-template.pdf'),
  fontsDir: path.join(backendRoot, 'assets', 'fonts'),
};
