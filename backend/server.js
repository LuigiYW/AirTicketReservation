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

//get the airline staff is working for
// no try block
async function getAirline(username) {
    const result = await pool.query(
        `select airline_name
        from staff
        where username = $1`,
        [username]
    );
    if (result.rows.length == 0) {
        throw new Error("Staff account could not be found");
    }
    return result.rows[0].airline_name;
}

// search flights function fur customer
app.get('/flights/search', async (req, res) => {
    try {
        const {from, to, date} = req.query;
        if (!from && !to && !date) {
            return res.status(400).json({
                error: "Pleasee fill out at least one field"
            });
        }
        
        //values for parameterized query
        const values = [];
        // conditions for query
        const conditions = [`(f.depart_date + f.depart_time) > NOW()`];

        if (from && from.trim() != '') {
            values.push(`%${from.trim()}%`);
            conditions.push(
                `(departure.city ILIKE $${values.length} or departure.name ILIKE $${values.length})`
            );
        }
        if (to && to.trim() != '') {
            values.push(`%${to.trim()}%`);
            conditions.push(
                `(arrival.city ILIKE $${values.length} or arrival.name ILIKE $${values.length})`
            );
        }
        if (date && date.trim() != '') {
            values.push(date.trim());
            conditions.push(
                `(f.depart_date = $${values.length})`
            );
        }

        //query
        const result = await pool.query( // backticks not quotes
            `select
                f.airline_name,
                f.flight_number,
                f.depart_date,
                f.depart_time,
                f.arrive_date,
                f.arrive_time,
                f.depart_airport,
                f.arrive_airport,
                f.price,
                f.status,
                a.seats as total_seats,
                a.seats - (
                    select count(*)
                    from ticket T
                    where t.airline_name = f.airline_name
                        and t.flight_number = f.flight_number
                        and t.depart_date = f.depart_date
                        and t.depart_time = f.depart_time
                ) as available_seats
            from flight f
            join airplane a
                on f.airline_name = a.airline_name
                and f.airplane_id = a.id
            join airport departure
                on f.depart_airport = departure.name
            join airport arrival
                on f.arrive_airport = arrival.name
            where ${conditions.join(' and ')}
            order by f.depart_date, f.depart_time`,
            values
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

// customer view flights (tickets)
app.get('/customer/flights', requireRole('customer'), async (req, res) => {
    try {
        const email = req.session.user.username;
        const result = await pool.query(
            `select
                id,
                f.airline_name,
                f.flight_number,
                f.depart_date,
                f.depart_time,
                f.status
            from ticket t
            join flight f
                on t.airline_name = f.airline_name
                and t.flight_number = f.flight_number
                and t.depart_date = f.depart_date
                and t.depart_time = f.depart_time
            where t.customer_email = $1
                and (f.depart_date + f.depart_time) > NOW()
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

// customer purchase ticket
app.post('/customer/purchase', requireRole('customer'), async(req, res) => {
    const sep = await pool.connect();

    try {
        const {
            flights,
            card_type,
            card_number,
            card_name,
            expiration
        } = req.body;
            
        // check all fields
        if (
            !Array.isArray(flights) ||
            flights.length == 0 ||
            [card_type,
            card_number,
            card_name,
            expiration].some(field =>
                field == null || String(field).trim() == ''
            )
        ) {
            return res.status(400).json({
                error: "select at least one flight and fill out all card information"
            });
        }

        // credit or debit
        if(!['Credit', 'Debit'].includes(card_type)) {
            return res.status(400).json({error: "Card must be credit or debit"});
        }

        // check all needed properties of each flight
        for (const flight of flights) {
            if (
                !flight.airline_name ||
                flight.flight_number == null ||
                !flight.depart_date ||
                !flight.depart_time
            ) {
                return res.status(400).json({
                    error: 'invalid flight information'
                })
            }
        }

        // check for duplicates
        const flightKeys = flights.map(flight => 
            `${flight.airline_name},${flight.flight_number},${flight.depart_date},${flight.depart_time}`
        );
        // Set removes duplicates
        if (new Set(flightKeys).size != flights.length) {
            return res.status(400).json({
                error: 'selected same flight more than once'
            })
        }

        //sort flights to reduce chance of deadlock
        const orderedFlights = [...flights].sort((a,b) => { // create copy of flihgts
            const keyA = `${a.airline_name},${a.flight_number},${a.depart_date},${a.depart_time}`
            const keyB = `${b.airline_name},${b.flight_number},${b.depart_date},${b.depart_time}`
            return keyA.localeCompare(keyB); // sorts alphabetically
        })

        await sep.query("BEGIN"); // transaciton

        const verifiedFlights = [];
        for (const flight of orderedFlights) {
        // flight
            const flightResult = await sep.query(
                `select
                    f.airline_name,
                    f.flight_number,
                    f.depart_date,
                    f.depart_time,
                    f.price,
                    a.seats,
                    f.depart_date + f.depart_time > NOW() as future
                from flight f
                join airplane a
                    on f.airline_name = a.airline_name
                    and f.airplane_id = a.id
                where f.airline_name = $1
                    and f.flight_number = $2
                    and f.depart_date = $3
                    and f.depart_time = $4
                for update of f`,
                [flight.airline_name, flight.flight_number, flight.depart_date, flight.depart_time]
            );
            
            // flight not found
            if (flightResult.rows.length == 0) {
                await sep.query('ROLLBACK');
                return res.status(404).json({
                    error: 'flight not found'
                })
            }

            const flightInfo = flightResult.rows[0]

            //check for if flight has already departed
            if (!flightInfo.future) { // if not in future
                await sep.query('ROLLBACK');
                return res.status(400).json({
                    error: "One of the flights has already departed, cannot purchase ticket for it"
                });
            }

            // count tickets / available seats
            const ticketCountResult = await sep.query(
                `select count(*) as ticket_count
                from ticket
                where airline_name = $1
                    and flight_number = $2
                    and depart_date = $3
                    and depart_time = $4`,
                [flight.airline_name, flight.flight_number, flight.depart_date, flight.depart_time]
            );

            const tickets = Number( // ticket_count stored as string
                ticketCountResult.rows[0].ticket_count
            );

            if (tickets >= Number(flightInfo.seats)) { // check capacity of flight
                await sep.query('ROLLBACK');
                return res.status(409).json({
                    error: `Flight ${flight.flight_number} is sold out, unable to purchase tickets`
                });
            }

            verifiedFlights.push({
                flight,
                tickets,
                seats: Number(flightInfo.seats)
            });
        }

        // insert ticket / payment info
        const email = req.session.user.username;
        const purchased = [];
        
        for (const item of verifiedFlights) {
            const flight = item.flight;

            const ticketResult = await sep.query(
                `insert into ticket(
                    customer_email,
                    airline_name,
                    flight_number,
                    depart_date,
                    depart_time,
                    card_type,
                    card_number,
                    card_name,
                    expiration,
                    purchase_date,
                    purchase_time
                )
                values ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_DATE, CURRENT_TIME)
                returning id`,
                [   
                    email,
                    flight.airline_name,
                    flight.flight_number,
                    flight.depart_date,
                    flight.depart_time,
                    card_type,
                    card_number,
                    card_name,
                    expiration
                ]
            ); // return ticket id

            purchased.push({
                airline_name: flight.airline_name,
                flight_number: flight.flight_number,
                depart_date: flight.depart_date,
                depart_time: flight.depart_time,
                ticket_id: ticketResult.rows[0].id,
                seats_left: item.seats - item.tickets - 1
            });
        }

        await sep.query('COMMIT'); // COMMIT!!!

        res.status(201).json({
            message: 'Tickets for all selected flights purchased successfully',
            purchased
        })
    } // try
    catch(error) {
        await sep.query('ROLLBACK');
        console.error(error);
        res.status(500).json({
            error: 'could not purchase ticket'
        })
    }
    finally {
        sep.release();
    }
});

// customer view previous flights
app.get('/customer/flights/previous', requireRole('customer'), async(req, res) => {
    try {
        const email = req.session.user.username;
        // left join makes sure left table (flight) has all its tuples guaranteed
        const result = await pool.query(
            `select
                f.airline_name,
                f.flight_number,
                f.depart_date,
                f.depart_time,
                f.arrive_date,
                f.arrive_time,
                f.depart_airport,
                f.arrive_airport,
                f.status,
                r.rating,
                r.comment
            from flight f
            left join review r
                on r.airline_name = f.airline_name
                and r.flight_number = f.flight_number
                and r.depart_date = f.depart_date
                and r.depart_time = f.depart_time
                and r.customer_email = $1
            where (f.arrive_date + f.arrive_time) < NOW()
                and exists (
                    select *
                    from ticket t
                    where t.customer_email = $1
                        and t.airline_name = f.airline_name
                        and t.flight_number = f.flight_number
                        and t.depart_date = f.depart_date
                        and t.depart_time = f.depart_time
                )
            order by f.depart_date desc, f.depart_time desc`,
            [email]
        );
        res.json(result.rows);

    } catch(error) {
        console.error(error);
        res.status(500).json({
            error: 'could not retrieve previous flights'
        });
    }
});

// customer review submit
app.post('/customer/review', requireRole('customer'), async (req, res) => {
    try {
        const {
            airline_name,
            flight_number,
            depart_date,
            depart_time,
            rating,
            comment
        } = req.body;
        const email = req.session.user.username;

        const requiredInputs = [
            airline_name,
            flight_number,
            depart_date,
            depart_time,
            rating
        ]
        if (requiredInputs.some(field => // enforce
            field == null || String(field).trim() == '' 
        )) {
            return res.status(400).json({
                error: 'Missing required information for review'
            })
        }

        // check rating
        const numRating = Number(rating);
        if (!Number.isInteger(numRating) || numRating < 0 || numRating > 10) {
            return res.status(400).json({
                error: 'Rating must be integer between 0 and 10'
            });
        }

        // check comment
        if (comment != null && (typeof comment != 'string' || comment.length > 500)) {
            return res.status(400).json({
                error: 'Comment must be 500 characters or lower.'
            });
        }

        // check customer purchased flight AND it was in past
        const flightResult = await pool.query(
            `select *
            from flight f
            where f.airline_name = $1
                and f.flight_number = $2
                and f.depart_date = $3
                and f.depart_time = $4
                and (f.arrive_date + f.arrive_time < NOW())
                and exists (
                    select *
                    from ticket t
                    where t.customer_email = $5
                        and t.airline_name = f.airline_name
                        and t.flight_number = f.flight_number
                        and t.depart_date = f.depart_date
                        and t.depart_time = f.depart_time
                )`,
            [airline_name, flight_number, depart_date, depart_time, email]
        );
        if (flightResult.rows.length == 0) {
            return res.status(403).json({
                error: 'Unable to retrieve flight'
            })
        }

        // actual insert
        await pool.query(
            `insert into review (
                customer_email,
                airline_name,
                flight_number,
                depart_date,
                depart_time,
                rating,
                comment
            )
            values ($1, $2, $3, $4, $5, $6, $7)`,
            [   email,
                airline_name,
                flight_number,
                depart_date,
                depart_time,
                rating,
                comment || null
            ]
        );

        res.status(201).json({
            message: "review successfully submitted!"
        })

    } catch(error) {
        console.error(error);
        if (error.code == '23505') {
            return res.status(409).json({ // 409 = request valid, but conflicts
                error: 'this flight has already been reviewed by you'
            });
        }
        res.status(500).json({
            error: 'could not submit review'
        });
    }
})

// similar to search function for customer
// view / search flights for staff
app.get('/staff/flights', requireRole('staff'), async (req, res) => {
    try {
        const airline = await getAirline(req.session.user.username);

        const {from, to, startDate, endDate} = req.query;
        
        //values for parameterized query
        const values = [airline];
        // conditions for query
        const conditions = [`f.airline_name = $1`];
        // when dates not selected
        if (!from && !to && !startDate && !endDate) {
            conditions.push('f.depart_date >= CURRENT_DATE');
            conditions.push('f.depart_date <= CURRENT_DATE+30');
        }

        if (from && from.trim() != '') {
            values.push(`%${from.trim()}%`);
            conditions.push(
                `(departure.city ILIKE $${values.length} or departure.name ILIKE $${values.length})`
            );
        }
        if (to && to.trim() != '') {
            values.push(`%${to.trim()}%`);
            conditions.push(
                `(arrival.city ILIKE $${values.length} or arrival.name ILIKE $${values.length})`
            );
        }
        if (startDate && startDate.trim() != '') {
            values.push(startDate.trim());
            conditions.push(
                `(f.depart_date >= $${values.length})`
            );
        }
        if (endDate && endDate.trim() != '') {
            values.push(endDate.trim());
            conditions.push(
                `(f.depart_date <= $${values.length})`
            );
        }

        //query finds flight info, seats, and tickets
        const result = await pool.query( // backticks not quotes
            `select
                f.airline_name,
                f.flight_number,
                f.depart_date,
                f.depart_time,
                f.arrive_date,
                f.arrive_time,
                f.depart_airport,
                f.arrive_airport,
                f.airplane_id,
                f.price,
                f.status,
                a.seats as total_seats,
                count(t.id)::int as tickets_sold,
                a.seats - (count(t.id)::int) as available_seats
            from flight f
            join airplane a
                on f.airline_name = a.airline_name
                and f.airplane_id = a.id
            left join ticket t
                on t.airline_name = f.airline_name
                and t.flight_number = f.flight_number
                and t.depart_date = f.depart_date
                and t.depart_time = f.depart_time
            join airport departure
                on f.depart_airport = departure.name
            join airport arrival
                on f.arrive_airport = arrival.name
            where ${conditions.join(' and ')}
            group by f.airline_name,
                f.flight_number,
                f.depart_date,
                f.depart_time,
                f.arrive_date,
                f.arrive_time,
                f.depart_airport,
                f.arrive_airport,
                f.airplane_id,
                f.price,
                f.status,
                a.seats
            order by f.depart_date, f.depart_time`,
            values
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

// staff change status of flight
app.patch('/staff/flights/status', requireRole('staff'), async (req, res) => {
    try {
        const airline = await getAirline(req.session.user.username);
        const {
            flight_number,
            depart_date,
            depart_time,
            status
        } = req.body;

        // check inputs
        if (!['On-time', 'Delayed'].includes(status) ||
            [flight_number, depart_date, depart_time].some(
            field => field == null || String(field).trim() == '' )) {
                return res.status(400).json({
                    error: 'Invalid flight information or status'
                });
            }
        
        const result = await pool.query(
            `update flight
            set status = $1
            where airline_name = $2
                and flight_number = $3
                and depart_date = $4
                and depart_time = $5
            returning *`,
            [status, airline, flight_number, depart_date, depart_time]
        );

        if (result.rows.length == 0) {
            return res.status(404).json({
                error: 'Flight not found'
            })
        }
        res.status(201).json({
            message: 'Flight status updated',
            flight: result.rows[0]
        });
    } catch(error) {
        console.error(error);
        res.status(500).json({
            error: 'Couldnt update flight status'
        })
    }
});

// staff add airplane
app.post('/staff/airplanes/create', requireRole('staff'), async (req, res) => {
    try {
        const airline = await getAirline(req.session.user.username);
        const {id, seats, manufacturer, age} = req.body;

        // check valid inputs
        if ([id, seats, manufacturer, age].some(
            field => field == null || String(field).trim() == '') ||
            !Number.isInteger(Number(id)) || Number(id) < 0 ||
            !Number.isInteger(Number(seats)) || Number(seats) <= 0 ||
            !Number.isInteger(Number(age)) || Number(age) < 0
        ) {
            return res.status(400).json({
                error: 'Enter valid flight information!!'
            });
        }

        const result = await pool.query(
            `insert into airplane (
                airline_name,
                id,
                seats,
                manufacturer,
                age
            )
            values ($1, $2, $3, $4, $5)
            returning *`,
            [
                airline,
                Number(id),
                Number(seats),
                manufacturer,
                Number(age)
            ]
        );

        const airplanes = await pool.query(
            `select *
            from airplane
            where airline_name = $1
            order by id`,
            [airline]
        );

        res.status(201).json({
            message: 'Airplane added successfully',
            airplane: result.rows[0],
            airplanes: airplanes.rows
        })

    } catch(error) {
        console.error(error);
        if (error.code == '23505') {
            return res.status(409).json({
                error: `ID already in use for an airplane this airline`
            });
        }
        res.status(500).json({
            error: 'Couldnt add airplane'
        });
    }
});

app.post('/staff/flights/create', requireRole('staff'), async (req, res) => {
    try {
        const airline = await getAirline(req.session.user.username);

        const {
            flight_number,
            depart_date,
            depart_time,
            arrive_date,
            arrive_time,
            depart_airport,
            arrive_airport,
            airplane_id,
            price,
            status
        } = req.body

        const requiredInputs = [
            flight_number,
            depart_date,
            depart_time,
            arrive_date,
            arrive_time,
            depart_airport,
            arrive_airport,
            airplane_id,
            price,
            status
        ]

        //check valid inputs
        if (!['On-time', 'Delayed'].includes(status) ||
            requiredInputs.some(field => field == null || String(field).trim() == '' ) ||
            !Number.isInteger(Number(flight_number)) || Number(flight_number) < 0 ||
            !Number.isInteger(Number(airplane_id)) || Number(airplane_id) < 0 ||
            Number(price) < 0
        ) {
                return res.status(400).json({
                    error: 'Enter valid flight infomration!'
                });
        }
        
        // arrival must be after departure
        if (arrive_date + arrive_time <= depart_date + depart_time) {
            return res.status(400).json({error: 'Arrival must be after departure'});
        }

        //departure must be after now
        const checkTime = await pool.query(
            `select ($1::date + $2::time) > NOW() as future`,
            [depart_date, depart_time]
        );
        if (checkTime.rows[0].future) {
            return res.status(400).json({error: 'Departure must be in the future!'});
        }

        // find airplane associated with wanted flight
        const airplane = await pool.query(
            `select id
            from airplane
            where airline_name = $1 and id = $2`,
            [airline, Number(airplane_id)]
        );
        if (airplane.rows.length == 0) {
            return res.status(400).json({error: 'Unable to find this airplane in your airline'});
        }

        // insert flight
        const result = await pool.query(
            `insert into flight (
                airline_name,
                flight_number,
                depart_date,
                depart_time,
                arrive_date,
                arrive_time,
                depart_airport,
                arrive_airport,
                airplane_id,
                price,
                status
            )
            values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            returning *`,
            [
                airline,
                Number(flight_number),
                depart_date,
                depart_time,
                arrive_date,
                arrive_time,
                depart_airport,
                arrive_airport,
                Number(airplane_id),
                Number(price),
                status
            ]
        );

        res.status(201).json({
            message: 'Flight successfully created',
            flight: result.rows[0]
        })

    } catch(error) {
        console.error(error);
        if (error.code == '23505') {
            return res.status(409).json({
                error: `Flight with this number, departure date and time already exists`
            });
        }

        res.status(500).json({error: 'Couldnt create flight'});
    }
});

// staff view ratings for flight
app.get('/staff/flights/ratings', requireRole('staff'), async (req, res) => {
    try {
        const airline = await getAirline(req.session.user.username);
        const { flight_number, depart_date, depart_time} = req.query;
        if ([airline, flight_number, depart_date, depart_time].some(
            field => field == null || String(field).trim() == '')) {
                return res.status(400).json({error: 'Mssing flight information'})
        }

        // find reviews
        const result = await pool.query(
            `select
                r.customer_email,
                c.name as customer_name,
                r.rating,
                r.comment
            from review r
            join customer c on r.customer_email = c.email
            where r.airline_name = $1
                and r.flight_number = $2
                and r.depart_date = $3
                and r.depart_time = $4
            order by r.rating desc, c.name`,
            [airline, flight_number, depart_date, depart_time]
        )
        // ok to have 0 reviews

        // ok to have no average
        const average = await pool.query(
            `select
                round(avg(rating), 2) as average_rating,
                count(*)::int as review_count
            from review
            where airline_name = $1
                and flight_number = $2
                and depart_date = $3
                and depart_time = $4`,
            [airline, flight_number, depart_date, depart_time]
        );

        res.json({
            summary: average.rows[0],
            reviews: result.rows
        });
    } catch(error) {
        console.error(error);
        res.status(500).json({error: 'couldnt retrieve flighr ratings'})
    }
});

// staff gets customers from one flihgt
app.get('/staff/flights/customers', requireRole('staff'), async (req,res) => {
    try {
        const airline = await getAirline(req.session.user.username);
        const { flight_number, depart_date, depart_time} = req.query;
        if ([airline, flight_number, depart_date, depart_time].some(
            field => field == null || String(field).trim() == '')) {
                return res.status(400).json({error: 'Mssing flight information'})
        }

        // get customers
        const result = await pool.query(
            `select distinct
                c.email,
                c.name,
                c.phone_number
            from ticket t
            join customer c on t.customer_email = c.email
            where t.airline_name = $1
                and t.flight_number = $2
                and t.depart_date = $3
                and t.depart_time = $4
            order by c.name`,
            [airline, flight_number, depart_date, depart_time]
        ); // ok to have 0 customers

        res.json(result.rows);
    } catch(error) {
        console.error(error);
        res.status(500).json({error: 'couldnt retrieve customers for the flight above'})
    }
});

// get sales / ticket report!!!
app.get('/staff/reports', requireRole('staff'), async (req,res) => {
    try {
        const airline = await getAirline(req.session.user.username);
        const {startDate, endDate} = req.query;
        if ([airline, startDate, endDate].some(
            field => field == null || String(field).trim() == '') ||
            startDate > endDate) {
                return res.status(400).json({error: 'Provide valid date range!'})
        }

        // get tickets and total moneys
        const result = await pool.query(
            `select
                count(t.id)::int as tickets_sold,
                coalesce(sum(f.price), 0)::numeric(10,2) as total_revenue
            from ticket t
            join flight f
                on t.airline_name = f.airline_name
                and t.flight_number = f.flight_number
                and t.depart_date = f.depart_date
                and t.depart_time = f.depart_time
            where t.airline_name = $1
                and t.purchase_date between $2 and $3`,
            [airline, startDate, endDate]
        );
        res.json(result.rows[0]);
    } catch(error) {
        console.error(error);
        res.status(500).json({error:'could not receive sales report'})
    }
})

// staff monthly report sales
app.get('/staff/reports/monthly', requireRole('staff'), async (req,res) => {
    try {
        const airline = await getAirline(req.session.user.username);
        const year = Number(req.query.year);

        if(!Number.isInteger(year) || year < 2000 || year > 2200) {
            return res.status(400).json({error:'provide a valid year!'})
        }

        // get month and tickets sold in each month
        const result = await pool.query(
            `select
                extract(month from purchase_date)::int as month,
                count(*)::int as tickets_sold
            from ticket
            where airline_name = $1
                and extract(year from purchase_date) = $2
            group by extract(month from purchase_date)
            order by month`,
            [airline, year]
        );
        res.json(result.rows);
    } catch(error) {
        console.error(error);
        res.status(500).json({error:'could not retrieve monthly sales report'})
    }
});

//staff get airplanes
app.get('/staff/airplanes', requireRole('staff'), async (req,res) => {
    try {
        const airline = await getAirline(req.session.user.username);

        const result = await pool.query(
            `select id, seats, manufacturer, age
            from airplane
            where airline_name = $1
            order by id`,
            [airline]
        )
        res.json(result.rows);
    } catch(error) {
        console.error(error);
        res.status(500).json({error:'could not retrieve flights from aiarline'})
    }
});

app.listen(3000, () => {
    console.log('http://localhost:3000')
});