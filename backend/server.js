const express = require('express');
const cors = require('cors');
const pool = require('./db')
const session = require('express-session');
const crypto = require('crypto');

const app = express();

app.use(cors({
    origin: "http://localhost:5173",
    credentials: true
}));

app.use(express.json());

app.use(session({ 
    name: 'airline.sid',
    secret: process.env.SUPER_SECRET_PASSWORD,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        maxAge: 1000 * 60 * 60
    }
}));

function hashPassword(password) {
    return crypto.createHash('md5').update(password).digest('hex');
}

// initial flights
app.get('/flights', async (req, res) => {
    try {
        const result = await pool.query(
            'select * from flight'
        );
        res.json(result.rows);
    }
    catch(error) {
        console.error(error.message);
        res.status(500).json({
            error: "fail to retrieve flights"
        });
    }
});

// search function
app.get('/flights/search', async (req, res) => {
    const {from, to, date} = req.query;
    try {
        const result = await pool.query( // backticks not quotes
            `select * 
            from flight
            where depart_airport = $1 and 
            arrive_airport = $2 and
            depart_date = $3 and
            (depart_date + depart_time) > NOW()
            order by depart_date, depart_time`,
            [from, to, date]
        );
        res.json(result.rows); // result.rows is an array of rows
    }
    catch(error) {
        console.error(error.message);
        res.status(500).json({
            error: "fail to retrieve flights"
        });
    }
});

app.listen(3000, () => {
    console.log('http://localhost:3000')
})