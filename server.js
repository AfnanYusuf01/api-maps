const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const cors = require('cors');
const session = require('express-session');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// CORS Configuration
app.use(cors({
  origin: function (origin, callback) {
    // Izinkan requests tanpa origin (seperti mobile apps, postman, atau extension)
    if (!origin) return callback(null, true);
    
    // Izinkan semua origins untuk development
    if (process.env.NODE_ENV === 'development') {
      return callback(null, true);
    }
    
    // Untuk production, tentukan origins yang diizinkan
    const allowedOrigins = [
      'chrome-extension://cgjaidcacpmbjhhhdjiejeciojhokkhn',
      'http://localhost:3000',
      'http://127.0.0.1:3000'
    ];
    
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    } else {
      return callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Access-Code']
}));

// Session middleware
app.use(session({
  secret: process.env.SESSION_SECRET || 'maps-scraper-secret-key-2024',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000, // 24 jam
    httpOnly: true
  },
  name: 'maps_scraper_session'
}));

// Middleware
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files dari folder public
app.use(express.static(path.join(__dirname, 'public')));

// Set view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Simple flash message implementation
app.use((req, res, next) => {
  if (!req.session.messages) {
    req.session.messages = [];
  }
  
  req.flash = function(type, message) {
    req.session.messages.push({ type, message });
  };
  
  // Make flash messages available to templates
  res.locals.messages = req.session.messages || [];
  req.session.messages = [];
  
  next();
});

// Middleware untuk menyediakan user data ke semua views
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.currentPath = req.path;
  next();
});

// Middleware untuk log requests (opsional, untuk debugging)
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path} - User: ${req.session.user ? req.session.user.username : 'Guest'}`);
  next();
});

// Routes
app.use('/api', require('./routes/api'));
app.use('/', require('./routes/web'));

// Handle preflight requests
app.options('*', cors());

// Root redirect
app.get('/', (req, res) => {
  if (req.session.user) {
    res.redirect('/');
  } else {
    res.redirect('/login');
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// 404 handler untuk API
app.use('/api/*', (req, res) => {
  res.status(404).json({
    error: 'API endpoint not found',
    path: req.originalUrl,
    method: req.method
  });
});

// 404 handler untuk web
app.use((req, res) => {
  if (req.accepts('html')) {
    res.status(404).render('404', {
      title: 'Page Not Found',
      user: req.session.user || null,
      activePage: null
    });
  } else if (req.accepts('json')) {
    res.status(404).json({ error: 'Page not found' });
  } else {
    res.status(404).send('Page not found');
  }
});

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error('Global Error Handler:', err.stack);
  
  // CORS error
  if (err.message.includes('CORS')) {
    return res.status(403).json({
      error: 'CORS Error',
      message: 'Request not allowed from this origin'
    });
  }
  
  // Session error
  if (err.message.includes('session')) {
    return res.status(500).json({
      error: 'Session Error',
      message: 'There was a problem with your session'
    });
  }
  
  // Default error
  const errorResponse = {
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong!',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  };
  
  if (req.accepts('html')) {
    res.status(500).render('error', {
      title: 'Server Error',
      error: errorResponse,
      user: req.session.user || null,
      activePage: null
    });
  } else {
    res.status(500).json(errorResponse);
  }
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});

// Unhandled promise rejection handler
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Uncaught exception handler
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`
🚀 Maps Scraper Server is running!
📍 Local: http://localhost:${PORT}
🌍 Environment: ${process.env.NODE_ENV || 'development'}
📊 Session Secret: ${process.env.SESSION_SECRET ? 'Set' : 'Using default'}
🔧 CORS: Enabled for development
👤 Demo Accounts:
   - Admin: admin / admin123 (Access Code: ADMIN123)
   - User1: user1 / user123 (Access Code: USER001)
   - User2: user2 / user123 (Access Code: USER002)
   - User3: user3 / user123 (Access Code: USER003)
  `);
});

// Export app untuk testing
module.exports = { app, server };