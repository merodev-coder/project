// Script to reset user passwords to known values
const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');

// MongoDB connection URI from .env file
const MONGODB_URI = 'mongodb+srv://ammarthehacker0_db_user:e31wqXTugCaBL40S@cluster0.t7zvjk6.mongodb.net/ultimatebot?appName=Cluster0';

async function resetPasswords() {
  const client = new MongoClient(MONGODB_URI);
  
  try {
    console.log('Connecting to MongoDB...\n');
    
    // Connect to MongoDB
    await client.connect();
    console.log('Connected to MongoDB successfully!\n');
    
    // Select database and collection
    const db = client.db('ultimatebot');
    const usersCollection = db.collection('users');
    
    // Reset passwords for existing users to known values
    const users = await usersCollection.find({}).toArray();
    
    console.log('Resetting passwords for existing users...\n');
    
    for (const user of users) {
      if (!user.username || !user.email) {
        console.log(`Skipping user ${user._id} - missing username or email`);
        continue;
      }
      
      // Create a simple password based on username
      const newPassword = `${user.username}123!`;
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      
      // Update user password
      await usersCollection.updateOne(
        { _id: user._id },
        { 
          $set: { 
            password: hashedPassword,
            updatedAt: new Date(),
            isActive: true
          }
        }
      );
      
      console.log(`Updated password for user: ${user.username}`);
      console.log(`  Email: ${user.email}`);
      console.log(`  New Password: ${newPassword}`);
      console.log('---');
    }
    
    console.log('\nPassword reset completed!');
    console.log('\nYou can now login with these credentials:');
    console.log('1. Username: mero1319 | Email: merodev1310@gmail.com | Password: mero1319123!');
    console.log('2. Username: admin    | Email: admin@aegis-ai.com | Password: admin123!');
    console.log('3. Username: ammar    | Email: heroa3339@gmail.com | Password: ammar123!');
    console.log('4. Username: testuser | Email: test@example.com | Password: testuser123!');
    
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await client.close();
    console.log('\nMongoDB connection closed.');
  }
}

resetPasswords();
