const mongoose = require('mongoose');
require('dotenv').config();

async function checkDatabase() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB\n');

    const collections = await mongoose.connection.db.listCollections().toArray();
    
    console.log('=== DATABASE VERIFICATION ===\n');
    
    for (const collection of collections) {
      const count = await mongoose.connection.db.collection(collection.name).countDocuments();
      console.log(`${collection.name}: ${count} documents`);
    }
    
    console.log('\n=== SAMPLE DATA ===\n');
    
    // Show one document from each collection
    for (const collection of collections) {
      const sample = await mongoose.connection.db.collection(collection.name).findOne();
      if (sample) {
        console.log(`\n${collection.name.toUpperCase()}:`);
        console.log(JSON.stringify(sample, null, 2));
      }
    }
    
    await mongoose.connection.close();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkDatabase();
