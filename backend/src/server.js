const app = require('./app');
const db = require('./db');

const PORT = process.env.PORT || 8000;

app.listen(PORT, async () => {
  console.log(`API server listening on port ${PORT}`);

  try {
    await db.query('SELECT 1');
    console.log('Database connected');
  } catch (err) {
    console.error('Database connection error', err);
  }
});
