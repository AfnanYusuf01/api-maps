const express = require('express');
const router = express.Router();
const db = require('../config/database');
const bcrypt = require('bcryptjs');

// Middleware untuk memeriksa login
const requireAuth = (req, res, next) => {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  next();
};

// Middleware untuk redirect jika sudah login
const redirectIfAuth = (req, res, next) => {
  if (req.session.user) {
    return res.redirect('/');
  }
  next();
};

// Helper function untuk generate access code
function generateAccessCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Halaman Register
router.get('/register', redirectIfAuth, (req, res) => {
  res.render('register', { 
    activePage: 'register',
    error: null,
    success: null
  });
});

// Proses Register
router.post('/register', redirectIfAuth, async (req, res) => {
  const { first_name, last_name, username, email, password, confirm_password, terms } = req.body;
  
  // Validasi input
  if (!first_name || !username || !email || !password || !confirm_password) {
    return res.render('register', {
      activePage: 'register',
      error: 'All fields are required',
      success: null
    });
  }
  
  if (password !== confirm_password) {
    return res.render('register', {
      activePage: 'register',
      error: 'Passwords do not match',
      success: null
    });
  }
  
  if (password.length < 6) {
    return res.render('register', {
      activePage: 'register',
      error: 'Password must be at least 6 characters long',
      success: null
    });
  }
  
  if (!terms) {
    return res.render('register', {
      activePage: 'register',
      error: 'You must agree to the terms and conditions',
      success: null
    });
  }
  
  try {
    // Check if username already exists
    const checkUserQuery = 'SELECT id FROM users WHERE username = ? OR email = ?';
    
    db.query(checkUserQuery, [username, email], async (checkErr, checkResults) => {
      if (checkErr) {
        console.error('Database error checking user:', checkErr);
        return res.render('register', {
          activePage: 'register',
          error: 'System error, please try again later',
          success: null
        });
      }
      
      if (checkResults.length > 0) {
        return res.render('register', {
          activePage: 'register',
          error: 'Username or email already exists',
          success: null
        });
      }
      
      // Hash password
      const hashedPassword = await bcrypt.hash(password, 12);
      const full_name = `${first_name} ${last_name || ''}`.trim();
      const access_code = generateAccessCode();
      
      // Insert new user
      const insertQuery = `
        INSERT INTO users (username, email, password, full_name, access_code, is_active, created_at) 
        VALUES (?, ?, ?, ?, ?, TRUE, NOW())
      `;
      
      db.query(insertQuery, [username, email, hashedPassword, full_name, access_code], (insertErr, insertResults) => {
        if (insertErr) {
          console.error('Error creating user:', insertErr);
          return res.render('register', {
            activePage: 'register',
            error: 'Error creating account, please try again',
            success: null
          });
        }
        
        // Auto login after registration
        req.session.user = {
          id: insertResults.insertId,
          username: username,
          email: email,
          full_name: full_name,
          access_code: access_code
        };
        
        return res.redirect('/');
      });
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.render('register', {
      activePage: 'register',
      error: 'System error, please try again later',
      success: null
    });
  }
});

// Halaman Login
router.get('/login', redirectIfAuth, (req, res) => {
  res.render('login', { 
    activePage: 'login',
    error: null 
  });
});

// Proses Login
router.post('/login', redirectIfAuth, (req, res) => {
  const { username, password } = req.body;
  
  // Query database untuk mencari user
  const query = 'SELECT * FROM users WHERE username = ? AND is_active = TRUE';
  
  db.query(query, [username], async (err, results) => {
    if (err) {
      console.error('Database error:', err);
      return res.render('login', {
        activePage: 'login',
        error: 'System error, please try again later'
      });
    }
    
    if (results.length === 0) {
      return res.render('login', {
        activePage: 'login',
        error: 'Invalid username or password'
      });
    }
    
    const user = results[0];
    
    try {
      // Verify password dengan bcrypt
      const isPasswordValid = await bcrypt.compare(password, user.password);
      
      if (!isPasswordValid) {
        // Fallback untuk demo accounts (tanpa bcrypt)
        if ((username === 'admin' && password === 'admin123') || 
            ((username === 'user1' || username === 'user2') && password === 'user123')) {
          // Password demo valid
        } else {
          return res.render('login', {
            activePage: 'login',
            error: 'Invalid username or password'
          });
        }
      }
      
      // Simpan user di session (tanpa password)
      req.session.user = {
        id: user.id,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
        access_code: user.access_code
      };
      
      return res.redirect('/');
    } catch (bcryptErr) {
      console.error('Password verification error:', bcryptErr);
      return res.render('login', {
        activePage: 'login',
        error: 'System error, please try again later'
      });
    }
  });
});

// Logout
router.get('/logout', (req, res) => {
  req.session.destroy((err) => {
    res.redirect('/login');
  });
});

// Halaman utama - HANYA tampilkan data user yang login
router.get('/', requireAuth, (req, res) => {
  const { search, category, kota, provinsi, min_rating } = req.query;
  const userId = req.session.user.id;
  
  // Build query berdasarkan parameter + filter by user_id
  let query = 'SELECT * FROM places WHERE user_id = ?';
  const params = [userId];
  
  if (search && search.trim() !== '') {
    query += ' AND (name LIKE ? OR address LIKE ?)';
    params.push(`%${search.trim()}%`, `%${search.trim()}%`);
  }
  
  if (category && category.trim() !== '') {
    query += ' AND category = ?';
    params.push(category.trim());
  }
  
  if (kota && kota.trim() !== '') {
    query += ' AND kota_kabupaten = ?';
    params.push(kota.trim());
  }
  
  if (provinsi && provinsi.trim() !== '') {
    query += ' AND provinsi = ?';
    params.push(provinsi.trim());
  }
  
  if (min_rating && min_rating.trim() !== '') {
    query += ' AND rating >= ?';
    params.push(parseFloat(min_rating.trim()));
  }
  
  query += ' ORDER BY rating DESC LIMIT 100';

  // Get filter options dan results sekaligus (HANYA data user ini)
  const filterQueries = [
    'SELECT DISTINCT category FROM places WHERE user_id = ? AND category IS NOT NULL AND category != "" ORDER BY category',
    'SELECT DISTINCT kota_kabupaten FROM places WHERE user_id = ? AND kota_kabupaten IS NOT NULL AND kota_kabupaten != "" ORDER BY kota_kabupaten',
    'SELECT DISTINCT provinsi FROM places WHERE user_id = ? AND provinsi IS NOT NULL AND provinsi != "" ORDER BY provinsi'
  ];

  Promise.all([
    new Promise((resolve, reject) => {
      db.query(filterQueries[0], [userId], (err, results) => {
        if (err) reject(err);
        else resolve(results.map(row => row.category).filter(Boolean));
      });
    }),
    new Promise((resolve, reject) => {
      db.query(filterQueries[1], [userId], (err, results) => {
        if (err) reject(err);
        else resolve(results.map(row => row.kota_kabupaten).filter(Boolean));
      });
    }),
    new Promise((resolve, reject) => {
      db.query(filterQueries[2], [userId], (err, results) => {
        if (err) reject(err);
        else resolve(results.map(row => row.provinsi).filter(Boolean));
      });
    }),
    new Promise((resolve, reject) => {
      db.query(query, params, (err, results) => {
        if (err) reject(err);
        else resolve(results || []);
      });
    })
  ])
  .then(([categories, kota_kabupaten, provinsi, places]) => {
    const filters = {
      categories: categories || [],
      kota_kabupaten: kota_kabupaten || [],
      provinsi: provinsi || []
    };

    const hasSearchParams = search || category || kota || provinsi || min_rating;

    res.render('index', { 
      places: places,
      filters,
      user: req.session.user,
      searchParams: { 
        search: search || '', 
        category: category || '', 
        kota: kota || '', 
        provinsi: provinsi || '', 
        min_rating: min_rating || '' 
      },
      activePage: 'home',
      hasSearchParams: !!hasSearchParams,
      filtersJson: JSON.stringify({
        categories: filters.categories,
        kota_kabupaten: filters.kota_kabupaten,
        provinsi: filters.provinsi
      })
    });
  })
  .catch(err => {
    console.error('Error fetching data:', err);
    res.render('index', { 
      places: [],
      filters: { categories: [], kota_kabupaten: [], provinsi: [] },
      user: req.session.user,
      searchParams: {},
      activePage: 'home',
      hasSearchParams: false,
      filtersJson: JSON.stringify({
        categories: [],
        kota_kabupaten: [],
        provinsi: []
      })
    });
  });
});

// Profile Page
router.get('/profile', requireAuth, (req, res) => {
  const userId = req.session.user.id;
  const success = req.query.success;
  
  // Get user stats
  const statsQuery = `
    SELECT 
      COUNT(*) as total_places,
      COUNT(DISTINCT category) as total_categories,
      COUNT(DISTINCT kota_kabupaten) as total_cities,
      COUNT(DISTINCT provinsi) as total_provinces,
      AVG(rating) as avg_rating
    FROM places 
    WHERE user_id = ?
  `;
  
  db.query(statsQuery, [userId], (err, results) => {
    if (err) {
      console.error('Error fetching user stats:', err);
      return res.render('profile', {
        activePage: 'profile',
        user: req.session.user,
        stats: null,
        error: 'Error loading profile data',
        success: null
      });
    }
    
    const stats = results[0] || {
      total_places: 0,
      total_categories: 0,
      total_cities: 0,
      total_provinces: 0,
      avg_rating: 0
    };

    // Pastikan avg_rating adalah number, bukan string atau null
    if (stats.avg_rating === null) {
      stats.avg_rating = 0;
    } else {
      stats.avg_rating = parseFloat(stats.avg_rating);
    }

    // Konversi semua field ke number untuk menghindari error
    stats.total_places = parseInt(stats.total_places) || 0;
    stats.total_categories = parseInt(stats.total_categories) || 0;
    stats.total_cities = parseInt(stats.total_cities) || 0;
    stats.total_provinces = parseInt(stats.total_provinces) || 0;
    
    res.render('profile', {
      activePage: 'profile',
      user: req.session.user,
      stats: stats,
      error: null,
      success: success || null
    });
  });
});

// Update Profile
router.post('/profile/update', requireAuth, (req, res) => {
  const { full_name, email } = req.body;
  const userId = req.session.user.id;
  
  const query = 'UPDATE users SET full_name = ?, email = ? WHERE id = ?';
  
  db.query(query, [full_name, email, userId], (err, result) => {
    if (err) {
      console.error('Error updating profile:', err);
      return res.render('profile', {
        activePage: 'profile',
        user: req.session.user,
        stats: null,
        error: 'Error updating profile',
        success: null
      });
    }
    
    // Update session
    req.session.user.full_name = full_name;
    req.session.user.email = email;
    
    res.redirect('/profile?success=Profile updated successfully');
  });
});

// API endpoints untuk search (HANYA data user yang login)
router.get('/api/search-places', requireAuth, (req, res) => {
  const { q } = req.query;
  const userId = req.session.user.id;
  
  console.log('API Search Places called with query:', q);
  
  if (!q || q.trim() === '') {
    return res.json([]);
  }

  const searchTerm = q.trim();
  
  const query = `
    SELECT name, address, kota_kabupaten, provinsi, category 
    FROM places 
    WHERE user_id = ? AND name LIKE ? 
    ORDER BY name ASC
    LIMIT 10
  `;
  
  const params = [userId, `%${searchTerm}%`];
  
  db.query(query, params, (err, results) => {
    if (err) {
      console.error('Database error in search-places:', err);
      return res.status(500).json({ 
        error: 'Database error',
        message: err.message 
      });
    }
    
    res.json(results || []);
  });
});

router.get('/api/search-exact', requireAuth, (req, res) => {
  const { name } = req.query;
  const userId = req.session.user.id;
  
  if (!name || name.trim() === '') {
    return res.json([]);
  }

  const query = `
    SELECT * FROM places 
    WHERE user_id = ? AND name LIKE ? 
    ORDER BY rating DESC
    LIMIT 50
  `;
  
  const searchTerm = `%${name.trim()}%`;
  
  db.query(query, [userId, searchTerm], (err, results) => {
    if (err) {
      console.error('Error searching exact places:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    res.json(results || []);
  });
});

// Halaman Edit Place
router.get('/places/:id/edit', requireAuth, (req, res) => {
  const { id } = req.params;
  const userId = req.session.user.id;

  // Ambil data place yang akan diedit
  const query = 'SELECT * FROM places WHERE id = ? AND user_id = ?';
  
  db.query(query, [id, userId], (err, results) => {
    if (err) {
      console.error('Error fetching place:', err);
      req.flash = req.flash || function() { return []; };
      req.flash('error', 'Error loading place data');
      return res.redirect('/');
    }
    
    if (results.length === 0) {
      req.flash = req.flash || function() { return []; };
      req.flash('error', 'Place not found or access denied');
      return res.redirect('/');
    }
    
    const place = results[0];
    
    // Get categories untuk dropdown
    const categoriesQuery = `
      SELECT DISTINCT category 
      FROM places 
      WHERE user_id = ? AND category IS NOT NULL AND category != "" 
      ORDER BY category
    `;
    
    db.query(categoriesQuery, [userId], (categoriesErr, categoriesResults) => {
      if (categoriesErr) {
        console.error('Error fetching categories:', categoriesErr);
      }
      
      const categories = categoriesResults ? categoriesResults.map(row => row.category) : [];
      
      res.render('edit-place', {
        activePage: 'home',
        user: req.session.user,
        place: place,
        categories: categories,
        error: null
      });
    });
  });
});

// Process Update Place
router.post('/places/:id/update', requireAuth, (req, res) => {
  const { id } = req.params;
  const userId = req.session.user.id;
  const {
    name,
    address,
    kota_kabupaten,
    provinsi,
    category,
    rating,
    reviews,
    phone,
    website,
    maps_link
  } = req.body;

  // Validasi required fields
  if (!name || !address) {
    req.flash = req.flash || function() { return []; };
    req.flash('error', 'Name and address are required');
    return res.redirect(`/places/${id}/edit`);
  }

  // Cek apakah place milik user yang sedang login
  const checkOwnershipQuery = 'SELECT id FROM places WHERE id = ? AND user_id = ?';
  
  db.query(checkOwnershipQuery, [id, userId], (checkErr, checkResults) => {
    if (checkErr) {
      console.error('Error checking ownership:', checkErr);
      req.flash = req.flash || function() { return []; };
      req.flash('error', 'Error checking ownership');
      return res.redirect(`/places/${id}/edit`);
    }
    
    if (checkResults.length === 0) {
      req.flash = req.flash || function() { return []; };
      req.flash('error', 'Place not found or access denied');
      return res.redirect('/');
    }

    // Update place
    const updateQuery = `
      UPDATE places 
      SET name = ?, address = ?, kota_kabupaten = ?, provinsi = ?, category = ?, 
          rating = ?, reviews = ?, phone = ?, website = ?, maps_link = ?
      WHERE id = ? AND user_id = ?
    `;
    
    const params = [
      name.trim(),
      address.trim(),
      kota_kabupaten ? kota_kabupaten.trim() : null,
      provinsi ? provinsi.trim() : null,
      category ? category.trim() : null,
      rating ? parseFloat(rating) : null,
      reviews ? parseInt(reviews) : null,
      phone ? phone.trim() : null,
      website ? website.trim() : null,
      maps_link ? maps_link.trim() : null,
      id,
      userId
    ];
    
    db.query(updateQuery, params, (err, result) => {
      if (err) {
        console.error('Error updating place:', err);
        req.flash = req.flash || function() { return []; };
        req.flash('error', 'Error updating place');
        return res.redirect(`/places/${id}/edit`);
      }
      
      req.flash = req.flash || function() { return []; };
      req.flash('success', 'Place updated successfully');
      res.redirect('/');
    });
  });
});

// Delete Place
router.post('/places/:id/delete', requireAuth, (req, res) => {
  const { id } = req.params;
  const userId = req.session.user.id;

  // Cek apakah place milik user yang sedang login
  const checkOwnershipQuery = 'SELECT id FROM places WHERE id = ? AND user_id = ?';
  
  db.query(checkOwnershipQuery, [id, userId], (checkErr, checkResults) => {
    if (checkErr) {
      console.error('Error checking ownership:', checkErr);
      return res.status(500).json({ success: false, error: 'Error checking ownership' });
    }
    
    if (checkResults.length === 0) {
      return res.status(404).json({ success: false, error: 'Place not found or access denied' });
    }

    // Delete place
    const deleteQuery = 'DELETE FROM places WHERE id = ? AND user_id = ?';
    
    db.query(deleteQuery, [id, userId], (err, result) => {
      if (err) {
        console.error('Error deleting place:', err);
        return res.status(500).json({ success: false, error: 'Error deleting place' });
      }
      
      res.json({ success: true, message: 'Place deleted successfully' });
    });
  });
});

module.exports = router;