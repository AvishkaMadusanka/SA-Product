const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const authRoutes = require('./routes/authRoutes');
const cakeRoutes = require('./routes/cakeRoutes');
const orderRoutes = require('./routes/orderRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const { errorHandler } = require('./middleware/errorHandler');
const { authenticate, requireRole } = require('./middleware/auth');
const { globalLimiter } = require('./middleware/rateLimiter');
const nosqlSanitize = require('./middleware/nosqlSanitize');
const { readData, connectDB, isMongoEnabled, isMongoConnected } = require('./config/db');
const { isCloudinaryEnabled } = require('./config/cloudinary');
const Cake = require('./models/Cake');
const Order = require('./models/Order');
const Feedback = require('./models/Feedback');
const logger = require('./utils/logger');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust reverse proxy if behind one (e.g. Nginx / Heroku / Render)
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// 1. Security Headers & Content Security Policy (CSP) compatible with site resources
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://cdnjs.cloudflare.com",
          "https://fonts.googleapis.com"
        ],
        styleSrcAttr: ["'unsafe-inline'"],
        fontSrc: [
          "'self'",
          "https://cdnjs.cloudflare.com",
          "https://fonts.gstatic.com"
        ],
        imgSrc: ["'self'", "data:", "blob:", "https://res.cloudinary.com"],
        connectSrc: ["'self'", "https://api.whatsapp.com", "https://wa.me"],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
        upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
      }
    },
    frameguard: { action: 'sameorigin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hsts: process.env.NODE_ENV === 'production'
      ? { maxAge: 31536000, includeSubDomains: true }
      : false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
);

app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  next();
});

// 2. CORS Configuration
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:5000',
  'http://127.0.0.1:5500',
  'https://sa-product.vercel.app',
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
  process.env.CLIENT_URL
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, Postman, or local file)
      if (!origin || allowedOrigins.includes(origin) || origin.startsWith('file://')) {
        return callback(null, true);
      }
      if (process.env.NODE_ENV === 'production') {
        return callback(new Error('Not allowed by CORS'));
      }
      return callback(null, true); // Dev flexible, restricted in prod
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Auth-Token', 'X-CSRF-Token']
  })
);

// 6. Health Check Endpoint (reports storage mode without leaking secrets)
app.get('/api/health', async (req, res) => {
  let storage = 'local-json';
  let dbError = null;
  if (isMongoEnabled()) {
    try {
      if (!isMongoConnected()) {
        await connectDB();
      }
      storage = isMongoConnected() ? 'mongodb' : 'mongodb-disconnected';
    } catch (err) {
      storage = 'mongodb-error';
      dbError = err.message;
    }
  }
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    service: 'SA Product Cake Bakery API',
    storage,
    ...(dbError ? { dbError } : {})
  });
});

// 3. Global Rate Limiter & Serverless DB Connection
app.use('/api', globalLimiter);
app.use('/api', async (req, res, next) => {
  try {
    if (isMongoEnabled() && !isMongoConnected()) {
      await connectDB();
    }
    next();
  } catch (err) {
    next(err);
  }
});

// 4. Body Parsers (supports photo uploads while bounding auth payloads)
app.use('/api/auth', express.json({ limit: '100kb' }));
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use(nosqlSanitize);

// 5. Serve frontend static files
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// 7. Protected Admin Dashboard Stats Endpoint (RBAC: Admin or Staff)
app.get('/api/stats', authenticate, requireRole('admin', 'staff'), async (req, res) => {
  try {
    if (isMongoConnected()) {
      const [totalProducts, totalOrders, pendingOrders, completedOrders, totalFeedback, revenueAgg] =
        await Promise.all([
          Cake.countDocuments(),
          Order.countDocuments(),
          Order.countDocuments({ status: /^pending$/i }),
          Order.countDocuments({ status: /^delivered$/i }),
          Feedback.countDocuments(),
          Order.aggregate([{ $group: { _id: null, total: { $sum: { $ifNull: ['$totalPrice', 0] } } } }])
        ]);

      return res.json({
        success: true,
        data: {
          totalProducts,
          totalOrders,
          pendingOrders,
          completedOrders,
          totalFeedback,
          totalRevenue: revenueAgg[0]?.total || 0
        }
      });
    }

    const orders = readData('orders.json');
    const cakes = readData('cakes.json');
    const feedback = readData('feedback.json');

    const totalOrders = orders.length;
    const pendingOrders = orders.filter(o => o.status && o.status.toLowerCase() === 'pending').length;
    const completedOrders = orders.filter(o => o.status && o.status.toLowerCase() === 'delivered').length;
    const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.totalPrice) || 0), 0);

    res.json({
      success: true,
      data: {
        totalProducts: cakes.length,
        totalOrders,
        pendingOrders,
        completedOrders,
        totalFeedback: feedback.length,
        totalRevenue
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to compute stats' });
  }
});

// 8. Mount Modular Routes
app.use('/api/auth', authRoutes);
app.use('/api/cakes', cakeRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/feedback', feedbackRoutes);

// 9. Centralized Error Handling
app.use(errorHandler);

// Start server only when run directly (enables supertest imports without port collisions)
if (require.main === module) {
  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        logger.info(`🎂 SA Product Backend running at http://localhost:${PORT}`);
        logger.info(`🗄️  Storage Mode: ${isMongoConnected() ? 'MongoDB Atlas' : 'Local JSON files'}`);
        logger.info(`🖼️  Image Cloud: ${isCloudinaryEnabled() ? 'Cloudinary enabled' : 'Local/Inline fallback'}`);
        logger.info(`📄 API Health Check: http://localhost:${PORT}/api/health`);
      });
    })
    .catch((err) => {
      logger.error('Failed to start server due to database error', { error: err.message });
      process.exit(1);
    });
}

module.exports = app;
