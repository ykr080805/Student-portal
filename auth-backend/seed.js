const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const Student = require('./models/Student');

  // Delete old broken student first
  await Student.deleteOne({ institute_id: '2022BCS0001' });

  // Create fresh with proper hash
  const hash = await bcrypt.hash('Test@1234', 12);
  await Student.create({
    institute_id: '2022BCS0001',
    full_name: 'Koushik Reddy',
    email: 'koushik@college.edu',
    password_hash: hash,
    department: 'CSE',
    year_of_study: 3
  });

  console.log('✅ Student recreated successfully!');
  process.exit();
});