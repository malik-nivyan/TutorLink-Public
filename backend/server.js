const dotenv = require('dotenv');
const path = require('node:path');
const connectDB = require('./config/db');

dotenv.config({ path: path.join(__dirname, '.env'), quiet: true });
const createApp = require('./app');
const { getJwtSecret } = require('./config/auth');

// Register the models so Mongoose can create their collections and indexes on connection.
const User = require('./models/User');
const Tuition = require('./models/Tuition');
const Application = require('./models/Application');
const Notification = require('./models/Notification');

const app = createApp();
const port = process.env.PORT || 5000;

async function startServer() {
  try {
    getJwtSecret();
    await connectDB();
    // Wait for duplicate-email protection before accepting registration requests.
    await User.init().catch(() => { throw new Error('User index setup failed. Check database access and existing duplicate emails.'); });
    // Publication relies on MongoDB enforcing the unique sparse code index.
    await Tuition.init().catch(() => { throw new Error('Tuition index setup failed. Check database access and existing duplicate tuition codes.'); });
    await Application.init().catch(() => { throw new Error('Application index setup failed. Check database access and existing duplicate tutor/tuition pairs.'); });
    await Notification.init().catch(() => { throw new Error('Notification collection setup failed. Check database access and permissions.'); });
    app.listen(port, () => {
      console.log(`TutorLink backend is running at http://localhost:${port}`);
    });
  } catch (error) {
    // connectDB returns only safe, predefined error messages.
    console.error(error.message);
    process.exit(1);
  }
}

startServer();
