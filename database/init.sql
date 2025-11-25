-- Buat database jika belum ada
CREATE DATABASE IF NOT EXISTS maps_scraper;
USE maps_scraper;

-- Hapus procedure jika sudah ada (untuk avoid error)
DROP PROCEDURE IF EXISTS AddPlace;
DROP VIEW IF EXISTS user_statistics;
DROP VIEW IF EXISTS dashboard_data;
DROP VIEW IF EXISTS place_duplicate_check;

-- Tabel users
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  access_code VARCHAR(50) NOT NULL UNIQUE,
  full_name VARCHAR(255),
  is_active BOOLEAN DEFAULT TRUE,
  extension_installed BOOLEAN DEFAULT FALSE,
  last_extension_use TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_access_code (access_code),
  INDEX idx_username (username),
  INDEX idx_is_active (is_active)
);

-- Tabel places
CREATE TABLE IF NOT EXISTS places (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  address TEXT,
  kota_kabupaten VARCHAR(100),
  provinsi VARCHAR(100),
  category VARCHAR(100),
  rating DECIMAL(3,1),
  reviews INT,
  phone VARCHAR(50),
  website VARCHAR(255),
  maps_link TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_category (category),
  INDEX idx_kota (kota_kabupaten),
  INDEX idx_provinsi (provinsi),
  INDEX idx_rating (rating),
  INDEX idx_created_at (created_at),
  INDEX idx_name (name)
);

-- Insert sample users
INSERT INTO users (username, email, password, access_code, full_name) VALUES
('admin', 'admin@maps-scraper.com', 'admin123', 'ADMIN123', 'Administrator System'),
('user1', 'user1@example.com', 'user123', 'USER001', 'John Doe'),
('user2', 'user2@example.com', 'user123', 'USER002', 'Jane Smith'),
('user3', 'user3@example.com', 'user123', 'USER003', 'Bob Wilson');

-- Insert sample places untuk admin (user_id = 1)
INSERT INTO places (user_id, name, address, kota_kabupaten, provinsi, category, rating, reviews, phone, website, maps_link) VALUES
(1, 'Rumah Sakit Umum Daerah Linggajati', 'Jl. Linggajati No.1, Kuningan, Jawa Barat', 'Kuningan', 'Jawa Barat', 'Rumah Sakit Umum', 4.2, 585, '+62 234 5678', 'http://rsulinggajati.com', 'https://maps.google.com/?q=Rumah+Sakit+Umum+Daerah+Linggajati'),
(1, 'RS Mitra Keluarga Cileunyi', 'Jl. Raya Cileunyi No.1, Bandung, Jawa Barat', 'Bandung', 'Jawa Barat', 'Rumah Sakit', 4.5, 1200, '+62 222 3333', 'http://mitrakeluarga.com', 'https://maps.google.com/?q=RS+Mitra+Kelurga+Cileunyi'),
(1, 'Klinik Sehat Sentosa', 'Jl. Merdeka No.45, Jakarta Pusat', 'Jakarta Pusat', 'DKI Jakarta', 'Klinik', 4.0, 234, '+62 211 4455', 'http://kliniksehat.com', 'https://maps.google.com/?q=Klinik+Sehat+Sentosa'),
(1, 'Apotek Kimia Farma Sudirman', 'Jl. Sudirman No.88, Surabaya, Jawa Timur', 'Surabaya', 'Jawa Timur', 'Apotek', 4.3, 567, '+62 311 6677', 'http://kimiafarma.com', 'https://maps.google.com/?q=Apotek+Kimia+Farma+Sudirman'),
(1, 'Puskesmas Ciputat', 'Jl. Raya Ciputat No.12, Tangerang Selatan', 'Tangerang Selatan', 'Banten', 'Puskesmas', 3.8, 123, '+62 211 8899', 'http://puskesmasciputat.com', 'https://maps.google.com/?q=Puskesmas+Ciputat');

