const express = require('express');
const cors = require('cors');
const pool = require('./db')

const app = express();

app.use(cors());
app.use(express.json());
app.get('/flights', async (req, res) => {
    try {
        const result = await pool.query(
            'select * from flight'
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