const express = require('express');
const router = express.Router();
const db = require('../config/database');

// Middleware untuk memeriksa authentication
const requireAuth = (req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
};

// Middleware untuk extension API (menggunakan access code)
const requireAccessCode = (req, res, next) => {
  const accessCode = req.headers['x-access-code'] || req.body.access_code;
  
  if (!accessCode) {
    return res.status(401).json({ error: 'Access code required' });
  }
  
  const query = 'SELECT * FROM users WHERE access_code = ? AND is_active = TRUE';
  db.query(query, [accessCode], (err, results) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (results.length === 0) {
      return res.status(401).json({ error: 'Invalid access code' });
    }
    
    req.user = results[0];
    next();
  });
};

// ===== AUTH ENDPOINTS =====

// Login untuk web
router.post('/auth/login', (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }
  
  const query = 'SELECT * FROM users WHERE username = ? AND is_active = TRUE';
  db.query(query, [username], (err, results) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (results.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const user = results[0];
    
    // Untuk demo, gunakan password sederhana
    if (password === 'admin123' && username === 'admin') {
      // Password cocok untuk admin
    } else if (password === 'user123' && (username === 'user1' || username === 'user2')) {
      // Password cocok untuk user1/user2
    } else {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Simpan user di session (tanpa password)
    req.session.user = {
      id: user.id,
      username: user.username,
      email: user.email,
      full_name: user.full_name,
      access_code: user.access_code
    };
    
    res.json({
      message: 'Login successful',
      user: req.session.user
    });
  });
});

// Logout untuk web
router.post('/auth/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.json({ message: 'Logout successful' });
  });
});

// Verifikasi kode akses untuk extension
router.post('/auth/verify-access-code', (req, res) => {
  const { access_code } = req.body;
  
  console.log('Verifying access code:', access_code);
  
  if (!access_code) {
    return res.status(400).json({ 
      success: false, 
      error: 'Access code is required' 
    });
  }

  const query = `
    SELECT id, username, email, full_name, access_code, is_active 
    FROM users 
    WHERE access_code = ? AND is_active = TRUE
  `;
  
  db.query(query, [access_code.trim()], (err, results) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ 
        success: false, 
        error: 'Database error' 
      });
    }
    
    if (results.length === 0) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid access code or user inactive' 
      });
    }
    
    const user = results[0];
    
    // Update last extension use timestamp
    const updateQuery = `
      UPDATE users 
      SET last_extension_use = CURRENT_TIMESTAMP 
      WHERE id = ?
    `;
    
    db.query(updateQuery, [user.id], (updateErr) => {
      if (updateErr) {
        console.error('Error updating last use:', updateErr);
      }
      
      // Return user info tanpa data sensitif
      res.json({
        success: true,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          full_name: user.full_name,
          access_code: user.access_code
        }
      });
    });
  });
});

// ===== PLACES ENDPOINTS =====

// GET all places dengan filter dan OTOMATIS filter by user
router.get('/places', requireAuth, (req, res) => {
  const { search, category, kota, provinsi, min_rating, page = 1, limit = 20 } = req.query;
  const userId = req.session.user.id;
  
  let query = 'SELECT * FROM places WHERE user_id = ?';
  const params = [userId];
  
  if (search) {
    query += ' AND (name LIKE ? OR address LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  
  if (category) {
    query += ' AND category = ?';
    params.push(category);
  }
  
  if (kota) {
    query += ' AND kota_kabupaten = ?';
    params.push(kota);
  }
  
  if (provinsi) {
    query += ' AND provinsi = ?';
    params.push(provinsi);
  }
  
  if (min_rating) {
    query += ' AND rating >= ?';
    params.push(parseFloat(min_rating));
  }
  
  // Hitung total data untuk pagination
  let countQuery = 'SELECT COUNT(*) as total FROM places WHERE user_id = ?';
  const countParams = [userId];
  
  if (search) {
    countQuery += ' AND (name LIKE ? OR address LIKE ?)';
    countParams.push(`%${search}%`, `%${search}%`);
  }
  
  if (category) {
    countQuery += ' AND category = ?';
    countParams.push(category);
  }
  
  if (kota) {
    countQuery += ' AND kota_kabupaten = ?';
    countParams.push(kota);
  }
  
  if (provinsi) {
    countQuery += ' AND provinsi = ?';
    countParams.push(provinsi);
  }
  
  if (min_rating) {
    countQuery += ' AND rating >= ?';
    countParams.push(parseFloat(min_rating));
  }
  
  // Tambahkan pagination
  const offset = (page - 1) * limit;
  query += ' ORDER BY rating DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), offset);
  
  db.query(countQuery, countParams, (countErr, countResult) => {
    if (countErr) {
      return res.status(500).json({ error: countErr.message });
    }
    
    db.query(query, params, (err, results) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.json({
        data: results,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult[0].total,
          totalPages: Math.ceil(countResult[0].total / limit)
        }
      });
    });
  });
});

