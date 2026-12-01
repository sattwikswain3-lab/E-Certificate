import { Router } from 'express';
import {
  generateCertificate,
  checkCertificateExists,
  downloadCertificate,
} from '../controllers/certificateController.js';
import { generateRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.post('/generate', generateRateLimiter, generateCertificate);
router.get('/check', checkCertificateExists);
router.get('/:certificateId/download', downloadCertificate);

export default router;
