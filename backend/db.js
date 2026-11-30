require('dotenv').config();

/*
different from const pg = require('pg');
{} deconstructs pg object, so only get Pool attribute
*/
const {Pool} = require('pg');
const pool = new Pool({
    host: process.env.PGHOST,
    port: process.env.PGPORT,
    database: process.env.PGDATABASE,
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD
});

module.exports = pool;