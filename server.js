const express = require('express');
const cors = require('cors');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'super_secret_expense_key_123'; // In production, use environment variables

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Initialize SQLite Database
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err);
    } else {
        console.log('Connected to SQLite database.');
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE,
            password TEXT
        )`);
        
        db.run(`CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            text TEXT,
            amount REAL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )`);
    }
});

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Format: Bearer <token>

    if (!token) return res.status(401).json({ message: "Access denied. No token provided." });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ message: "Invalid token." });
        req.user = user;
        next();
    });
};

// --- AUTHENTICATION ROUTES ---

// REGISTER
app.post('/api/register', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: "Username and password required" });

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const stmt = db.prepare("INSERT INTO users (username, password) VALUES (?, ?)");
        
        stmt.run([username, hashedPassword], function(err) {
            if (err) {
                if (err.message.includes("UNIQUE constraint failed")) {
                    return res.status(400).json({ message: "Username already exists" });
                }
                return res.status(500).json({ message: "Registration failed." });
            }
            res.status(201).json({ message: "User registered successfully!" });
        });
    } catch (error) {
        res.status(500).json({ message: "Internal server error." });
    }
});

// LOGIN
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: "Username and password required" });

    db.get("SELECT * FROM users WHERE username = ?", [username], async (err, user) => {
        if (err) return res.status(500).json({ message: "Database error." });
        if (!user) return res.status(401).json({ message: "Invalid username or password" });

        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) return res.status(401).json({ message: "Invalid username or password" });

        const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '2h' });
        res.json({ message: "Login successful", token, username: user.username });
    });
});

// --- TRANSACTION ROUTES ---

// GET all transactions for logged in user
app.get('/api/transactions', authenticateToken, (req, res) => {
    db.all("SELECT id, text, amount FROM transactions WHERE user_id = ?", [req.user.id], (err, rows) => {
        if (err) return res.status(500).json({ message: "Error reading transactions" });
        res.json(rows);
    });
});

// POST new transaction
app.post('/api/transactions', authenticateToken, (req, res) => {
    const { text, amount } = req.body;
    if (!text || amount === undefined) {
        return res.status(400).json({ message: "Text and amount are required" });
    }

    const stmt = db.prepare("INSERT INTO transactions (user_id, text, amount) VALUES (?, ?, ?)");
    stmt.run([req.user.id, text, Number(amount)], function(err) {
        if (err) return res.status(500).json({ message: "Error saving transaction" });
        res.status(201).json({ id: this.lastID, text, amount: Number(amount) });
    });
});

// DELETE transaction
app.delete('/api/transactions/:id', authenticateToken, (req, res) => {
    const idToRemove = parseInt(req.params.id);
    const stmt = db.prepare("DELETE FROM transactions WHERE id = ? AND user_id = ?");
    
    stmt.run([idToRemove, req.user.id], function(err) {
        if (err) return res.status(500).json({ message: "Error deleting transaction" });
        if (this.changes === 0) return res.status(404).json({ message: "Transaction not found or unauthorized" });
        res.json({ message: "Transaction deleted" });
    });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
