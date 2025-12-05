const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool({
  connectionString: config.pg.connectionString
});

async function query(text, params) {
  return pool.query(text, params);
}

async function getClient() {
  return pool.connect();
}

module.exports = {
  pool,
  query,
  getClient
};