-- Insert sample places untuk user1 (user_id = 2)
INSERT INTO places (user_id, name, address, kota_kabupaten, provinsi, category, rating, reviews, phone, website, maps_link) VALUES
(2, 'RS Siloam Bogor', 'Jl. Jend. Sudirman No.239, Bogor, Jawa Barat', 'Bogor', 'Jawa Barat', 'Rumah Sakit', 4.6, 890, '+62 251 1234', 'http://siloamhospitals.com', 'https://maps.google.com/?q=RS+Siloam+Bogor'),
(2, 'Klinik Utama Medika', 'Jl. Gatot Subroto No.56, Jakarta Selatan', 'Jakarta Selatan', 'DKI Jakarta', 'Klinik', 4.1, 156, '+62 211 5566', 'http://klinikutamamedika.com', 'https://maps.google.com/?q=Klinik+Utama+Medika'),
(2, 'Apotek Guardian Plaza Senayan', 'Plaza Senayan Lt. 2, Jakarta Pusat', 'Jakarta Pusat', 'DKI Jakarta', 'Apotek', 4.4, 278, '+62 211 7788', 'http://guardian.com', 'https://maps.google.com/?q=Apotek+Guardian+Plaza+Senayan'),
(2, 'RS Premier Bintaro', 'Jl. MH. Thamrin No.1, Bintaro, Tangerang', 'Tangerang', 'Banten', 'Rumah Sakit', 4.7, 645, '+62 211 9900', 'http://premierhospital.com', 'https://maps.google.com/?q=RS+Premier+Bintaro'),
(2, 'Puskesmas Kebon Jeruk', 'Jl. Kebon Jeruk Raya No.25, Jakarta Barat', 'Jakarta Barat', 'DKI Jakarta', 'Puskesmas', 3.9, 89, '+62 211 1122', 'http://puskesmaskebonjeruk.com', 'https://maps.google.com/?q=Puskesmas+Kebon+Jeruk');

-- Insert sample places untuk user2 (user_id = 3)
INSERT INTO places (user_id, name, address, kota_kabupaten, provinsi, category, rating, reviews, phone, website, maps_link) VALUES
(3, 'RS Hasan Sadikin Bandung', 'Jl. Pasteur No.38, Bandung, Jawa Barat', 'Bandung', 'Jawa Barat', 'Rumah Sakit', 4.8, 1500, '+62 222 4455', 'http://rshasan-sadikin.com', 'https://maps.google.com/?q=RS+Hasan+Sadikin'),
(3, 'Klinik Dharma Medika', 'Jl. Pahlawan No.12, Semarang, Jawa Tengah', 'Semarang', 'Jawa Tengah', 'Klinik', 4.2, 187, '+62 244 6677', 'http://dharmamedika.com', 'https://maps.google.com/?q=Klinik+Dharma+Medika'),
(3, 'Apotek Century Tunjungan Plaza', 'Tunjungan Plaza Lt. 3, Surabaya', 'Surabaya', 'Jawa Timur', 'Apotek', 4.5, 342, '+62 311 8899', 'http://centuryfarma.com', 'https://maps.google.com/?q=Apotek+Century+Tunjungan'),
(3, 'RS Dr. Kariadi Semarang', 'Jl. Dr. Sutomo No.16, Semarang', 'Semarang', 'Jawa Tengah', 'Rumah Sakit', 4.6, 876, '+62 244 0011', 'http://rskariadi.com', 'https://maps.google.com/?q=RS+Dr+Kariadi'),
(3, 'Puskesmas Tegal Parang', 'Jl. Tegal Parang No.5, Jakarta Selatan', 'Jakarta Selatan', 'DKI Jakarta', 'Puskesmas', 4.0, 67, '+62 211 2233', 'http://puskesmastegalparang.com', 'https://maps.google.com/?q=Puskesmas+Tegal+Parang');

-- Insert sample places untuk user3 (user_id = 4)
INSERT INTO places (user_id, name, address, kota_kabupaten, provinsi, category, rating, reviews, phone, website, maps_link) VALUES
(4, 'RS Mayapada Jakarta', 'Jl. Mayapada No.1, Jakarta Selatan', 'Jakarta Selatan', 'DKI Jakarta', 'Rumah Sakit', 4.9, 1200, '+62 211 3344', 'http://mayapadahospital.com', 'https://maps.google.com/?q=RS+Mayapada+Jakarta'),
(4, 'Klinik Bunda Menteng', 'Jl. Menteng Raya No.45, Jakarta Pusat', 'Jakarta Pusat', 'DKI Jakarta', 'Klinik', 4.3, 245, '+62 211 5566', 'http://klinikbunda.com', 'https://maps.google.com/?q=Klinik+Bunda+Menteng'),
(4, 'Apotek K-24 Thamrin', 'Jl. MH. Thamrin No.10, Jakarta Pusat', 'Jakarta Pusat', 'DKI Jakarta', 'Apotek', 4.4, 189, '+62 211 7788', 'http://k24.com', 'https://maps.google.com/?q=Apotek+K24+Thamrin'),
(4, 'RS Pondok Indah', 'Jl. Metro Duta No.1, Jakarta Selatan', 'Jakarta Selatan', 'DKI Jakarta', 'Rumah Sakit', 4.8, 980, '+62 211 9900', 'http://rspondokindah.com', 'https://maps.google.com/?q=RS+Pondok+Indah'),
(4, 'Puskesmas Palmerah', 'Jl. Palmerah Barat No.15, Jakarta Barat', 'Jakarta Barat', 'DKI Jakarta', 'Puskesmas', 3.7, 45, '+62 211 1122', 'http://puskesmaspalmerah.com', 'https://maps.google.com/?q=Puskesmas+Palmerah');

