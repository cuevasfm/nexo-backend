const mysql = require('mysql2');
const dotenv = require('dotenv');

dotenv.config();

// Crear un pool de conexiones para mejor rendimiento
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '', // Default to empty based on user .env
    database: process.env.DB_NAME || 'nexo',
    port: process.env.DB_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Convertir el pool para usar promesas (async/await)
const promisePool = pool.promise();

// Probar conexión inicial
promisePool.getConnection()
    .then((connection) => {
        console.log('Successfully connected to MySQL database');
        connection.release();
    })
    .catch((err) => {
        console.error('Error connecting to MySQL database:', err.message);
    });

module.exports = promisePool;
