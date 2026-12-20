CREATE DATABASE IF NOT EXISTS canteen_db CHARACTER SET utf8mb4;
USE canteen_db;

CREATE TABLE IF NOT EXISTS admins (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  email      VARCHAR(255) NOT NULL UNIQUE,
  password   VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  section    ENUM('vegetables', 'masalas', 'biscuits', 'liquid', 'dairy_grains') NOT NULL,
  sku        VARCHAR(50) NOT NULL UNIQUE,
  name       VARCHAR(150) NOT NULL,
  storage    ENUM('Chilled', 'Ambient') NULL,
  qty        DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  threshold  DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  unit       ENUM('kg', 'g', 'packs', 'boxes', 'L', 'mL', 'bottles') NOT NULL,
  expiry     DATE NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT IGNORE INTO inventory_items (section, sku, name, storage, qty, threshold, unit, expiry) VALUES
  -- 1. Fresh Vegetables (7 items)
  ('vegetables', 'SLD-VEG-01', 'Ladyfinger (Bhindi)', NULL, 10.00, 5.00, 'kg', '2026-12-18'),
  ('vegetables', 'SLD-VEG-02', 'Potato (Aloo)', NULL, 35.00, 12.00, 'kg', '2027-01-12'),
  ('vegetables', 'SLD-VEG-03', 'Tomato (Tamatar)', NULL, 0.00, 8.00, 'kg', NULL),
  ('vegetables', 'SLD-VEG-04', 'Onion (Pyaz)', NULL, 28.00, 10.00, 'kg', '2027-01-20'),
  ('vegetables', 'SLD-VEG-05', 'Cauliflower (Phool Gobhi)', NULL, 4.00, 6.00, 'kg', '2026-12-16'),
  ('vegetables', 'SLD-VEG-06', 'Spinach (Palak)', NULL, 6.50, 4.00, 'kg', '2026-12-15'),
  ('vegetables', 'SLD-VEG-07', 'Green Chili (Hari Mirch)', NULL, 1.20, 2.00, 'kg', '2026-12-19'),

  -- 2. Indian Masalas & Spices (10 items)
  ('masalas', 'SLD-MSL-01', 'Jeera (Cumin Seeds)', NULL, 2.50, 1.00, 'kg', '2027-11-30'),
  ('masalas', 'SLD-MSL-02', 'Lal Mirch Powder (Red Chili)', NULL, 3.00, 1.50, 'kg', '2027-10-15'),
  ('masalas', 'SLD-MSL-03', 'Haldi Powder (Turmeric)', NULL, 0.80, 1.50, 'kg', '2027-09-15'),
  ('masalas', 'SLD-MSL-04', 'Dhania Powder (Coriander)', NULL, 4.00, 1.50, 'kg', '2027-10-01'),
  ('masalas', 'SLD-MSL-05', 'Garam Masala', NULL, 0.00, 1.00, 'kg', NULL),
  ('masalas', 'SLD-MSL-06', 'Rai / Sarson (Mustard Seeds)', NULL, 2.00, 1.00, 'kg', '2027-11-20'),
  ('masalas', 'SLD-MSL-07', 'Hing (Asafoetida)', NULL, 0.25, 0.30, 'kg', '2027-08-10'),
  ('masalas', 'SLD-MSL-08', 'Kashmiri Lal Mirch', NULL, 2.20, 1.00, 'kg', '2027-10-25'),
  ('masalas', 'SLD-MSL-09', 'Amchur Powder', NULL, 1.50, 0.75, 'kg', '2027-07-30'),
  ('masalas', 'SLD-MSL-10', 'Kasuri Methi', NULL, 0.00, 0.50, 'kg', NULL),

  -- 3. Biscuits & Packaged Tea Snacks (6 items)
  ('biscuits', 'SLD-BSC-01', 'Parle-G Glucose Biscuits', NULL, 45.00, 20.00, 'packs', '2027-05-15'),
  ('biscuits', 'SLD-BSC-02', 'Britannia Good Day Cashew', NULL, 12.00, 15.00, 'packs', '2027-04-22'),
  ('biscuits', 'SLD-BSC-03', 'Britannia Marie Gold', NULL, 30.00, 15.00, 'packs', '2027-06-10'),
  ('biscuits', 'SLD-BSC-04', 'Sunfeast Dark Fantasy', NULL, 0.00, 10.00, 'packs', NULL),
  ('biscuits', 'SLD-BSC-05', 'Monaco Salted Biscuits', NULL, 22.00, 12.00, 'packs', '2027-05-01'),
  ('biscuits', 'SLD-BSC-06', 'Rusk / Toast Tea Packs', NULL, 8.00, 12.00, 'packs', '2027-02-18'),

  -- 4. Liquid Food Inventory (5 items)
  ('liquid', 'LIQ-DRY-01', 'Amul Taaza Toned Milk', 'Chilled', 25.00, 12.00, 'L', '2026-12-16'),
  ('liquid', 'LIQ-OIL-01', 'Mustard Oil (Kachi Ghani)', 'Ambient', 8.00, 5.00, 'L', '2027-10-12'),
  ('liquid', 'LIQ-OIL-02', 'Pure Cow Ghee', 'Ambient', 3.50, 4.00, 'L', '2027-09-20'),
  ('liquid', 'LIQ-DRY-02', 'Fresh Curd / Chaas', 'Chilled', 0.00, 8.00, 'L', NULL),
  ('liquid', 'LIQ-CHU-01', 'Tamarind & Mint Chutney Base', 'Chilled', 6.00, 3.00, 'L', '2026-12-20'),

  -- 5. Dairy Solids & Grains/Pulses (4 items)
  ('dairy_grains', 'SLD-DRY-01', 'Paneer (Fresh Malai)', NULL, 4.00, 5.00, 'kg', '2026-12-16'),
  ('dairy_grains', 'SLD-GRN-01', 'Basmati Rice', NULL, 50.00, 15.00, 'kg', '2027-08-15'),
  ('dairy_grains', 'SLD-GRN-02', 'Toor Dal', NULL, 22.00, 10.00, 'kg', '2027-08-01'),
  ('dairy_grains', 'SLD-GRN-03', 'Besan (Gram Flour)', NULL, 15.00, 6.00, 'kg', '2027-06-30');

CREATE TABLE IF NOT EXISTS staff (
  id                       INT AUTO_INCREMENT PRIMARY KEY,
  username                 VARCHAR(50) NOT NULL UNIQUE,
  name                     VARCHAR(100) NOT NULL,
  role                     ENUM('manager', 'cashier', 'chef', 'helper', 'cleaner') NOT NULL DEFAULT 'cashier',
  phone                    VARCHAR(20) NULL,
  shift                    ENUM('morning', 'evening', 'full_day') NOT NULL DEFAULT 'full_day',
  status                   ENUM('active', 'suspended', 'inactive') NOT NULL DEFAULT 'active',
  password_hash            VARCHAR(255) NOT NULL,
  must_change_password     TINYINT(1) NOT NULL DEFAULT 1,
  temp_password_created_at TIMESTAMP NULL,
  password_changed_at      TIMESTAMP NULL,
  last_login_at            TIMESTAMP NULL,
  last_logout_at           TIMESTAMP NULL,
  created_at               TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at               TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS staff_sessions (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  staff_id   INT NOT NULL,
  login_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  logout_at  TIMESTAMP NULL,
  FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
  INDEX idx_staff_sessions_staff_id (staff_id),
  INDEX idx_staff_sessions_login_at (login_at)
);

CREATE TABLE IF NOT EXISTS staff_activity_logs (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  staff_id          INT NOT NULL,
  session_id        INT NULL,
  action            ENUM('login', 'logout', 'sale', 'password_changed', 'password_reset', 'status_change', 'expiry_update', 'inventory_request') NOT NULL,
  student_id        VARCHAR(40) NULL,
  student_name      VARCHAR(100) NULL,
  inventory_item_id INT NULL,
  product_name      VARCHAR(150) NULL,
  quantity          DECIMAL(10, 2) NULL,
  unit              VARCHAR(30) NULL,
  amount            DECIMAL(10, 2) NULL,
  notes             VARCHAR(255) NULL,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
  FOREIGN KEY (session_id) REFERENCES staff_sessions(id) ON DELETE SET NULL,
  INDEX idx_staff_activity_staff_id (staff_id),
  INDEX idx_staff_activity_action (action),
  INDEX idx_staff_activity_created_at (created_at)
);

CREATE TABLE IF NOT EXISTS feedback (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  submitted_by VARCHAR(100) NOT NULL,
  type         ENUM('feedback', 'complaint') NOT NULL DEFAULT 'feedback',
  category     ENUM('food_quality', 'hygiene', 'service', 'pricing', 'other') NOT NULL DEFAULT 'food_quality',
  rating       TINYINT NULL,
  message      TEXT NOT NULL,
  status       ENUM('open', 'reviewed', 'resolved') NOT NULL DEFAULT 'open',
  admin_note   VARCHAR(255) NULL,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS students (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(40) NOT NULL UNIQUE,
  name       VARCHAR(100) NOT NULL,
  department VARCHAR(100) NULL,
  photo_url  MEDIUMTEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT IGNORE INTO students (student_id, name, department, photo_url) VALUES
  ('CDAC-2026-001', 'Aarav Sharma', 'PG-DAC', 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="24" fill="%23059669"/><circle cx="80" cy="60" r="28" fill="%23ecfdf5"/><path d="M32 138c8-28 28-42 48-42s40 14 48 42" fill="%23ecfdf5"/><text x="80" y="70" text-anchor="middle" font-family="Arial" font-size="22" font-weight="bold" fill="%23065f46">AS</text></svg>'),
  ('CDAC-2026-002', 'Priya Verma', 'PG-DBDA', 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="24" fill="%230284c7"/><circle cx="80" cy="60" r="28" fill="%23e0f2fe"/><path d="M32 138c8-28 28-42 48-42s40 14 48 42" fill="%23e0f2fe"/><text x="80" y="70" text-anchor="middle" font-family="Arial" font-size="22" font-weight="bold" fill="%23075985">PV</text></svg>'),
  ('CDAC-2026-003', 'Rohan Kulkarni', 'PG-DITISS', 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="24" fill="%237c3aed"/><circle cx="80" cy="60" r="28" fill="%23ede9fe"/><path d="M32 138c8-28 28-42 48-42s40 14 48 42" fill="%23ede9fe"/><text x="80" y="70" text-anchor="middle" font-family="Arial" font-size="22" font-weight="bold" fill="%235b21b6">RK</text></svg>'),
  ('CDAC-2026-004', 'Ananya Nair', 'PG-DESD', 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="24" fill="%23db2777"/><circle cx="80" cy="60" r="28" fill="%23fce7f3"/><path d="M32 138c8-28 28-42 48-42s40 14 48 42" fill="%23fce7f3"/><text x="80" y="70" text-anchor="middle" font-family="Arial" font-size="22" font-weight="bold" fill="%239d174d">AN</text></svg>'),
  ('CDAC-2026-005', 'Kabir Mehta', 'PG-DMC', 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="24" fill="%23d97706"/><circle cx="80" cy="60" r="28" fill="%23fef3c7"/><path d="M32 138c8-28 28-42 48-42s40 14 48 42" fill="%23fef3c7"/><text x="80" y="70" text-anchor="middle" font-family="Arial" font-size="22" font-weight="bold" fill="%2392400e">KM</text></svg>');

CREATE TABLE IF NOT EXISTS inventory_update_requests (
  id                  INT AUTO_INCREMENT PRIMARY KEY,
  inventory_item_id   INT NOT NULL,
  staff_id            INT NOT NULL,
  request_type        ENUM('restock', 'edit') NOT NULL DEFAULT 'edit',
  requested_qty       DECIMAL(10, 2) NULL,
  requested_threshold DECIMAL(10, 2) NULL,
  requested_unit      ENUM('kg', 'g', 'packs', 'boxes', 'L', 'mL', 'bottles') NULL,
  requested_storage   ENUM('Chilled', 'Ambient') NULL,
  requested_expiry    DATE NULL,
  note                VARCHAR(255) NULL,
  status              ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  admin_note          VARCHAR(255) NULL,
  reviewed_by         INT NULL,
  reviewed_at         TIMESTAMP NULL,
  created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id) ON DELETE CASCADE,
  FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by) REFERENCES admins(id) ON DELETE SET NULL,
  INDEX idx_inv_req_status (status),
  INDEX idx_inv_req_staff (staff_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  audience          ENUM('admin', 'staff', 'both') NOT NULL,
  type              ENUM('low_stock', 'out_of_stock', 'expired', 'expiring_soon', 'restocked', 'inventory_request', 'request_approved', 'request_rejected') NOT NULL,
  title             VARCHAR(150) NOT NULL,
  message           VARCHAR(500) NOT NULL,
  inventory_item_id INT NULL,
  request_id        INT NULL,
  is_read_admin     TINYINT(1) NOT NULL DEFAULT 0,
  is_read_staff     TINYINT(1) NOT NULL DEFAULT 0,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id) ON DELETE SET NULL,
  FOREIGN KEY (request_id) REFERENCES inventory_update_requests(id) ON DELETE SET NULL,
  INDEX idx_notif_audience (audience),
  INDEX idx_notif_created (created_at)
);
