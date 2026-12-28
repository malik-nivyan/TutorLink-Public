const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const createAuthRouter = require('./routes/authRoutes');
const tuitionRoutes = require('./routes/tuitionRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const { getFrontendOrigin } = require('./config/auth');

function createApp() {
  const app = express();
  app.use(cors({ origin: getFrontendOrigin(), credentials: true }));
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  app.get('/', (req, res) => { res.send('TutorLink Backend is Running'); });
  app.use('/api/auth', createAuthRouter());
  app.use('/api/tuitions', tuitionRoutes);
  app.use('/api/applications', applicationRoutes);
  app.use('/api/notifications', notificationRoutes);

  app.use((error, req, res, next) => {
    if (error.type === 'entity.too.large') return res.status(413).json({ message: 'The request is too large.' });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'The request contains invalid JSON.' });
    return res.status(500).json({ message: 'Unable to process the request. Please try again.' });
  });
  return app;
}

module.exports = createApp;
