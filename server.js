const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config({ path: './config.env' });

const isServerless = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
);

const app = express();

// Security middleware
app.use(helmet());

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.',
});
app.use(limiter);

// CORS configuration
app.use(
  cors({
    origin(origin, callback) {
      const allowedOrigins = [
        process.env.FRONTEND_URL,
        'http://127.0.0.1:5500',
        'http://localhost:5500',
      ].filter(Boolean);

      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        /\.netlify\.app$/.test(origin)
      ) {
        callback(null, true);
        return;
      }

      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

// Rewrite Netlify function paths back to /api routes
if (isServerless) {
  app.use((req, _res, next) => {
    const prefix = '/.netlify/functions/api';
    if (req.url.startsWith(prefix)) {
      const rest = req.url.slice(prefix.length);
      req.url = `/api${rest || ''}`;
    }
    next();
  });
}

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

let dbPromise;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = mongoose
    .connect(
      process.env.MONGODB_URI ||
        'mongodb://localhost:27017/timetable_scheduler',
      {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        serverSelectionTimeoutMS: 10000,
        maxPoolSize: 10,
      }
    )
    .then((conn) => {
      console.log('✅ Connected to MongoDB successfully');
      console.log(`📊 Database: ${conn.connection.name}`);
      console.log(`🌐 Host: ${conn.connection.host}`);
      return conn;
    })
    .catch((error) => {
      dbPromise = null;
      console.error('❌ MongoDB connection error:', error);
      if (!isServerless) {
        console.log('\n🔧 Troubleshooting tips:');
        console.log('1. Check your MONGODB_URI in config.env');
        console.log('2. Verify MongoDB Atlas cluster is running');
        console.log('3. Check IP whitelist in MongoDB Atlas');
        console.log('4. Verify database user credentials');
        console.log('5. Ensure network connectivity');
        process.exit(1);
      }
      throw error;
    });

  return dbPromise;
};

if (!isServerless) {
  connectDB();
}

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/classrooms', require('./routes/classrooms'));
app.use('/api/batches', require('./routes/batches'));
app.use('/api/subjects', require('./routes/subjects'));
app.use('/api/faculties', require('./routes/faculties'));
app.use('/api/leaves', require('./routes/leaves'));
app.use('/api/timetables', require('./routes/timetables'));
app.use('/api/fixed-slots', require('./routes/fixedSlots'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/ai', require('./routes/ai-timetable'));
app.use('/api/chatbot', require('./routes/chatbot'));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Timetable Scheduler API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    status: 'error',
    message: `Route ${req.originalUrl} not found`,
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    status: 'error',
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

const PORT = process.env.PORT || 3000;

if (!isServerless && require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(
      `🌐 Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:5500'}`
    );
  });
}

app.connectDB = connectDB;
module.exports = app;