// GET unique values untuk filter (HANYA data user yang login)
router.get('/filters', requireAuth, (req, res) => {
  const userId = req.session.user.id;
  
  const queries = [
    `SELECT DISTINCT category FROM places WHERE user_id = ? AND category IS NOT NULL ORDER BY category`,
    `SELECT DISTINCT kota_kabupaten FROM places WHERE user_id = ? AND kota_kabupaten IS NOT NULL ORDER BY kota_kabupaten`,
    `SELECT DISTINCT provinsi FROM places WHERE user_id = ? AND provinsi IS NOT NULL ORDER BY provinsi`
  ];
  
  Promise.all([
    new Promise((resolve, reject) => {
      db.query(queries[0], [userId], (err, results) => {
        if (err) reject(err);
        else resolve(results.map(row => row.category));
      });
    }),
    new Promise((resolve, reject) => {
      db.query(queries[1], [userId], (err, results) => {
        if (err) reject(err);
        else resolve(results.map(row => row.kota_kabupaten));
      });
    }),
    new Promise((resolve, reject) => {
      db.query(queries[2], [userId], (err, results) => {
        if (err) reject(err);
        else resolve(results.map(row => row.provinsi));
      });
    })
  ])
  .then(([categories, kota_kabupaten, provinsi]) => {
    res.json({
      categories: categories || [],
      kota_kabupaten: kota_kabupaten || [],
      provinsi: provinsi || []
    });
  })
  .catch(err => {
    console.error('Error fetching filters:', err);
    res.status(500).json({ 
      error: 'Error fetching filters',
      categories: [],
      kota_kabupaten: [],
      provinsi: []
    });
  });
});

// POST new place data dari Chrome extension - DENGAN ACCESS CODE
router.post('/places', requireAccessCode, (req, res) => {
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
    return res.status(400).json({ error: 'Name and address are required' });
  }
  
  const userId = req.user.id;
  
  // CEK APAKAH DATA SUDAH ADA BERDASARKAN NAMA, ALAMAT, DAN USER_ID
  const checkDuplicateQuery = `
    SELECT id FROM places 
    WHERE name = ? AND address = ? AND user_id = ?
  `;
  
  db.query(checkDuplicateQuery, [name.trim(), address.trim(), userId], (checkErr, checkResults) => {
    if (checkErr) {
      console.error('Error checking duplicate:', checkErr);
      return res.status(500).json({ error: 'Error checking duplicate data' });
    }
    
    // Jika data sudah ada, kembalikan error
    if (checkResults.length > 0) {
      return res.status(409).json({ 
        error: 'Data already exists',
        message: 'A place with the same name and address already exists in your database',
        existingId: checkResults[0].id
      });
    }
    
    // Jika data belum ada, lakukan insert
    const insertQuery = `
      INSERT INTO places 
      (user_id, name, address, kota_kabupaten, provinsi, category, rating, reviews, phone, website, maps_link) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const params = [
      userId,
      name.trim(),
      address.trim(),
      kota_kabupaten ? kota_kabupaten.trim() : null,
      provinsi ? provinsi.trim() : null,
      category ? category.trim() : null,
      rating ? parseFloat(rating) : null,
      reviews ? parseInt(reviews) : null,
      phone ? phone.trim() : null,
      website ? website.trim() : null,
      maps_link ? maps_link.trim() : null
    ];
    
    db.query(insertQuery, params, (err, result) => {
      if (err) {
        console.error('Error inserting data:', err);
        return res.status(500).json({ error: err.message });
      }
      
      res.status(201).json({
        success: true,
        message: 'Place added successfully',
        id: result.insertId
      });
    });
  });
});

// GET place by ID - HANYA bisa akses data milik sendiri
router.get('/places/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const userId = req.session.user.id;
  
  db.query('SELECT * FROM places WHERE id = ? AND user_id = ?', [id, userId], (err, results) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (results.length === 0) {
      return res.status(404).json({ error: 'Place not found' });
    }
    
    res.json(results[0]);
  });
});

module.exports = router;