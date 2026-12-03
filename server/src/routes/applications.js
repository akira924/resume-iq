import { Router } from 'express';
import { ApplicationLog } from '../models/ApplicationLog.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const COMPANY_MAX_LENGTH = 200;

// POST /api/applications — { company }; logs that the signed-in user generated a resume
// for that company. The date and time are the server's (createdAt).
router.post('/', async (req, res) => {
  const raw = req.body?.company;
  const company = typeof raw === 'string' ? raw.trim() : '';
  if (!company || company.length > COMPANY_MAX_LENGTH) {
    return res.status(400).json({
      message: 'Invalid application',
      errors: { company: `Must be 1-${COMPANY_MAX_LENGTH} characters` },
    });
  }

  const doc = await ApplicationLog.create({ user: req.user._id, company });
  res.status(201).json({
    application: { id: doc._id.toString(), company: doc.company, createdAt: doc.createdAt },
  });
});

export default router;
