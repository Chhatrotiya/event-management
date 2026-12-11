// Test environment defaults; set before any module reads config.
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_ACCESS_EXPIRES_IN = '2h';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
process.env.ADMIN_EMAIL = 'admin@example.com';
process.env.ADMIN_PASSWORD = 'Test-Admin-Pass-1';
process.env.ADMIN_NAME = 'Test Admin';
