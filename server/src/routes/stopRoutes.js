import { Router } from 'express';
import {
  listStops,
  createStop,
  updateStop,
  optimizeDayRoute,
  toggleVote,
  findNearbyStops,
  deleteStop,
} from '../controllers/stopController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireTripMember } from '../middleware/tripAccess.js';

const router = Router({ mergeParams: true });

router.use(requireAuth, requireTripMember);

router.get('/', listStops);
router.get('/nearby', findNearbyStops);
router.post('/optimize', optimizeDayRoute);
router.post('/', createStop);
router.patch('/:stopId', updateStop);
router.post('/:stopId/vote', toggleVote);
router.delete('/:stopId', deleteStop);

export default router;
