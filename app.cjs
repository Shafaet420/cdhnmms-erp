/**
 * cPanel Node.js (Phusion Passenger) Production Startup Entrypoint.
 * Set "Application startup file" in cPanel -> Setup Node.js App to: app.cjs
 */
if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'production';
}
require('./dist/server.cjs');
