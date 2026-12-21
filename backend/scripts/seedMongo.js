const dotenv = require('dotenv');
dotenv.config();

const { connectDB, readData, isMongoEnabled } = require('../config/db');
const Cake = require('../models/Cake');
const Feedback = require('../models/Feedback');
const Order = require('../models/Order');
const User = require('../models/User');

async function seedCollection(Model, fileName, label) {
  const items = readData(fileName);
  if (!items.length) {
    console.log(`Skipping ${label}: no records in ${fileName}`);
    return;
  }

  let inserted = 0;
  for (const item of items) {
    const exists = await Model.findOne({ id: item.id }).lean();
    if (!exists) {
      await Model.create(item);
      inserted += 1;
    }
  }
  console.log(`${label}: migrated ${inserted} new record(s) (total in file: ${items.length})`);
}

async function run() {
  if (!isMongoEnabled()) {
    console.error('Error: DB_URI is not set in backend/.env');
    process.exit(1);
  }

  await connectDB();
  await seedCollection(Cake, 'cakes.json', 'Cakes');
  await seedCollection(Feedback, 'feedback.json', 'Feedback');
  await seedCollection(Order, 'orders.json', 'Orders');
  await seedCollection(User, 'users.json', 'Users');
  console.log('MongoDB seed complete.');
  process.exit(0);
}

run().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});

