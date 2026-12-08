const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();
const { pool, initDatabase } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

// Products
app.get('/api/products', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM products ORDER BY id ASC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/products', async (req, res) => {
    const { name, price, image, stock } = req.body;
    try {
        const [result] = await pool.query(
            'INSERT INTO products (name, price, image, stock) VALUES (?, ?, ?, ?)',
            [name, price, image, stock ?? 10]
        );
        const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [result.insertId]);
        res.status(201).json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/products/:id', async (req, res) => {
    const { name, price, image, stock } = req.body;
    try {
        await pool.query(
            'UPDATE products SET name = ?, price = ?, image = ?, stock = ? WHERE id = ?',
            [name, price, image, stock, req.params.id]
        );
        const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
        res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/products/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Auth & Profile
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const [rows] = await pool.query(
            'SELECT id, name, email, role, phone, address, city, zip, notes FROM users WHERE LOWER(email) = LOWER(?) AND password = ?',
            [email, password]
        );
        if (rows.length === 0) return res.status(401).json({ error: 'Invalid email or password.' });
        res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/register', async (req, res) => {
    const { name, email, phone, password } = req.body;
    try {
        const [result] = await pool.query(
            "INSERT INTO users (name, email, phone, password, role) VALUES (?, ?, ?, ?, 'customer')",
            [name, email, phone, password]
        );
        const [rows] = await pool.query(
            'SELECT id, name, email, role, phone, address, city, zip, notes FROM users WHERE id = ?',
            [result.insertId]
        );
        res.status(201).json(rows[0]);
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Email is already registered.' });
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/users/:email', async (req, res) => {
    const { name, phone, address, city, zip, notes } = req.body;
    try {
        await pool.query(
            'UPDATE users SET name = ?, phone = ?, address = ?, city = ?, zip = ?, notes = ? WHERE LOWER(email) = LOWER(?)',
            [name, phone, address, city, zip, notes, req.params.email]
        );
        const [rows] = await pool.query(
            'SELECT id, name, email, role, phone, address, city, zip, notes FROM users WHERE LOWER(email) = LOWER(?)',
            [req.params.email]
        );
        res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Orders
function formatOrder(row) {
    return {
        ...row,
        items: typeof row.items === 'string' ? JSON.parse(row.items) : row.items
    };
}

app.get('/api/orders', async (req, res) => {
    const { email } = req.query;
    try {
        if (email) {
            const [rows] = await pool.query(
                'SELECT * FROM orders WHERE LOWER(customer_email) = LOWER(?) ORDER BY created_at DESC',
                [email]
            );
            return res.json(rows.map(formatOrder));
        }
        const [rows] = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
        res.json(rows.map(formatOrder));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/orders', async (req, res) => {
    const { customerName, customerEmail, deliveryAddress, items, total } = req.body;
    const orderCode = Math.floor(100000 + Math.random() * 900000).toString();
    try {
        const [result] = await pool.query(
            'INSERT INTO orders (order_code, customer_name, customer_email, delivery_address, items, total) VALUES (?, ?, ?, ?, ?, ?)',
            [orderCode, customerName, customerEmail, deliveryAddress || '', JSON.stringify(items), total]
        );
        const [rows] = await pool.query('SELECT * FROM orders WHERE id = ?', [result.insertId]);
        res.status(201).json(formatOrder(rows[0]));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.patch('/api/orders/:id/status', async (req, res) => {
    try {
        await pool.query('UPDATE orders SET status = ? WHERE id = ?', [req.body.status, req.params.id]);
        const [rows] = await pool.query('SELECT * FROM orders WHERE id = ?', [req.params.id]);
        res.json(formatOrder(rows[0]));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Messages
app.get('/api/messages', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM messages ORDER BY created_at DESC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/messages', async (req, res) => {
    const { name, email, message } = req.body;
    try {
        const [result] = await pool.query(
            'INSERT INTO messages (name, email, message) VALUES (?, ?, ?)',
            [name, email, message]
        );
        const [rows] = await pool.query('SELECT * FROM messages WHERE id = ?', [result.insertId]);
        res.status(201).json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/messages/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM messages WHERE id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Reviews
app.get('/api/reviews', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM reviews ORDER BY created_at DESC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/reviews', async (req, res) => {
    const { name, rating, text } = req.body;
    try {
        const [result] = await pool.query(
            'INSERT INTO reviews (name, rating, text) VALUES (?, ?, ?)',
            [name, rating, text]
        );
        const [rows] = await pool.query('SELECT * FROM reviews WHERE id = ?', [result.insertId]);
        res.status(201).json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

initDatabase()
    .then(() => {
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Blooms Flower Shop running on port ${PORT}`);
        });
    })
    .catch((err) => {
        console.error('MySQL initialization error:', err);
        process.exit(1);
    });
