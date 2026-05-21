-- =====================================================
-- RETAIL ANALYTICS DATABASE - Complete Setup Script
-- =====================================================
-- This creates a comprehensive e-commerce/retail database
-- with 12 tables, relationships, and sample data
-- =====================================================

-- Drop existing tables if they exist (in reverse dependency order)
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS inventory CASCADE;
DROP TABLE IF EXISTS product_reviews CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS categories CASCADE;
DROP TABLE IF EXISTS suppliers CASCADE;
DROP TABLE IF EXISTS employee_sales CASCADE;
DROP TABLE IF EXISTS employees CASCADE;
DROP TABLE IF EXISTS customers CASCADE;
DROP TABLE IF EXISTS branches CASCADE;
DROP TABLE IF EXISTS regions CASCADE;

-- =====================================================
-- TABLE 1: REGIONS
-- =====================================================
CREATE TABLE regions (
    region_id SERIAL PRIMARY KEY,
    region_name VARCHAR(100) NOT NULL,
    region_code VARCHAR(10) NOT NULL UNIQUE,
    country VARCHAR(100) NOT NULL,
    timezone VARCHAR(50) NOT NULL,
    currency_code VARCHAR(3) NOT NULL DEFAULT 'USD',
    tax_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE 2: BRANCHES
-- =====================================================
CREATE TABLE branches (
    branch_id SERIAL PRIMARY KEY,
    region_id INTEGER NOT NULL REFERENCES regions(region_id),
    branch_name VARCHAR(150) NOT NULL,
    branch_code VARCHAR(20) NOT NULL UNIQUE,
    address_line1 VARCHAR(200) NOT NULL,
    address_line2 VARCHAR(200),
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100),
    postal_code VARCHAR(20) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(100),
    manager_name VARCHAR(100),
    opening_date DATE NOT NULL,
    square_footage INTEGER,
    is_flagship BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE 3: CUSTOMERS
-- =====================================================
CREATE TABLE customers (
    customer_id SERIAL PRIMARY KEY,
    branch_id INTEGER REFERENCES branches(branch_id),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(20),
    date_of_birth DATE,
    gender VARCHAR(10),
    address_line1 VARCHAR(200),
    city VARCHAR(100),
    state VARCHAR(100),
    postal_code VARCHAR(20),
    loyalty_points INTEGER NOT NULL DEFAULT 0,
    membership_tier VARCHAR(20) NOT NULL DEFAULT 'Bronze',
    total_spent DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    registration_date DATE NOT NULL DEFAULT CURRENT_DATE,
    last_purchase_date DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE 4: EMPLOYEES
-- =====================================================
CREATE TABLE employees (
    employee_id SERIAL PRIMARY KEY,
    branch_id INTEGER NOT NULL REFERENCES branches(branch_id),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(20),
    hire_date DATE NOT NULL,
    job_title VARCHAR(100) NOT NULL,
    department VARCHAR(100) NOT NULL,
    salary DECIMAL(10,2) NOT NULL,
    commission_rate DECIMAL(5,2) DEFAULT 0.00,
    manager_id INTEGER REFERENCES employees(employee_id),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE 5: SUPPLIERS
-- =====================================================
CREATE TABLE suppliers (
    supplier_id SERIAL PRIMARY KEY,
    supplier_name VARCHAR(200) NOT NULL,
    contact_name VARCHAR(100),
    contact_email VARCHAR(150),
    contact_phone VARCHAR(20),
    address_line1 VARCHAR(200),
    city VARCHAR(100),
    country VARCHAR(100) NOT NULL,
    payment_terms VARCHAR(50) NOT NULL DEFAULT 'Net 30',
    lead_time_days INTEGER NOT NULL DEFAULT 7,
    rating DECIMAL(3,2) DEFAULT 0.00,
    is_preferred BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE 6: CATEGORIES
-- =====================================================
CREATE TABLE categories (
    category_id SERIAL PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL,
    parent_category_id INTEGER REFERENCES categories(category_id),
    description TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    image_url VARCHAR(500),
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    commission_rate DECIMAL(5,2) NOT NULL DEFAULT 5.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE 7: PRODUCTS
-- =====================================================
CREATE TABLE products (
    product_id SERIAL PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES categories(category_id),
    supplier_id INTEGER NOT NULL REFERENCES suppliers(supplier_id),
    product_name VARCHAR(200) NOT NULL,
    sku VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    unit_price DECIMAL(10,2) NOT NULL,
    cost_price DECIMAL(10,2) NOT NULL,
    weight_kg DECIMAL(8,3),
    dimensions VARCHAR(50),
    brand VARCHAR(100),
    color VARCHAR(50),
    size VARCHAR(20),
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- =====================================================
-- TABLE 8: PRODUCT_REVIEWS
-- =====================================================
CREATE TABLE product_reviews (
    review_id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(product_id),
    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    review_title VARCHAR(200),
    review_text TEXT,
    is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
    helpful_votes INTEGER NOT NULL DEFAULT 0,
    review_date DATE NOT NULL DEFAULT CURRENT_DATE,
    is_approved BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE 9: INVENTORY
-- =====================================================
CREATE TABLE inventory (
    inventory_id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(product_id),
    branch_id INTEGER NOT NULL REFERENCES branches(branch_id),
    quantity_on_hand INTEGER NOT NULL DEFAULT 0,
    quantity_reserved INTEGER NOT NULL DEFAULT 0,
    reorder_level INTEGER NOT NULL DEFAULT 10,
    reorder_quantity INTEGER NOT NULL DEFAULT 50,
    last_restock_date DATE,
    last_sold_date DATE,
    bin_location VARCHAR(50),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(product_id, branch_id)
);

-- =====================================================
-- TABLE 10: ORDERS
-- =====================================================
CREATE TABLE orders (
    order_id SERIAL PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
    branch_id INTEGER NOT NULL REFERENCES branches(branch_id),
    employee_id INTEGER REFERENCES employees(employee_id),
    order_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    required_date DATE,
    shipped_date DATE,
    order_status VARCHAR(30) NOT NULL DEFAULT 'Pending',
    payment_method VARCHAR(50) NOT NULL,
    payment_status VARCHAR(30) NOT NULL DEFAULT 'Pending',
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    tax_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    shipping_cost DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    shipping_address TEXT,
    notes TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE 11: ORDER_ITEMS
-- =====================================================
CREATE TABLE order_items (
    order_item_id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(order_id),
    product_id INTEGER NOT NULL REFERENCES products(product_id),
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL,
    discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    line_total DECIMAL(12,2) NOT NULL,
    is_gift BOOLEAN NOT NULL DEFAULT FALSE,
    gift_message TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE 12: EMPLOYEE_SALES (Performance Tracking)
-- =====================================================
CREATE TABLE employee_sales (
    sale_record_id SERIAL PRIMARY KEY,
    employee_id INTEGER NOT NULL REFERENCES employees(employee_id),
    branch_id INTEGER NOT NULL REFERENCES branches(branch_id),
    sale_date DATE NOT NULL,
    total_sales DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    total_orders INTEGER NOT NULL DEFAULT 0,
    total_items_sold INTEGER NOT NULL DEFAULT 0,
    commission_earned DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    target_amount DECIMAL(12,2),
    achievement_percent DECIMAL(5,2),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(employee_id, sale_date)
);

-- =====================================================
-- CREATE INDEXES FOR PERFORMANCE
-- =====================================================
CREATE INDEX idx_branches_region ON branches(region_id);
CREATE INDEX idx_customers_branch ON customers(branch_id);
CREATE INDEX idx_employees_branch ON employees(branch_id);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_supplier ON products(supplier_id);
CREATE INDEX idx_inventory_product ON inventory(product_id);
CREATE INDEX idx_inventory_branch ON inventory(branch_id);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_orders_branch ON orders(branch_id);
CREATE INDEX idx_orders_date ON orders(order_date);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_product ON order_items(product_id);
CREATE INDEX idx_reviews_product ON product_reviews(product_id);
CREATE INDEX idx_employee_sales_employee ON employee_sales(employee_id);
CREATE INDEX idx_employee_sales_date ON employee_sales(sale_date);

-- =====================================================
-- INSERT SAMPLE DATA
-- =====================================================

-- REGIONS
INSERT INTO regions (region_name, region_code, country, timezone, currency_code, tax_rate) VALUES
('North America East', 'NAE', 'USA', 'America/New_York', 'USD', 8.50),
('North America West', 'NAW', 'USA', 'America/Los_Angeles', 'USD', 7.25),
('Europe West', 'EUW', 'UK', 'Europe/London', 'GBP', 20.00),
('Asia Pacific', 'APAC', 'India', 'Asia/Kolkata', 'INR', 18.00);

-- BRANCHES
INSERT INTO branches (region_id, branch_name, branch_code, address_line1, city, state, postal_code, phone, manager_name, opening_date, square_footage, is_flagship) VALUES
(1, 'Manhattan Flagship', 'NYC-001', '123 5th Avenue', 'New York', 'NY', '10001', '+1-212-555-0100', 'John Smith', '2020-01-15', 25000, TRUE),
(1, 'Brooklyn Store', 'NYC-002', '456 Atlantic Ave', 'Brooklyn', 'NY', '11201', '+1-718-555-0200', 'Sarah Johnson', '2021-03-20', 12000, FALSE),
(2, 'San Francisco Main', 'SFO-001', '789 Market Street', 'San Francisco', 'CA', '94102', '+1-415-555-0300', 'Mike Chen', '2019-06-10', 18000, TRUE),
(2, 'Los Angeles Store', 'LAX-001', '321 Rodeo Drive', 'Los Angeles', 'CA', '90210', '+1-310-555-0400', 'Emily Davis', '2020-09-05', 15000, FALSE),
(3, 'London Oxford Street', 'LON-001', '100 Oxford Street', 'London', NULL, 'W1D 1LL', '+44-20-7555-0500', 'James Wilson', '2018-11-01', 20000, TRUE),
(4, 'Mumbai Central', 'MUM-001', '50 Linking Road', 'Mumbai', 'Maharashtra', '400050', '+91-22-5555-0600', 'Priya Sharma', '2021-07-15', 10000, FALSE),
(4, 'Delhi NCR', 'DEL-001', '25 Connaught Place', 'New Delhi', 'Delhi', '110001', '+91-11-5555-0700', 'Rahul Gupta', '2022-01-10', 8000, FALSE);

-- SUPPLIERS
INSERT INTO suppliers (supplier_name, contact_name, contact_email, contact_phone, city, country, payment_terms, lead_time_days, rating, is_preferred) VALUES
('TechGadgets Inc', 'Tom Brown', 'tom@techgadgets.com', '+1-555-1001', 'Shenzhen', 'China', 'Net 30', 14, 4.50, TRUE),
('Fashion Forward Ltd', 'Lisa White', 'lisa@fashionforward.com', '+1-555-1002', 'Milan', 'Italy', 'Net 45', 21, 4.75, TRUE),
('Home Essentials Co', 'David Lee', 'david@homeessentials.com', '+1-555-1003', 'Chicago', 'USA', 'Net 15', 5, 4.25, FALSE),
('Sports Unlimited', 'Anna Garcia', 'anna@sportsunlimited.com', '+1-555-1004', 'Portland', 'USA', 'Net 30', 7, 4.60, TRUE),
('Beauty Brands Global', 'Maria Santos', 'maria@beautybrands.com', '+1-555-1005', 'Paris', 'France', 'Net 60', 28, 4.80, TRUE),
('Office Supplies Direct', 'Robert Kim', 'robert@officesupplies.com', '+1-555-1006', 'Seattle', 'USA', 'Net 15', 3, 4.00, FALSE);

-- CATEGORIES
INSERT INTO categories (category_name, parent_category_id, description, display_order, is_featured, commission_rate) VALUES
('Electronics', NULL, 'Electronic devices and accessories', 1, TRUE, 8.00),
('Clothing', NULL, 'Apparel and fashion items', 2, TRUE, 12.00),
('Home & Garden', NULL, 'Home decor and garden supplies', 3, FALSE, 10.00),
('Sports & Outdoors', NULL, 'Sports equipment and outdoor gear', 4, TRUE, 9.00),
('Beauty & Personal Care', NULL, 'Cosmetics and personal care products', 5, TRUE, 15.00),
('Office Supplies', NULL, 'Office and school supplies', 6, FALSE, 6.00),
('Smartphones', 1, 'Mobile phones and accessories', 1, TRUE, 7.00),
('Laptops', 1, 'Notebooks and laptop accessories', 2, TRUE, 6.00),
('Men''s Clothing', 2, 'Men''s apparel', 1, FALSE, 12.00),
('Women''s Clothing', 2, 'Women''s apparel', 2, TRUE, 12.00),
('Fitness Equipment', 4, 'Gym and fitness gear', 1, TRUE, 10.00),
('Skincare', 5, 'Skincare products', 1, TRUE, 18.00);


-- PRODUCTS (30 products across categories)
INSERT INTO products (category_id, supplier_id, product_name, sku, description, unit_price, cost_price, weight_kg, brand, color, size, is_featured) VALUES
(7, 1, 'iPhone 15 Pro Max', 'APL-IP15PM-256', 'Latest Apple smartphone with A17 chip', 1199.00, 850.00, 0.221, 'Apple', 'Natural Titanium', '256GB', TRUE),
(7, 1, 'Samsung Galaxy S24 Ultra', 'SAM-S24U-256', 'Premium Android smartphone', 1299.00, 920.00, 0.232, 'Samsung', 'Titanium Black', '256GB', TRUE),
(7, 1, 'Google Pixel 8 Pro', 'GOO-PX8P-128', 'Google flagship with AI features', 999.00, 680.00, 0.213, 'Google', 'Obsidian', '128GB', FALSE),
(8, 1, 'MacBook Pro 14"', 'APL-MBP14-512', 'Professional laptop with M3 Pro chip', 1999.00, 1450.00, 1.55, 'Apple', 'Space Gray', '512GB', TRUE),
(8, 1, 'Dell XPS 15', 'DEL-XPS15-512', 'Premium Windows ultrabook', 1499.00, 1050.00, 1.86, 'Dell', 'Platinum Silver', '512GB', FALSE),
(8, 1, 'ThinkPad X1 Carbon', 'LEN-X1C-256', 'Business ultrabook', 1349.00, 980.00, 1.12, 'Lenovo', 'Black', '256GB', FALSE),
(9, 2, 'Classic Oxford Shirt', 'CLO-OXF-M-BLU', 'Premium cotton oxford shirt', 79.99, 32.00, 0.35, 'Brooks Brothers', 'Blue', 'M', FALSE),
(9, 2, 'Slim Fit Chinos', 'CLO-CHI-32-KHK', 'Comfortable stretch chinos', 89.99, 38.00, 0.45, 'Dockers', 'Khaki', '32', FALSE),
(9, 2, 'Wool Blazer', 'CLO-BLZ-L-NVY', 'Italian wool blazer', 299.99, 145.00, 0.85, 'Hugo Boss', 'Navy', 'L', TRUE),
(10, 2, 'Silk Blouse', 'CLO-BLS-S-WHT', 'Elegant silk blouse', 149.99, 62.00, 0.25, 'Theory', 'White', 'S', TRUE),
(10, 2, 'Cashmere Sweater', 'CLO-CSH-M-GRY', 'Luxury cashmere pullover', 249.99, 110.00, 0.40, 'Everlane', 'Gray', 'M', TRUE),
(10, 2, 'Designer Dress', 'CLO-DRS-6-BLK', 'Little black dress', 399.99, 175.00, 0.55, 'Diane von Furstenberg', 'Black', '6', TRUE),
(3, 3, 'Smart Thermostat', 'HOM-THR-001', 'WiFi enabled smart thermostat', 249.99, 145.00, 0.28, 'Nest', 'White', 'Standard', TRUE),
(3, 3, 'Robot Vacuum', 'HOM-VAC-001', 'Self-navigating robot vacuum', 599.99, 380.00, 3.50, 'iRobot', 'Black', 'Standard', TRUE),
(3, 3, 'Air Purifier', 'HOM-AIR-001', 'HEPA air purifier for large rooms', 349.99, 195.00, 5.20, 'Dyson', 'Silver', 'Large', FALSE),
(11, 4, 'Adjustable Dumbbells', 'SPT-DUM-50LB', 'Adjustable weight dumbbells set', 349.99, 210.00, 22.70, 'Bowflex', 'Black', '50lb', TRUE),
(11, 4, 'Yoga Mat Premium', 'SPT-YOG-001', 'Extra thick yoga mat', 79.99, 28.00, 1.20, 'Manduka', 'Purple', '6mm', FALSE),
(11, 4, 'Resistance Bands Set', 'SPT-RES-001', 'Complete resistance bands kit', 49.99, 18.00, 0.80, 'TheraBand', 'Multi', 'Set', FALSE),
(4, 4, 'Running Shoes Pro', 'SPT-RUN-10-BLK', 'Professional running shoes', 179.99, 85.00, 0.65, 'Nike', 'Black', '10', TRUE),
(4, 4, 'Hiking Backpack 40L', 'SPT-BAG-40L', 'Waterproof hiking backpack', 149.99, 72.00, 1.40, 'Osprey', 'Green', '40L', FALSE),
(12, 5, 'Anti-Aging Serum', 'BTY-SER-30ML', 'Retinol anti-aging serum', 89.99, 28.00, 0.08, 'La Roche-Posay', 'Clear', '30ml', TRUE),
(12, 5, 'Vitamin C Moisturizer', 'BTY-MOI-50ML', 'Brightening moisturizer', 64.99, 22.00, 0.12, 'CeraVe', 'White', '50ml', FALSE),
(12, 5, 'Sunscreen SPF 50', 'BTY-SUN-100ML', 'Broad spectrum sunscreen', 34.99, 12.00, 0.15, 'Neutrogena', 'Clear', '100ml', FALSE),
(5, 5, 'Luxury Perfume', 'BTY-PRF-100ML', 'Designer fragrance', 149.99, 55.00, 0.25, 'Chanel', 'Gold', '100ml', TRUE),
(5, 5, 'Hair Styling Kit', 'BTY-HAR-001', 'Professional styling tools', 199.99, 95.00, 1.80, 'Dyson', 'Pink', 'Set', TRUE),
(6, 6, 'Ergonomic Office Chair', 'OFF-CHR-001', 'Adjustable ergonomic chair', 449.99, 280.00, 18.00, 'Herman Miller', 'Black', 'Standard', TRUE),
(6, 6, 'Standing Desk', 'OFF-DSK-001', 'Electric standing desk', 599.99, 350.00, 35.00, 'Uplift', 'Walnut', '60x30', TRUE),
(6, 6, 'Wireless Keyboard', 'OFF-KEY-001', 'Mechanical wireless keyboard', 149.99, 72.00, 0.85, 'Logitech', 'White', 'Full', FALSE),
(6, 6, 'Monitor 27" 4K', 'OFF-MON-27-4K', '27 inch 4K monitor', 449.99, 290.00, 6.50, 'LG', 'Black', '27"', TRUE),
(1, 1, 'Wireless Earbuds Pro', 'ELC-EAR-001', 'Noise cancelling earbuds', 249.99, 125.00, 0.06, 'Sony', 'Black', 'Standard', TRUE);

-- CUSTOMERS (20 customers)
INSERT INTO customers (branch_id, first_name, last_name, email, phone, date_of_birth, gender, city, state, loyalty_points, membership_tier, total_spent, registration_date, last_purchase_date) VALUES
(1, 'Michael', 'Anderson', 'michael.anderson@email.com', '+1-555-2001', '1985-03-15', 'Male', 'New York', 'NY', 15000, 'Gold', 8500.00, '2022-01-10', '2024-11-15'),
(1, 'Jennifer', 'Martinez', 'jennifer.martinez@email.com', '+1-555-2002', '1990-07-22', 'Female', 'Manhattan', 'NY', 25000, 'Platinum', 15200.00, '2021-06-05', '2024-11-20'),
(2, 'Christopher', 'Taylor', 'chris.taylor@email.com', '+1-555-2003', '1988-11-08', 'Male', 'Brooklyn', 'NY', 8000, 'Silver', 4200.00, '2023-02-14', '2024-10-30'),
(3, 'Amanda', 'Wilson', 'amanda.wilson@email.com', '+1-555-2004', '1992-04-30', 'Female', 'San Francisco', 'CA', 12000, 'Gold', 7800.00, '2022-08-20', '2024-11-18'),
(3, 'Daniel', 'Brown', 'daniel.brown@email.com', '+1-555-2005', '1987-09-12', 'Male', 'Oakland', 'CA', 5000, 'Bronze', 2100.00, '2023-11-01', '2024-09-25'),
(4, 'Jessica', 'Garcia', 'jessica.garcia@email.com', '+1-555-2006', '1995-01-25', 'Female', 'Los Angeles', 'CA', 18000, 'Gold', 9500.00, '2022-03-15', '2024-11-22'),
(4, 'Matthew', 'Rodriguez', 'matt.rodriguez@email.com', '+1-555-2007', '1983-06-18', 'Male', 'Beverly Hills', 'CA', 32000, 'Platinum', 22000.00, '2020-12-01', '2024-11-25'),
(5, 'Sarah', 'Thompson', 'sarah.thompson@email.com', '+44-555-2008', '1991-12-03', 'Female', 'London', NULL, 20000, 'Platinum', 12500.00, '2021-09-10', '2024-11-19'),
(5, 'James', 'White', 'james.white@email.com', '+44-555-2009', '1986-08-27', 'Male', 'Westminster', NULL, 9000, 'Silver', 4800.00, '2023-04-22', '2024-10-15'),
(6, 'Priya', 'Patel', 'priya.patel@email.com', '+91-555-2010', '1993-05-14', 'Female', 'Mumbai', 'Maharashtra', 7500, 'Silver', 3200.00, '2023-07-08', '2024-11-10'),
(6, 'Arjun', 'Kumar', 'arjun.kumar@email.com', '+91-555-2011', '1989-10-20', 'Male', 'Thane', 'Maharashtra', 11000, 'Gold', 6500.00, '2022-11-15', '2024-11-21'),
(7, 'Neha', 'Singh', 'neha.singh@email.com', '+91-555-2012', '1994-02-08', 'Female', 'New Delhi', 'Delhi', 6000, 'Bronze', 2800.00, '2024-01-20', '2024-10-28'),
(1, 'Robert', 'Johnson', 'robert.johnson@email.com', '+1-555-2013', '1980-07-04', 'Male', 'Queens', 'NY', 28000, 'Platinum', 18500.00, '2020-05-15', '2024-11-24'),
(2, 'Emily', 'Davis', 'emily.davis@email.com', '+1-555-2014', '1996-03-19', 'Female', 'Park Slope', 'NY', 4500, 'Bronze', 1900.00, '2024-02-28', '2024-08-15'),
(3, 'William', 'Miller', 'william.miller@email.com', '+1-555-2015', '1984-11-30', 'Male', 'Palo Alto', 'CA', 16000, 'Gold', 9200.00, '2021-10-05', '2024-11-17'),
(4, 'Olivia', 'Moore', 'olivia.moore@email.com', '+1-555-2016', '1997-08-12', 'Female', 'Santa Monica', 'CA', 3500, 'Bronze', 1500.00, '2024-04-10', '2024-07-20'),
(5, 'Thomas', 'Clark', 'thomas.clark@email.com', '+44-555-2017', '1982-04-25', 'Male', 'Chelsea', NULL, 22000, 'Platinum', 14000.00, '2020-08-20', '2024-11-23'),
(6, 'Ananya', 'Reddy', 'ananya.reddy@email.com', '+91-555-2018', '1991-09-07', 'Female', 'Bandra', 'Maharashtra', 8500, 'Silver', 4100.00, '2023-03-12', '2024-10-05'),
(7, 'Vikram', 'Sharma', 'vikram.sharma@email.com', '+91-555-2019', '1988-01-15', 'Male', 'Gurgaon', 'Haryana', 13000, 'Gold', 7200.00, '2022-06-25', '2024-11-12'),
(1, 'Sophia', 'Lee', 'sophia.lee@email.com', '+1-555-2020', '1999-06-28', 'Female', 'Tribeca', 'NY', 2000, 'Bronze', 850.00, '2024-06-01', '2024-09-10');

-- EMPLOYEES (15 employees)
INSERT INTO employees (branch_id, first_name, last_name, email, phone, hire_date, job_title, department, salary, commission_rate, manager_id) VALUES
(1, 'John', 'Smith', 'john.smith@datalens.com', '+1-555-3001', '2019-01-15', 'Store Manager', 'Management', 85000.00, 2.00, NULL),
(1, 'Alice', 'Johnson', 'alice.johnson@datalens.com', '+1-555-3002', '2020-03-10', 'Sales Associate', 'Sales', 45000.00, 5.00, 1),
(1, 'Bob', 'Williams', 'bob.williams@datalens.com', '+1-555-3003', '2021-06-20', 'Sales Associate', 'Sales', 42000.00, 5.00, 1),
(2, 'Sarah', 'Johnson', 'sarah.j@datalens.com', '+1-555-3004', '2021-03-20', 'Store Manager', 'Management', 75000.00, 2.00, NULL),
(2, 'Carlos', 'Rivera', 'carlos.rivera@datalens.com', '+1-555-3005', '2022-01-15', 'Sales Associate', 'Sales', 40000.00, 5.00, 4),
(3, 'Mike', 'Chen', 'mike.chen@datalens.com', '+1-555-3006', '2019-06-10', 'Store Manager', 'Management', 90000.00, 2.50, NULL),
(3, 'Lisa', 'Park', 'lisa.park@datalens.com', '+1-555-3007', '2020-09-01', 'Senior Sales', 'Sales', 55000.00, 6.00, 6),
(3, 'Kevin', 'Nguyen', 'kevin.nguyen@datalens.com', '+1-555-3008', '2022-04-15', 'Sales Associate', 'Sales', 43000.00, 5.00, 6),
(4, 'Emily', 'Davis', 'emily.d@datalens.com', '+1-555-3009', '2020-09-05', 'Store Manager', 'Management', 82000.00, 2.00, NULL),
(4, 'Ryan', 'Martinez', 'ryan.martinez@datalens.com', '+1-555-3010', '2021-11-20', 'Sales Associate', 'Sales', 44000.00, 5.00, 9),
(5, 'James', 'Wilson', 'james.w@datalens.com', '+44-555-3011', '2018-11-01', 'Store Manager', 'Management', 95000.00, 2.50, NULL),
(5, 'Emma', 'Taylor', 'emma.taylor@datalens.com', '+44-555-3012', '2020-02-15', 'Senior Sales', 'Sales', 58000.00, 6.00, 11),
(6, 'Priya', 'Sharma', 'priya.s@datalens.com', '+91-555-3013', '2021-07-15', 'Store Manager', 'Management', 65000.00, 2.00, NULL),
(6, 'Amit', 'Verma', 'amit.verma@datalens.com', '+91-555-3014', '2022-03-01', 'Sales Associate', 'Sales', 35000.00, 5.00, 13),
(7, 'Rahul', 'Gupta', 'rahul.g@datalens.com', '+91-555-3015', '2022-01-10', 'Store Manager', 'Management', 62000.00, 2.00, NULL);


-- ORDERS (50 orders across different dates and branches)
INSERT INTO orders (customer_id, branch_id, employee_id, order_date, required_date, shipped_date, order_status, payment_method, payment_status, subtotal, tax_amount, discount_amount, shipping_cost, total_amount) VALUES
(1, 1, 2, '2024-11-01 10:30:00', '2024-11-05', '2024-11-03', 'Delivered', 'Credit Card', 'Paid', 1199.00, 101.92, 0.00, 0.00, 1300.92),
(2, 1, 3, '2024-11-02 14:15:00', '2024-11-06', '2024-11-04', 'Delivered', 'Credit Card', 'Paid', 2248.98, 191.16, 100.00, 0.00, 2340.14),
(3, 2, 5, '2024-11-03 11:45:00', '2024-11-07', '2024-11-05', 'Delivered', 'Debit Card', 'Paid', 349.99, 29.75, 0.00, 15.00, 394.74),
(4, 3, 7, '2024-11-04 09:20:00', '2024-11-08', '2024-11-06', 'Delivered', 'Credit Card', 'Paid', 1999.00, 144.93, 0.00, 0.00, 2143.93),
(5, 3, 8, '2024-11-05 16:00:00', '2024-11-09', '2024-11-07', 'Delivered', 'PayPal', 'Paid', 179.99, 13.05, 0.00, 10.00, 203.04),
(6, 4, 10, '2024-11-06 13:30:00', '2024-11-10', '2024-11-08', 'Delivered', 'Credit Card', 'Paid', 649.98, 47.12, 50.00, 0.00, 647.10),
(7, 4, 10, '2024-11-07 10:00:00', '2024-11-11', '2024-11-09', 'Delivered', 'Credit Card', 'Paid', 3498.98, 253.68, 200.00, 0.00, 3552.66),
(8, 5, 12, '2024-11-08 15:45:00', '2024-11-12', '2024-11-10', 'Delivered', 'Credit Card', 'Paid', 1049.98, 210.00, 0.00, 25.00, 1284.98),
(9, 5, 12, '2024-11-09 11:20:00', '2024-11-13', '2024-11-11', 'Delivered', 'Debit Card', 'Paid', 449.99, 90.00, 0.00, 0.00, 539.99),
(10, 6, 14, '2024-11-10 14:00:00', '2024-11-14', '2024-11-12', 'Delivered', 'UPI', 'Paid', 249.99, 45.00, 0.00, 50.00, 344.99),
(11, 6, 14, '2024-11-11 10:30:00', '2024-11-15', '2024-11-13', 'Delivered', 'Credit Card', 'Paid', 599.99, 108.00, 0.00, 0.00, 707.99),
(12, 7, 15, '2024-11-12 16:15:00', '2024-11-16', '2024-11-14', 'Delivered', 'UPI', 'Paid', 154.98, 27.90, 0.00, 30.00, 212.88),
(13, 1, 2, '2024-11-13 09:45:00', '2024-11-17', '2024-11-15', 'Delivered', 'Credit Card', 'Paid', 1548.99, 131.66, 75.00, 0.00, 1605.65),
(14, 2, 5, '2024-11-14 12:30:00', '2024-11-18', '2024-11-16', 'Delivered', 'Debit Card', 'Paid', 129.98, 11.05, 0.00, 10.00, 151.03),
(15, 3, 7, '2024-11-15 14:00:00', '2024-11-19', '2024-11-17', 'Delivered', 'Credit Card', 'Paid', 2448.99, 177.55, 100.00, 0.00, 2526.54),
(1, 1, 3, '2024-11-16 11:15:00', '2024-11-20', '2024-11-18', 'Delivered', 'Credit Card', 'Paid', 299.99, 25.50, 0.00, 0.00, 325.49),
(2, 1, 2, '2024-11-17 15:30:00', '2024-11-21', '2024-11-19', 'Delivered', 'PayPal', 'Paid', 849.98, 72.25, 0.00, 0.00, 922.23),
(4, 3, 8, '2024-11-18 10:00:00', '2024-11-22', '2024-11-20', 'Delivered', 'Credit Card', 'Paid', 499.98, 36.25, 25.00, 0.00, 511.23),
(6, 4, 10, '2024-11-19 13:45:00', '2024-11-23', '2024-11-21', 'Delivered', 'Credit Card', 'Paid', 1299.00, 94.18, 0.00, 0.00, 1393.18),
(7, 4, 10, '2024-11-20 09:30:00', '2024-11-24', '2024-11-22', 'Delivered', 'Credit Card', 'Paid', 449.99, 32.62, 0.00, 0.00, 482.61),
(8, 5, 12, '2024-11-21 14:20:00', '2024-11-25', NULL, 'Shipped', 'Credit Card', 'Paid', 799.98, 160.00, 50.00, 20.00, 929.98),
(10, 6, 14, '2024-11-22 11:00:00', '2024-11-26', NULL, 'Shipped', 'UPI', 'Paid', 349.99, 63.00, 0.00, 40.00, 452.99),
(11, 6, 14, '2024-11-23 16:30:00', '2024-11-27', NULL, 'Processing', 'Credit Card', 'Paid', 1049.98, 189.00, 0.00, 0.00, 1238.98),
(13, 1, 2, '2024-11-24 10:15:00', '2024-11-28', NULL, 'Processing', 'Credit Card', 'Paid', 249.99, 21.25, 0.00, 0.00, 271.24),
(15, 3, 7, '2024-11-25 13:00:00', '2024-11-29', NULL, 'Pending', 'Credit Card', 'Pending', 599.99, 43.50, 0.00, 0.00, 643.49),
(17, 5, 12, '2024-10-01 10:00:00', '2024-10-05', '2024-10-03', 'Delivered', 'Credit Card', 'Paid', 1499.00, 299.80, 0.00, 0.00, 1798.80),
(18, 6, 14, '2024-10-05 14:30:00', '2024-10-09', '2024-10-07', 'Delivered', 'UPI', 'Paid', 189.98, 34.20, 0.00, 25.00, 249.18),
(19, 7, 15, '2024-10-10 11:45:00', '2024-10-14', '2024-10-12', 'Delivered', 'Credit Card', 'Paid', 449.99, 81.00, 0.00, 0.00, 530.99),
(20, 1, 3, '2024-10-15 09:20:00', '2024-10-19', '2024-10-17', 'Delivered', 'Debit Card', 'Paid', 79.99, 6.80, 0.00, 8.00, 94.79),
(1, 1, 2, '2024-10-20 15:00:00', '2024-10-24', '2024-10-22', 'Delivered', 'Credit Card', 'Paid', 999.00, 84.92, 0.00, 0.00, 1083.92),
(3, 2, 5, '2024-10-25 12:30:00', '2024-10-29', '2024-10-27', 'Delivered', 'PayPal', 'Paid', 249.99, 21.25, 0.00, 15.00, 286.24),
(5, 3, 8, '2024-09-01 10:15:00', '2024-09-05', '2024-09-03', 'Delivered', 'Credit Card', 'Paid', 1199.00, 86.93, 0.00, 0.00, 1285.93),
(7, 4, 10, '2024-09-10 14:45:00', '2024-09-14', '2024-09-12', 'Delivered', 'Credit Card', 'Paid', 2499.00, 181.18, 150.00, 0.00, 2530.18),
(9, 5, 12, '2024-09-15 11:30:00', '2024-09-19', '2024-09-17', 'Delivered', 'Debit Card', 'Paid', 599.99, 120.00, 0.00, 0.00, 719.99),
(11, 6, 14, '2024-09-20 16:00:00', '2024-09-24', '2024-09-22', 'Delivered', 'UPI', 'Paid', 349.99, 63.00, 0.00, 35.00, 447.99),
(13, 1, 3, '2024-09-25 09:45:00', '2024-09-29', '2024-09-27', 'Delivered', 'Credit Card', 'Paid', 1349.00, 114.67, 0.00, 0.00, 1463.67),
(15, 3, 7, '2024-08-01 13:20:00', '2024-08-05', '2024-08-03', 'Delivered', 'Credit Card', 'Paid', 799.98, 58.00, 0.00, 0.00, 857.98),
(17, 5, 12, '2024-08-10 10:30:00', '2024-08-14', '2024-08-12', 'Delivered', 'Credit Card', 'Paid', 449.99, 90.00, 0.00, 20.00, 559.99),
(19, 7, 15, '2024-08-15 15:15:00', '2024-08-19', '2024-08-17', 'Delivered', 'UPI', 'Paid', 249.99, 45.00, 0.00, 30.00, 324.99),
(2, 1, 2, '2024-08-20 11:00:00', '2024-08-24', '2024-08-22', 'Delivered', 'Credit Card', 'Paid', 1999.00, 169.92, 100.00, 0.00, 2068.92),
(4, 3, 8, '2024-08-25 14:30:00', '2024-08-29', '2024-08-27', 'Delivered', 'PayPal', 'Paid', 599.99, 43.50, 0.00, 0.00, 643.49),
(6, 4, 10, '2024-07-01 09:45:00', '2024-07-05', '2024-07-03', 'Delivered', 'Credit Card', 'Paid', 1299.00, 94.18, 0.00, 0.00, 1393.18),
(8, 5, 12, '2024-07-10 12:20:00', '2024-07-14', '2024-07-12', 'Delivered', 'Credit Card', 'Paid', 849.98, 170.00, 0.00, 25.00, 1044.98),
(10, 6, 14, '2024-07-15 16:00:00', '2024-07-19', '2024-07-17', 'Delivered', 'UPI', 'Paid', 179.99, 32.40, 0.00, 20.00, 232.39),
(12, 7, 15, '2024-07-20 10:30:00', '2024-07-24', '2024-07-22', 'Delivered', 'Credit Card', 'Paid', 349.99, 63.00, 0.00, 0.00, 412.99),
(14, 2, 5, '2024-07-25 13:45:00', '2024-07-29', '2024-07-27', 'Delivered', 'Debit Card', 'Paid', 89.99, 7.65, 0.00, 10.00, 107.64),
(16, 4, 10, '2024-06-01 11:15:00', '2024-06-05', '2024-06-03', 'Delivered', 'Credit Card', 'Paid', 249.99, 18.12, 0.00, 0.00, 268.11),
(18, 6, 14, '2024-06-10 14:00:00', '2024-06-14', '2024-06-12', 'Delivered', 'UPI', 'Paid', 599.99, 108.00, 0.00, 40.00, 747.99),
(20, 1, 3, '2024-06-15 09:30:00', '2024-06-19', '2024-06-17', 'Delivered', 'Credit Card', 'Paid', 149.99, 12.75, 0.00, 0.00, 162.74),
(1, 1, 2, '2024-06-20 15:45:00', '2024-06-24', '2024-06-22', 'Delivered', 'PayPal', 'Paid', 449.99, 38.25, 0.00, 0.00, 488.24);

-- ORDER_ITEMS (linking orders to products)
INSERT INTO order_items (order_id, product_id, quantity, unit_price, discount_percent, line_total) VALUES
(1, 1, 1, 1199.00, 0.00, 1199.00),
(2, 4, 1, 1999.00, 0.00, 1999.00),
(2, 30, 1, 249.99, 0.00, 249.99),
(3, 16, 1, 349.99, 0.00, 349.99),
(4, 4, 1, 1999.00, 0.00, 1999.00),
(5, 19, 1, 179.99, 0.00, 179.99),
(6, 10, 1, 149.99, 0.00, 149.99),
(6, 11, 2, 249.99, 0.00, 499.98),
(7, 1, 1, 1199.00, 0.00, 1199.00),
(7, 2, 1, 1299.00, 0.00, 1299.00),
(7, 3, 1, 999.00, 0.00, 999.00),
(8, 9, 1, 299.99, 0.00, 299.99),
(8, 12, 1, 399.99, 0.00, 399.99),
(8, 24, 1, 149.99, 0.00, 149.99),
(9, 26, 1, 449.99, 0.00, 449.99),
(10, 13, 1, 249.99, 0.00, 249.99),
(11, 14, 1, 599.99, 0.00, 599.99),
(12, 21, 1, 89.99, 0.00, 89.99),
(12, 22, 1, 64.99, 0.00, 64.99),
(13, 5, 1, 1499.00, 0.00, 1499.00),
(13, 17, 1, 79.99, 0.00, 79.99),
(14, 17, 1, 79.99, 0.00, 79.99),
(14, 18, 1, 49.99, 0.00, 49.99),
(15, 4, 1, 1999.00, 0.00, 1999.00),
(15, 29, 1, 449.99, 0.00, 449.99),
(16, 9, 1, 299.99, 0.00, 299.99),
(17, 15, 1, 349.99, 0.00, 349.99),
(17, 11, 2, 249.99, 0.00, 499.98),
(18, 10, 1, 149.99, 0.00, 149.99),
(18, 16, 1, 349.99, 0.00, 349.99),
(19, 2, 1, 1299.00, 0.00, 1299.00),
(20, 26, 1, 449.99, 0.00, 449.99),
(21, 12, 2, 399.99, 0.00, 799.98),
(22, 16, 1, 349.99, 0.00, 349.99),
(23, 27, 1, 599.99, 0.00, 599.99),
(23, 29, 1, 449.99, 0.00, 449.99),
(24, 30, 1, 249.99, 0.00, 249.99),
(25, 14, 1, 599.99, 0.00, 599.99),
(26, 5, 1, 1499.00, 0.00, 1499.00),
(27, 21, 1, 89.99, 0.00, 89.99),
(27, 23, 1, 34.99, 0.00, 34.99),
(27, 22, 1, 64.99, 0.00, 64.99),
(28, 26, 1, 449.99, 0.00, 449.99),
(29, 7, 1, 79.99, 0.00, 79.99),
(30, 3, 1, 999.00, 0.00, 999.00),
(31, 13, 1, 249.99, 0.00, 249.99),
(32, 1, 1, 1199.00, 0.00, 1199.00),
(33, 4, 1, 1999.00, 0.00, 1999.00),
(33, 11, 2, 249.99, 0.00, 499.98),
(34, 14, 1, 599.99, 0.00, 599.99),
(35, 16, 1, 349.99, 0.00, 349.99),
(36, 6, 1, 1349.00, 0.00, 1349.00),
(37, 10, 2, 149.99, 0.00, 299.98),
(37, 11, 2, 249.99, 0.00, 499.98),
(38, 26, 1, 449.99, 0.00, 449.99),
(39, 13, 1, 249.99, 0.00, 249.99),
(40, 4, 1, 1999.00, 0.00, 1999.00),
(41, 14, 1, 599.99, 0.00, 599.99),
(42, 2, 1, 1299.00, 0.00, 1299.00),
(43, 15, 1, 349.99, 0.00, 349.99),
(43, 11, 2, 249.99, 0.00, 499.98),
(44, 19, 1, 179.99, 0.00, 179.99),
(45, 16, 1, 349.99, 0.00, 349.99),
(46, 8, 1, 89.99, 0.00, 89.99),
(47, 13, 1, 249.99, 0.00, 249.99),
(48, 14, 1, 599.99, 0.00, 599.99),
(49, 24, 1, 149.99, 0.00, 149.99),
(50, 26, 1, 449.99, 0.00, 449.99);


-- PRODUCT_REVIEWS
INSERT INTO product_reviews (product_id, customer_id, rating, review_title, review_text, is_verified_purchase, helpful_votes, review_date) VALUES
(1, 1, 5, 'Best phone ever!', 'The camera quality is amazing and battery life is excellent.', TRUE, 45, '2024-11-05'),
(1, 2, 4, 'Great but expensive', 'Love the features but wish it was more affordable.', TRUE, 23, '2024-11-08'),
(2, 7, 5, 'Samsung delivers again', 'The S Pen integration is perfect for my work.', TRUE, 38, '2024-11-12'),
(4, 4, 5, 'Perfect for developers', 'M3 chip handles everything I throw at it.', TRUE, 67, '2024-11-10'),
(4, 15, 4, 'Almost perfect', 'Great laptop but runs a bit hot under heavy load.', TRUE, 29, '2024-11-18'),
(9, 8, 5, 'Elegant and comfortable', 'Perfect fit and beautiful fabric.', TRUE, 15, '2024-11-14'),
(11, 6, 5, 'Luxurious feel', 'Worth every penny, so soft and warm.', TRUE, 22, '2024-11-16'),
(13, 10, 4, 'Smart home essential', 'Easy to set up and saves on energy bills.', TRUE, 31, '2024-11-15'),
(14, 11, 5, 'Life changing!', 'My floors have never been cleaner.', TRUE, 56, '2024-11-17'),
(16, 3, 5, 'Great for home gym', 'Replaced my entire dumbbell rack with these.', TRUE, 42, '2024-11-08'),
(19, 5, 4, 'Comfortable running', 'Good cushioning but sizing runs small.', TRUE, 18, '2024-11-10'),
(21, 18, 5, 'Visible results', 'My skin looks 10 years younger!', TRUE, 89, '2024-11-12'),
(26, 9, 5, 'Back pain gone', 'Best investment for my home office.', TRUE, 73, '2024-11-20'),
(27, 17, 4, 'Sturdy desk', 'Great quality but assembly took 2 hours.', TRUE, 34, '2024-11-22'),
(30, 13, 5, 'Crystal clear audio', 'Noise cancellation is incredible.', TRUE, 51, '2024-11-19');

-- INVENTORY (stock levels across branches)
INSERT INTO inventory (product_id, branch_id, quantity_on_hand, quantity_reserved, reorder_level, reorder_quantity, last_restock_date, last_sold_date, bin_location) VALUES
(1, 1, 45, 5, 20, 50, '2024-11-01', '2024-11-25', 'A1-01'),
(1, 2, 30, 3, 15, 40, '2024-11-05', '2024-11-24', 'A1-01'),
(1, 3, 55, 8, 25, 60, '2024-11-03', '2024-11-25', 'A1-01'),
(2, 1, 35, 4, 15, 40, '2024-11-02', '2024-11-23', 'A1-02'),
(2, 4, 40, 6, 20, 50, '2024-11-04', '2024-11-25', 'A1-02'),
(3, 3, 25, 2, 10, 30, '2024-11-01', '2024-11-20', 'A1-03'),
(4, 1, 20, 3, 10, 25, '2024-11-05', '2024-11-24', 'A2-01'),
(4, 3, 28, 5, 12, 30, '2024-11-03', '2024-11-25', 'A2-01'),
(5, 1, 15, 2, 8, 20, '2024-11-02', '2024-11-22', 'A2-02'),
(6, 5, 18, 1, 8, 20, '2024-11-04', '2024-11-21', 'A2-03'),
(7, 1, 80, 5, 30, 100, '2024-11-01', '2024-11-25', 'B1-01'),
(8, 2, 65, 4, 25, 80, '2024-11-03', '2024-11-24', 'B1-02'),
(9, 5, 45, 3, 20, 50, '2024-11-02', '2024-11-23', 'B1-03'),
(10, 4, 55, 6, 25, 60, '2024-11-04', '2024-11-25', 'B2-01'),
(11, 1, 40, 4, 15, 40, '2024-11-01', '2024-11-24', 'B2-02'),
(11, 5, 35, 3, 15, 40, '2024-11-03', '2024-11-22', 'B2-02'),
(12, 5, 25, 2, 10, 30, '2024-11-02', '2024-11-21', 'B2-03'),
(13, 1, 30, 3, 12, 35, '2024-11-04', '2024-11-25', 'C1-01'),
(13, 6, 22, 2, 10, 25, '2024-11-01', '2024-11-23', 'C1-01'),
(14, 1, 18, 2, 8, 20, '2024-11-03', '2024-11-24', 'C1-02'),
(14, 6, 15, 1, 6, 15, '2024-11-02', '2024-11-22', 'C1-02'),
(15, 3, 20, 2, 8, 20, '2024-11-01', '2024-11-20', 'C1-03'),
(16, 1, 35, 4, 15, 40, '2024-11-04', '2024-11-25', 'D1-01'),
(16, 2, 28, 3, 12, 30, '2024-11-02', '2024-11-24', 'D1-01'),
(17, 3, 60, 5, 25, 70, '2024-11-03', '2024-11-23', 'D1-02'),
(18, 4, 75, 6, 30, 80, '2024-11-01', '2024-11-25', 'D1-03'),
(19, 3, 45, 4, 20, 50, '2024-11-02', '2024-11-24', 'D2-01'),
(19, 4, 38, 3, 15, 40, '2024-11-04', '2024-11-23', 'D2-01'),
(20, 3, 25, 2, 10, 30, '2024-11-01', '2024-11-21', 'D2-02'),
(21, 6, 50, 5, 20, 60, '2024-11-03', '2024-11-25', 'E1-01'),
(22, 6, 65, 4, 25, 70, '2024-11-02', '2024-11-24', 'E1-02'),
(23, 6, 80, 6, 30, 90, '2024-11-04', '2024-11-25', 'E1-03'),
(24, 5, 30, 3, 12, 35, '2024-11-01', '2024-11-23', 'E2-01'),
(25, 4, 20, 2, 8, 25, '2024-11-03', '2024-11-22', 'E2-02'),
(26, 1, 15, 2, 6, 15, '2024-11-02', '2024-11-25', 'F1-01'),
(26, 5, 12, 1, 5, 12, '2024-11-04', '2024-11-24', 'F1-01'),
(27, 1, 10, 1, 4, 10, '2024-11-01', '2024-11-23', 'F1-02'),
(28, 1, 40, 3, 15, 45, '2024-11-03', '2024-11-25', 'F1-03'),
(29, 1, 22, 2, 10, 25, '2024-11-02', '2024-11-24', 'F2-01'),
(30, 1, 55, 5, 20, 60, '2024-11-04', '2024-11-25', 'F2-02'),
(30, 3, 45, 4, 18, 50, '2024-11-01', '2024-11-24', 'F2-02');

-- EMPLOYEE_SALES (daily performance records)
INSERT INTO employee_sales (employee_id, branch_id, sale_date, total_sales, total_orders, total_items_sold, commission_earned, target_amount, achievement_percent) VALUES
(2, 1, '2024-11-01', 1300.92, 1, 1, 65.05, 2000.00, 65.05),
(3, 1, '2024-11-02', 2340.14, 1, 2, 117.01, 2000.00, 117.01),
(5, 2, '2024-11-03', 394.74, 1, 1, 19.74, 1500.00, 26.32),
(7, 3, '2024-11-04', 2143.93, 1, 1, 128.64, 2500.00, 85.76),
(8, 3, '2024-11-05', 203.04, 1, 1, 10.15, 1500.00, 13.54),
(10, 4, '2024-11-06', 647.10, 1, 3, 32.36, 2000.00, 32.36),
(10, 4, '2024-11-07', 3552.66, 1, 3, 177.63, 2000.00, 177.63),
(12, 5, '2024-11-08', 1284.98, 1, 3, 77.10, 2500.00, 51.40),
(12, 5, '2024-11-09', 539.99, 1, 1, 32.40, 2500.00, 21.60),
(14, 6, '2024-11-10', 344.99, 1, 1, 17.25, 1500.00, 23.00),
(14, 6, '2024-11-11', 707.99, 1, 1, 35.40, 1500.00, 47.20),
(15, 7, '2024-11-12', 212.88, 1, 2, 10.64, 1200.00, 17.74),
(2, 1, '2024-11-13', 1605.65, 1, 2, 80.28, 2000.00, 80.28),
(5, 2, '2024-11-14', 151.03, 1, 2, 7.55, 1500.00, 10.07),
(7, 3, '2024-11-15', 2526.54, 1, 2, 151.59, 2500.00, 101.06),
(3, 1, '2024-11-16', 325.49, 1, 1, 16.27, 2000.00, 16.27),
(2, 1, '2024-11-17', 922.23, 1, 2, 46.11, 2000.00, 46.11),
(8, 3, '2024-11-18', 511.23, 1, 2, 25.56, 1500.00, 34.08),
(10, 4, '2024-11-19', 1393.18, 1, 1, 69.66, 2000.00, 69.66),
(10, 4, '2024-11-20', 482.61, 1, 1, 24.13, 2000.00, 24.13),
(12, 5, '2024-11-21', 929.98, 1, 2, 55.80, 2500.00, 37.20),
(14, 6, '2024-11-22', 452.99, 1, 1, 22.65, 1500.00, 30.20),
(14, 6, '2024-11-23', 1238.98, 1, 2, 61.95, 1500.00, 82.60),
(2, 1, '2024-11-24', 271.24, 1, 1, 13.56, 2000.00, 13.56),
(7, 3, '2024-11-25', 643.49, 1, 1, 38.61, 2500.00, 25.74);

-- =====================================================
-- VERIFY DATA
-- =====================================================
SELECT 'regions' as table_name, COUNT(*) as row_count FROM regions
UNION ALL SELECT 'branches', COUNT(*) FROM branches
UNION ALL SELECT 'customers', COUNT(*) FROM customers
UNION ALL SELECT 'employees', COUNT(*) FROM employees
UNION ALL SELECT 'suppliers', COUNT(*) FROM suppliers
UNION ALL SELECT 'categories', COUNT(*) FROM categories
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'product_reviews', COUNT(*) FROM product_reviews
UNION ALL SELECT 'inventory', COUNT(*) FROM inventory
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'order_items', COUNT(*) FROM order_items
UNION ALL SELECT 'employee_sales', COUNT(*) FROM employee_sales;

-- =====================================================
-- SAMPLE QUERIES FOR TESTING
-- =====================================================
-- Total sales by branch
-- SELECT b.branch_name, SUM(o.total_amount) as total_sales FROM orders o JOIN branches b ON o.branch_id = b.branch_id GROUP BY b.branch_name;

-- Top selling products
-- SELECT p.product_name, SUM(oi.quantity) as units_sold FROM order_items oi JOIN products p ON oi.product_id = p.product_id GROUP BY p.product_name ORDER BY units_sold DESC LIMIT 10;

-- Customer spending by tier
-- SELECT membership_tier, COUNT(*) as customers, AVG(total_spent) as avg_spent FROM customers GROUP BY membership_tier;
