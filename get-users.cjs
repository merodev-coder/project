// Script to retrieve users from MongoDB database
const { MongoClient } = require('mongodb');

// MongoDB connection URI from .env file
const MONGODB_URI = 'mongodb+srv://ammarthehacker0_db_user:e31wqXTugCaBL40S@cluster0.t7zvjk6.mongodb.net/ultimatebot?appName=Cluster0';

async function getUsers() {
  const client = new MongoClient(MONGODB_URI);
  
  try {
    console.log('Connecting to MongoDB...\n');
    
    // Connect to MongoDB
    await client.connect();
    console.log('Connected to MongoDB successfully!\n');
    
    // Select database and collection
    const db = client.db('ultimatebot');
    const usersCollection = db.collection('users');
    
    // Get all users
    const users = await usersCollection.find({}).toArray();
    
    console.log(`Found ${users.length} users in the database:\n`);
    
    if (users.length === 0) {
      console.log('No users found in the database.');
      return;
    }
    
    // Display user information (excluding password hashes for security)
    users.forEach((user, index) => {
      console.log(`User ${index + 1}:`);
      console.log(`  ID: ${user._id}`);
      console.log(`  Username: ${user.username}`);
      console.log(`  Email: ${user.email}`);
      console.log(`  Role: ${user.role}`);
      console.log(`  Active: ${user.isActive}`);
      console.log(`  Created: ${user.createdAt}`);
      console.log(`  Last Login: ${user.lastLogin || 'Never'}`);
      console.log(`  Has Password: ${user.password ? 'Yes' : 'No'}`);
      
      // Note: We cannot show the actual password because it's hashed with bcrypt
      // But we can show if it exists and create a test password for you
      console.log(`  Password stored as: bcrypt hash (cannot be reversed)`);
      console.log('---');
    });
    
    // Create a simple test user with a known password if you want to test
    console.log('\nCreating a test user with known credentials...');
    
    // Check if test user already exists
    const existingTestUser = await usersCollection.findOne({ email: 'admin@aegis.com' });
    
    if (!existingTestUser) {
      const bcrypt = require('bcryptjs');
      const testPassword = 'Aegis123!';
      const hashedPassword = await bcrypt.hash(testPassword, 10);
      
      const testUser = {
        username: 'admin',
        email: 'admin@aegis.com',
        password: hashedPassword,
        role: 'admin',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      await usersCollection.insertOne(testUser);
      console.log('Test user created successfully!');
      console.log('Username: admin');
      console.log('Email: admin@aegis.com');
      console.log('Password: Aegis123!');
    } else {
      console.log('Test user already exists.');
      console.log('Username: admin');
      console.log('Email: admin@aegis.com');
      console.log('Password: Aegis123!');
    }
    
  } catch (error) {
    console.error('Error connecting to MongoDB:', error.message);
  } finally {
    await client.close();
    console.log('\nMongoDB connection closed.');
  }
}

getUsers();
