import {Pool} from "pg";
import config from "./env";
export const pool = new Pool({
    connectionString: config.connection_string,
});

export const initDB = async() => {
    try{
        await pool.query(`
            CREATE TABLE IF NOT EXISTS users(
            id SERIAL PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            email VARCHAR(255) NOT NULL,
            password VARCHAR(255) NOT NULL,
            role VARCHAR(20) NOT NULL DEFAULT 'attendee'
            CHECK(role IN ('attendee','organizer')),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW()
            );
        `);
        console.log("Database CONNECTED");
    }
    catch (error){
        console.log("Database connection failed,error");
    }
};