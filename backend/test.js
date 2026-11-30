const pool = require('./db');

async function test(){ 
    try {
        const result = await pool.query(    
            'select * from flight;'
        )
        console.log("successfully connected");
        console.log(result.rows);
    }
    catch (error) {
        console.error("connection failed");
        console.error(error.message);
    }
    finally {
        await pool.end();
    }
}

test();