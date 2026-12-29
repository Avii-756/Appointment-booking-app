process.env.EMAIL_USER = '';
process.env.EMAIL_PASS = '';
process.env.BUSINESS_TZ = 'Asia/Kolkata';

await import('dotenv/config');

process.env.JWT_SECRET ||= 'test-secret';

const { TEST_DATABASE_URL, DATABASE_URL } = process.env;
if (!TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL is missing in .env');
}
if (TEST_DATABASE_URL === DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL must differ from DATABASE_URL, because tests delete data');
}
process.env.DATABASE_URL = TEST_DATABASE_URL;