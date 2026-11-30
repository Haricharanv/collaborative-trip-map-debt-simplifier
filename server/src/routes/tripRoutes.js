import { Router } from 'express';
import {
  listTrips,
  createTrip,
  updateTrip,
  deleteTrip,
  joinTrip,
  getTrip,
} from '../controllers/tripController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireTripMember } from '../middleware/tripAccess.js';

const router = Router();

router.use(requireAuth);

router.get('/', listTrips);
router.post('/', createTrip);
router.post('/join', joinTrip);
router.get('/:tripId', requireTripMember, getTrip);
router.patch('/:tripId', requireTripMember, updateTrip);
router.delete('/:tripId', requireTripMember, deleteTrip);

export default router;
