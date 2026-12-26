require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { seedDatabase } = require('./utils/seedData');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const areaRoutes = require('./routes/areaRoutes');
const electricityRoutes = require('./routes/electricityRoutes');
const distributionRoutes = require('./routes/distributionRoutes');
const alertRoutes = require('./routes/alertRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

const app = express();

// Core middleware
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser clients (curl/health checks) or matching configured origins
      if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy blocked origin: ${origin}`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    service: 'Smart Electricity Power Distribution API',
    timestamp: new Date().toISOString(),
  });
});

// Domain routes
app.use('/api/auth', authRoutes);
app.use('/api/areas', areaRoutes);
app.use('/api/electricity', electricityRoutes);
app.use('/api/distribution', distributionRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/analytics', analyticsRoutes);

// Error handling
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();
    // Seed initial demonstration data automatically only if database is empty
    const seedRes = await seedDatabase({ forceReset: false });
    if (seedRes.seeded) {
      console.log('[Seed] Initial demonstration data populated:', seedRes);
    }

    app.listen(PORT, () => {
      console.log(`[Server] Smart Grid API running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('[Server] Startup failed:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
