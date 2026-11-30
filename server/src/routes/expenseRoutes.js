import { Router } from 'express';
import {
  listExpenses,
  createExpense,
  updateExpense,
  recordSettlement,
  getAnalytics,
  deleteExpense,
} from '../controllers/expenseController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireTripMember } from '../middleware/tripAccess.js';

const router = Router({ mergeParams: true });

router.use(requireAuth, requireTripMember);

router.get('/expenses', listExpenses);
router.post('/expenses', createExpense);
router.patch('/expenses/:expenseId', updateExpense);
router.delete('/expenses/:expenseId', deleteExpense);
router.post('/settle', recordSettlement);
router.get('/analytics', getAnalytics);

export default router;
