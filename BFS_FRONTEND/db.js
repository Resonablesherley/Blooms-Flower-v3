const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool(process.env.MYSQL_URL || {
    host: process.env.MYSQLHOST,
    port: process.env.MYSQLPORT || 3306,
    user: process.env.MYSQLUSER,
    password: process.env.MYSQLPASSWORD,
    database: process.env.MYSQLDATABASE,
    waitForConnections: true,
    connectionLimit: 10
});

async function initDatabase() {
    const conn = await pool.getConnection();
    try {
        await conn.query(`
            CREATE TABLE IF NOT EXISTS products (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(150) NOT NULL,
                price DECIMAL(10, 2) NOT NULL,
                image VARCHAR(255) NOT NULL,
                stock INT DEFAULT 10,
                rating DECIMAL(3, 1) DEFAULT 5.0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await conn.query(`
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(120) NOT NULL,
                email VARCHAR(150) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                role VARCHAR(30) DEFAULT 'customer',
                phone VARCHAR(40),
                address TEXT,
                city VARCHAR(100),
                zip VARCHAR(20),
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await conn.query(`
            CREATE TABLE IF NOT EXISTS orders (
                id INT AUTO_INCREMENT PRIMARY KEY,
                order_code VARCHAR(30) UNIQUE NOT NULL,
                customer_name VARCHAR(120) NOT NULL,
                customer_email VARCHAR(150) NOT NULL,
                delivery_address TEXT,
                items JSON NOT NULL,
                total DECIMAL(10, 2) NOT NULL,
                status VARCHAR(60) DEFAULT 'Processing & Preparing',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await conn.query(`
            CREATE TABLE IF NOT EXISTS messages (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(120) NOT NULL,
                email VARCHAR(150) NOT NULL,
                message TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await conn.query(`
            CREATE TABLE IF NOT EXISTS reviews (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(120) NOT NULL,
                rating INT NOT NULL,
                text TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        const [rows] = await conn.query('SELECT COUNT(*) AS count FROM products');
        if (rows[0].count === 0) {
            await conn.query(`
                INSERT INTO products (name, price, image, stock, rating) VALUES
                ('Velvet Rose Bouquet', 1200.00, 'image_6fb81b.jpg', 15, 5.0),
                ('Purple Tulip Dream', 1450.00, 'image_6fbb67.jpg', 12, 5.0),
                ('Pastel Ribbon Mix', 1600.00, 'image_6fbbfd.jpg', 10, 5.0),
                ('Classic Red Rose Wrap', 1350.00, 'image_799a43.jpg', 18, 4.9),
                ('Pink Lily Arrangement', 1800.00, 'image_799d64.jpg', 8, 5.0),
                ('Sunshine Sunflower Bouquet', 1500.00, 'image_7999c4.jpg', 14, 4.9)
            `);
        }

        await conn.query(`
            INSERT IGNORE INTO users (name, email, password, role, phone, address, city, zip, notes)
            VALUES
            ('Blooms Admin', 'admin@blooms.com', 'admin123', 'admin', '09170000000', 'Blooms Flower Shop HQ', 'Davao City', '8000', 'Store Administrator'),
            ('Jane Doe', 'jane@example.com', 'bloom123', 'customer', '09123456789', '123 Sampaguita St.', 'Davao City', '8000', 'Prefers morning delivery')
        `);

        console.log('MySQL tables verified and seeded.');
    } finally {
        conn.release();
    }
}

module.exports = { pool, initDatabase };
