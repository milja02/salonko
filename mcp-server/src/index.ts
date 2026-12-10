import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { SalonkoApi } from './api';
import { createServer } from './server';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

const email = process.env.SALONKO_EMAIL;
const password = process.env.SALONKO_PASSWORD;
if (!email || !password) {
  console.error('Missing SALONKO_EMAIL or SALONKO_PASSWORD. Copy mcp-server/.env.example to mcp-server/.env.');
  process.exit(1);
}

const api = new SalonkoApi({
  baseUrl: process.env.SALONKO_API_URL ?? 'http://localhost:3000',
  email,
  password,
});

serveStdio(() => createServer(api));
