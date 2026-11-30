import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Trip } from '../models/Trip.js';
import { Stop } from '../models/Stop.js';
import { Expense } from '../models/Expense.js';
import { computeSplitsPaise } from '../services/debtSimplifier.js';

const DEMO_USERS = [
  { name: 'Rahul Sharma', email: 'rahul@example.com', avatarColor: '#38BDF8' },
  { name: 'Ananya Rao', email: 'ananya@example.com', avatarColor: '#34D399' },
  { name: 'Vikram Nair', email: 'vikram@example.com', avatarColor: '#FB7185' },
  { name: 'Sneha Hegde', email: 'sneha@example.com', avatarColor: '#FBBF24' },
];

async function seed() {
  await connectDB();
  const passwordHash = await bcrypt.hash('demo1234', 10);

  const users = {};
  for (const u of DEMO_USERS) {
    const doc = await User.findOneAndUpdate(
      { email: u.email },
      { $set: { name: u.name, avatarColor: u.avatarColor, passwordHash } },
      { upsert: true, new: true }
    );
    users[u.email.split('@')[0]] = doc;
  }

  const allUserIds = Object.values(users).map((u) => u._id.toString());

  const existingTrip = await Trip.findOne({ joinCode: 'COORG6' });
  if (existingTrip) {
    await Promise.all([
      Stop.deleteMany({ tripId: existingTrip._id }),
      Expense.deleteMany({ tripId: existingTrip._id }),
      Trip.deleteOne({ _id: existingTrip._id }),
    ]);
  }

  const trip = await Trip.create({
    title: 'Coorg & Bylakuppe Weekend Road Trip',
    destination: 'Coorg, Karnataka',
    joinCode: 'COORG6',
    startDate: new Date(),
    totalDays: 3,
    currency: 'INR',
    budgetPaise: 2500000,
    createdBy: users.rahul._id,
    members: [
      { user: users.rahul._id, role: 'owner' },
      { user: users.ananya._id, role: 'member' },
      { user: users.vikram._id, role: 'member' },
      { user: users.sneha._id, role: 'member' },
    ],
  });

  const stopsPayload = [
    {
      dayNumber: 1,
      order: 0,
      title: 'NICE Road Meet-up Point, Bengaluru',
      category: 'transit',
      notes: 'Meet at 5:45 AM with SUV & snacks packed.',
      estimatedCostPaise: 0,
      coordinates: [77.4926, 12.8744],
      votes: [users.rahul._id, users.vikram._id, users.ananya._id],
      createdBy: users.rahul._id,
    },
    {
      dayNumber: 1,
      order: 1,
      title: "Maddur Tiffany's Breakfast Stop",
      category: 'food',
      notes: 'Famous Maddur Vada + filter coffee break.',
      estimatedCostPaise: 120000,
      coordinates: [77.0439, 12.5844],
      votes: [users.ananya._id, users.sneha._id, users.rahul._id, users.vikram._id],
      createdBy: users.ananya._id,
    },
    {
      dayNumber: 1,
      order: 2,
      title: 'Namdroling Monastery (Golden Temple)',
      category: 'sightseeing',
      notes: 'Bylakuppe Tibetan settlement & prayer hall.',
      estimatedCostPaise: 0,
      coordinates: [75.9669, 12.4295],
      votes: [users.sneha._id, users.ananya._id],
      createdBy: users.sneha._id,
    },
    {
      dayNumber: 1,
      order: 3,
      title: 'Silver Oak Coffee Estate Homestay',
      category: 'stay',
      notes: 'Check-in, estate walk, and bonfire dinner.',
      estimatedCostPaise: 840000,
      coordinates: [75.7382, 12.4244],
      votes: [users.rahul._id, users.vikram._id],
      createdBy: users.rahul._id,
    },
    {
      dayNumber: 2,
      order: 0,
      title: 'Abbey Falls Viewpoint',
      category: 'sightseeing',
      notes: 'Reach before 9 AM to beat the weekend crowd.',
      estimatedCostPaise: 20000,
      coordinates: [75.7165, 12.4581],
      votes: [users.ananya._id, users.rahul._id, users.sneha._id],
      createdBy: users.ananya._id,
    },
    {
      dayNumber: 2,
      order: 1,
      title: "Raja's Seat Sunset Point",
      category: 'sightseeing',
      notes: 'Golden hour panoramic valley views.',
      estimatedCostPaise: 15000,
      coordinates: [75.7318, 12.415],
      votes: [users.vikram._id, users.sneha._id],
      createdBy: users.vikram._id,
    },
    {
      dayNumber: 2,
      order: 2,
      title: 'Mandalpatti Peak Jeep Point',
      category: 'activity',
      notes: 'Misty ridge viewpoint — try Optimize Route on Day 2 to sort the loop!',
      estimatedCostPaise: 160000,
      coordinates: [75.7024, 12.5484],
      votes: [users.vikram._id, users.ananya._id],
      createdBy: users.vikram._id,
    },
    {
      dayNumber: 2,
      order: 3,
      title: 'Coorg Cuisine — Traditional Kodava Dinner',
      category: 'food',
      notes: 'Try Kadambuttu, Akki Rotti & bamboo shoot curry.',
      estimatedCostPaise: 240000,
      coordinates: [75.7397, 12.4209],
      votes: [users.rahul._id, users.ananya._id, users.vikram._id, users.sneha._id],
      createdBy: users.rahul._id,
    },
    {
      dayNumber: 3,
      order: 0,
      title: 'Dubare Elephant Camp & Cauvery Rafting',
      category: 'activity',
      notes: 'Morning river crossing + kayaking before heading back.',
      estimatedCostPaise: 320000,
      coordinates: [75.9022, 12.3694],
      votes: [users.vikram._id, users.rahul._id, users.ananya._id],
      createdBy: users.vikram._id,
    },
  ];

  await Stop.insertMany(
    stopsPayload.map((s) => ({
      tripId: trip._id,
      dayNumber: s.dayNumber,
      order: s.order,
      title: s.title,
      category: s.category,
      notes: s.notes,
      estimatedCostPaise: s.estimatedCostPaise,
      location: { type: 'Point', coordinates: s.coordinates },
      votes: s.votes,
      createdBy: s.createdBy,
    }))
  );

  const expensesPayload = [
    {
      title: 'Coffee Estate Homestay (2 Nights)',
      amountPaise: 840000,
      category: 'stay',
      paidBy: users.rahul._id,
      splitType: 'equal',
      splits: computeSplitsPaise(840000, 'equal', allUserIds),
    },
    {
      title: 'SUV Rental & Diesel',
      amountPaise: 480000,
      category: 'transport',
      paidBy: users.vikram._id,
      splitType: 'equal',
      splits: computeSplitsPaise(480000, 'equal', allUserIds),
    },
    {
      title: "Maddur Tiffany's Breakfast",
      amountPaise: 120000,
      category: 'food',
      paidBy: users.ananya._id,
      splitType: 'equal',
      splits: computeSplitsPaise(120000, 'equal', allUserIds),
    },
    {
      title: 'Kodava Heritage Dinner',
      amountPaise: 240000,
      category: 'food',
      paidBy: users.rahul._id,
      splitType: 'equal',
      splits: computeSplitsPaise(240000, 'equal', allUserIds),
    },
    {
      title: 'Dubare Rafting & Entry Tickets',
      amountPaise: 320000,
      category: 'tickets',
      paidBy: users.vikram._id,
      splitType: 'equal',
      splits: computeSplitsPaise(320000, 'equal', allUserIds),
    },
    {
      title: 'Coorg Arabica Beans & Spices',
      amountPaise: 180000,
      category: 'other',
      paidBy: users.ananya._id,
      splitType: 'exact',
      splits: computeSplitsPaise(180000, 'exact', [
        { user: users.rahul._id, amountPaise: 60000 },
        { user: users.ananya._id, amountPaise: 60000 },
        { user: users.sneha._id, amountPaise: 60000 },
      ]),
    },
    {
      title: 'Mysuru Expressway Toll & Snacks',
      amountPaise: 60000,
      category: 'transport',
      paidBy: users.sneha._id,
      splitType: 'equal',
      splits: computeSplitsPaise(60000, 'equal', allUserIds),
    },
  ];

  await Expense.insertMany(
    expensesPayload.map((exp) => ({
      tripId: trip._id,
      ...exp,
      isSettlement: false,
    }))
  );

  console.log('Seeded demo data successfully!');
  console.log('Join Code: COORG6');
  console.log('Demo logins (password: demo1234):', DEMO_USERS.map((u) => u.email).join(', '));
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
