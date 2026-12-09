import { Router } from 'express';
import { getLiveness, getReadiness } from './health.controller.js';

const router = Router();

router.get('/', getLiveness);
router.get('/ready', getReadiness);

export default router;