-- Buat view untuk statistics yang sudah dikoreksi (DENGAN access_code)
CREATE OR REPLACE VIEW user_statistics AS
SELECT 
    u.id as user_id,
    u.username,
    u.full_name,
    u.access_code,  -- Tambahkan kolom ini
    COUNT(p.id) as total_places,
    COUNT(DISTINCT p.category) as total_categories,
    COUNT(DISTINCT p.kota_kabupaten) as total_cities,
    COUNT(DISTINCT p.provinsi) as total_provinces,
    AVG(p.rating) as avg_rating,
    MAX(p.created_at) as last_place_added
FROM users u
LEFT JOIN places p ON u.id = p.user_id
WHERE u.is_active = TRUE
GROUP BY u.id, u.username, u.full_name, u.access_code;

-- Buat stored procedure untuk menambah place dengan delimiter yang benar
DELIMITER $$

CREATE PROCEDURE AddPlace(
    IN p_user_id INT,
    IN p_name VARCHAR(255),
    IN p_address TEXT,
    IN p_kota_kabupaten VARCHAR(100),
    IN p_provinsi VARCHAR(100),
    IN p_category VARCHAR(100),
    IN p_rating DECIMAL(3,1),
    IN p_reviews INT,
    IN p_phone VARCHAR(50),
    IN p_website VARCHAR(255),
    IN p_maps_link TEXT
)
BEGIN
    DECLARE existing_count INT;
    
    -- Cek duplikasi
    SELECT COUNT(*) INTO existing_count 
    FROM places 
    WHERE user_id = p_user_id 
    AND name = p_name 
    AND address = p_address;
    
    IF existing_count = 0 THEN
        INSERT INTO places (
            user_id, name, address, kota_kabupaten, provinsi, 
            category, rating, reviews, phone, website, maps_link
        ) VALUES (
            p_user_id, p_name, p_address, p_kota_kabupaten, p_provinsi,
            p_category, p_rating, p_reviews, p_phone, p_website, p_maps_link
        );
        
        SELECT LAST_INSERT_ID() as new_place_id;
    ELSE
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Place already exists for this user';
    END IF;
END$$

DELIMITER ;

-- Buat view untuk dashboard data
CREATE OR REPLACE VIEW dashboard_data AS
SELECT 
    p.*,
    u.username,
    u.full_name,
    u.access_code
FROM places p
JOIN users u ON p.user_id = u.id
WHERE u.is_active = TRUE;

-- Tabel untuk logs activity
CREATE TABLE IF NOT EXISTS user_activity_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    activity_type VARCHAR(50) NOT NULL,
    description TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_activity_type (activity_type),
    INDEX idx_created_at (created_at)
);

-- Insert sample activity logs
INSERT INTO user_activity_logs (user_id, activity_type, description, ip_address) VALUES
(1, 'LOGIN', 'User logged in successfully', '192.168.1.100'),
(2, 'PLACE_ADDED', 'Added new place: RS Siloam Bogor', '192.168.1.101'),
(3, 'LOGIN', 'User logged in successfully', '192.168.1.102'),
(1, 'PLACE_ADDED', 'Added new place: Klinik Sehat Sentosa', '192.168.1.100'),
(4, 'EXTENSION_ACCESS', 'Chrome extension accessed with access code', '192.168.1.103');

-- Tampilkan informasi tentang data yang telah diinsert
SELECT 
    'Database Setup Complete' as message,
    (SELECT COUNT(*) FROM users) as total_users,
    (SELECT COUNT(*) FROM places) as total_places,
    (SELECT COUNT(*) FROM user_activity_logs) as total_activity_logs;

-- Tampilkan user statistics (sekarang sudah bisa karena ada access_code)
SELECT 
    username,
    full_name,
    access_code,
    total_places,
    total_categories,
    total_cities,
    total_provinces,
    ROUND(avg_rating, 2) as average_rating
FROM user_statistics
ORDER BY total_places DESC;

-- Tampilkan sample data untuk verifikasi
SELECT '=== USERS ===' as info;
SELECT id, username, access_code, full_name FROM users;

SELECT '=== PLACES COUNT PER USER ===' as info;
SELECT u.username, COUNT(p.id) as total_places 
FROM users u 
LEFT JOIN places p ON u.id = p.user_id 
GROUP BY u.username 
ORDER BY total_places DESC;

SELECT '=== SAMPLE PLACES ===' as info;
SELECT u.username, p.name, p.category, p.rating 
FROM places p 
JOIN users u ON p.user_id = u.id 
LIMIT 10;