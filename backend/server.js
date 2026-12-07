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
        httpOnly: true,
        secure: false,
        maxAge: 1000 * 60 * 60
    }
}));

function hashPassword(password) {
    return crypto.createHash('md5').update(password).digest('hex');
}

// create session
function createSession(req, role, username) {
    return new Promise((resolve, reject) => {
        req.session.regenerate(error => {
            if (error) {
                return reject(error);
            }

            req.session.user = {
                role: role,
                username: username
            };

            req.session.save(error => {
                if (error) {
                    return reject(error);
                }
                resolve();
            });

        });
    });
}

// login authorization
function requireLogin(req, res, next) {
    if (!req.session.user) { // not logged in yet
        return res.status(401).json({
            error: 'must be logged in!'
        });
    }
    next();
}

// role authorization
function requireRole(role) {
    return (req, res, next) => {
        if (!req.session.user) {
            return res.status(401).json({
                error: 'must be logged in!'
            });
        }
        if (req.session.user.role != role) {
            return res.status(403).json({
                error: 'not authorized to access this'
            });
        }
        next();
    } // return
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
        console.error(error);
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
        console.error(error);
        res.status(500).json({
            error: "fail to retrieve flights"
        });
    }
});

// customer registration
app.post('/register/customer', async (req, res) => {
    try {
        const {
            email,
            name,
            password,
            building_number,
            street,
            city,
            state,
            phone_number,
            passport_number,
            passport_expiration,
            passport_country,
            date_of_birth
        } = req.body;

        const requiredInputs = [
            email,
            name,
            password,
            building_number,
            street,
            city,
            state,
            phone_number,
            passport_number,
            passport_expiration,
            passport_country,
            date_of_birth 
        ]

        if (requiredInputs.some(
            field => field == null || String(field).trim() == '')) {
                return res.status(400).json({error: "FILL IN ALL FIELDS"});
            }
            
        const newEmail = email.trim().toLowerCase();
        const hashPass = hashPassword(password);

        await pool.query(
            `insert into customer (
            email,
            name,
            password,
            building_number,
            street,
            city,
            state,
            phone_number,
            passport_number,
            passport_expiration,
            passport_country,
            date_of_birth 
            )
            values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
            [
                newEmail,
                name,
                hashPass,
                building_number,
                street,
                city,
                state,
                phone_number,
                passport_number,
                passport_expiration,
                passport_country,
                date_of_birth 
            ]
        )
        res.status(201).json({
            message: 'customer account successfully made!'
        })
    }
    catch(error){
        console.error(error);
        if (error.code == '23505') {
            return res.status(409).json({ // 409 = request valid, but conflicts
                error: 'email in use'
            });
        }
        res.status(500).json({
            error: 'failed to register customer account'
        });
    }
});

// staff registration
app.post('/register/staff', async (req, res) => {
    const sep = await pool.connect();
    try {
        const {
            username,
            airline_name,
            password,
            first_name,
            last_name,
            date_of_birth,
            email,
            phone_numbers
        } = req.body;

        const requiredInputs = [
            username,
            airline_name,
            password,
            first_name,
            last_name,
            date_of_birth,
            email
        ];

        if (requiredInputs.some(
            field => field == null || String(field).trim() == '')) {
                return res.status(400).json({error: "FILL IN ALL FIELDS"});
            }
            
        const hashPass = hashPassword(password);

        //transaction
        await sep.query("BEGIN");

        await sep.query(
            `insert into staff (
            username,
            airline_name,
            password,
            first_name,
            last_name,
            date_of_birth,
            email
            )
            values ($1, $2, $3, $4, $5, $6, $7)`,
            [
                username,
                airline_name,
                hashPass,
                first_name,
                last_name,
                date_of_birth,
                email
            ]
        );

        const phones = Array.isArray(phone_numbers) ? phone_numbers : [];

        for (const phone of phones) {
            if (phone != null && String(phone).trim() != '') {
                await sep.query(
                    `insert into phone (username, phone_number)
                    values ($1, $2)`,
                    [username, String(phone).trim()]
                );
            }
        }

        await sep.query('COMMIT');
        res.status(201).json({
            message: 'staff account successfully made!'
        });
    } catch(error){
        await sep.query('ROLLBACK');
        console.error(error);

        if (error.code == '23505') {
            return res.status(409).json({ // 409 = request valid, but conflicts
                error: 'username in use'
            });
        }
        res.status(500).json({
            error: 'failed to register staff account'
        });
    } finally {
        sep.release();
    }
});

// customer login
app.post('/login/customer', async (req, res) => {
    try {
        const {email, password} = req.body;
        if (!email || !password) {
            return res.status(400).json({
                error: 'fill out both email and password fields!'
            });
        }

        const newEmail = email.trim().toLowerCase();
        const hashPass = hashPassword(password);

        const result = await pool.query(
            `select email
            from customer
            where email = $1 and password = $2`,
            [newEmail, hashPass]
        );

        if (result.rows.length == 0) {
            return res.status(401).json({
                error: 'invalid email or password'
            });
        }

        await createSession(req, 'customer', result.rows[0].email);
        res.status(200).json({
            message: 'customer login successful',
            role: 'customer'
        });
    } catch(error) {
        console.error(error);
        res.status(500).json({
            error: 'customer login failed'
        });
    }
});

//staff loging
app.post('/login/staff', async (req, res) => {
try {
        const {username, password} = req.body;
        if (!username || !password) {
            return res.status(400).json({
                error: 'fill out both username and password fields!'
            });
        }

        const hashPass = hashPassword(password);

        const result = await pool.query(
            `select username
            from staff
            where username = $1 and password = $2`,
            [username.trim(), hashPass]
        );

        if (result.rows.length == 0) {
            return res.status(401).json({
                error: 'invalid username or password'
            });
        }

        await createSession(req, 'staff', result.rows[0].username);
        res.status(200).json({
            message: 'staff login successful',
            role: 'staff'
        });
    } catch(error) {
        console.error(error);
        res.status(500).json({
            error: 'staff login failed'
        });
    }
});

// check if logged in
app.get('/auth/me', (req, res) => {
    if (!req.session.user) {
        return res.json({
            loggedIn: false
        });
    }
    res.json({
        loggedIn: true,
        role: req.session.user.role,
        username: req.session.user.username
    });
});

// logout
app.post('/logout', (req, res) => {
    req.session.destroy(error => {
        if (error) {
            return res.status(500).json({
                error: 'could not log out!'
            });
        }
        res.clearCookie('airline.sid');
        res.json({
            message: 'successfully logged out!'
        });
    });
});

// customer use cases

// customer view flights
app.get('/customer/flights', requireRole('customer'), async (req, res) => {
    try {
        const email = req.session.user.username;
        const result = await pool.query(
            `select
                id,
                airline_name,
                flight_number,
                depart_date,
                depart_time,
                status,
            from ticket t
            join flight f
                on t.airline_name = f.airline_name
                and t.flight_number = f.flight_number
                and t.depart_date = f.depart_date
                and t.depart_time = f.depart_time
            where t.customer_email = $1
            order by f.depart_date, f.depart_time`,
            [email]
        )

        res.json(result.rows)
    } catch(error) {
        console.error(error);
        res.status(500).json({
            error: 'could not retrieve flights for view'
        })
    }
});
app.listen(3000, () => {
    console.log('http://localhost:3000')
});