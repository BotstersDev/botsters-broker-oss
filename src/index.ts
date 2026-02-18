/**
 * Botsters Broker - Cloud-native secret management for AI agents
 * 
 * Single-tenant and multi-tenant modes supported via BROKER_MODE env var
 * Default: single-tenant mode (no registration, auto-setup)
 *
 * Node.js + Hono + better-sqlite3 + WebSocket
 */

import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

import { apiRoutes } from './api.js';
import { inferenceRoutes } from './inference.js';
import { webRoutes } from './web.js';
import { WsHub } from './ws-hub.js';
import { CommandRouter } from './command-router.js';
import { loadConfig } from './config.js';
import * as db from './db.js';
import type { Env } from './types.js';

// Load config
const config = loadConfig();

console.log(`🚀 Starting Botsters Broker in ${config.mode} mode...`);

// Ensure data directory exists
const dbDir = path.dirname(config.dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Initialize SQLite database
const database = new Database(config.dbPath);
database.pragma('journal_mode = WAL');
database.pragma('foreign_keys = ON');

// Apply schema
const schemaPath = path.join(import.meta.dirname || '.', '..', 'schema.sql');
if (fs.existsSync(schemaPath)) {
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  database.exec(schema);
  console.log('📊 Database schema applied successfully');
} else {
  console.warn('⚠️  Schema file not found at', schemaPath);
}

// Setup single-tenant account if needed
if (config.mode === 'single') {
  const account = db.ensureSingleTenantAccount(database, config.adminPassword);
  console.log(`✅ Single-tenant setup complete (Account ID: ${account.id})`);
}

// Build Hono app with env bindings
const app = new Hono<{ Bindings: Env & { config: typeof config } }>();

// Inject env bindings into every request
app.use('*', async (c, next) => {
  c.env = { 
    db: database, 
    masterKey: config.masterKey,
    config
  };
  await next();
});

// Middleware
app.use('*', logger());
app.use('/v1/*', cors());
app.use('/api/*', cors());

// API routes
app.route('/v1', apiRoutes);
app.route('', apiRoutes);

// Multi-tenant account management API routes (only in multi mode)
if (config.mode === 'multi') {
  // Import and use account routes only in multi-tenant mode
  const { accountRoutes } = await import('./api-accounts.js');
  app.route('/api', accountRoutes);
  app.route('/v1/api', accountRoutes);
}

// Inference proxy routes (the broker's core capability)
app.route('/v1', inferenceRoutes);
app.route('', inferenceRoutes);

// Web UI routes
app.route('/', webRoutes);

// ─── REST command API (for testing / brain HTTP fallback) ──────────────────────

// List connected actuators
app.get('/v1/actuators', async (c) => {
  const conns = hub.getActiveConnections().filter(c => c.role === 'actuator');
  return c.json(conns.map(a => ({
    actuatorId: a.actuatorId,
    agentId: a.agentId,
    capabilities: a.capabilities,
    connId: a.connId,
  })));
});

// Send command to actuator via REST
app.post('/v1/command', async (c) => {
  const authHeader = c.req.header('authorization');
  const xApiKey = c.req.header('x-api-key');
  const token = authHeader?.replace(/^Bearer\s+/i, '') || xApiKey;
  if (!token) return c.json({ error: 'Missing auth token' }, 401);

  // Authenticate agent
  const agent = db.getAgentByToken(database, token);
  if (!agent) return c.json({ error: 'Invalid token' }, 401);

  const body = await c.req.json<{
    capability: string;
    actuator_id?: string;
    payload: unknown;
    ttl_seconds?: number;
  }>();

  if (!body.actuator_id) {
    return c.json({ error: 'actuator_id is required. Query GET /v1/actuators to discover available actuators.' }, 400);
  }
  if (!body.capability || !body.payload) {
    return c.json({ error: 'capability and payload required' }, 400);
  }

  router.handleCommandRequest(agent.id, agent.account_id, {
    type: 'command_request',
    id: `rest_${Date.now()}`,
    capability: body.capability,
    actuator_id: body.actuator_id,
    payload: body.payload,
    ttl_seconds: body.ttl_seconds,
  });

  return c.json({ status: 'sent', message: 'Command routed. Results delivered via WS to brain.' });
});

// Create WebSocket hub
const hub = new WsHub(database, config);
const router = new CommandRouter(database, hub, config.masterKey);
hub.setRouter(router);
hub.start();

// Start HTTP server with WebSocket upgrade handling
const server = serve({
  fetch: app.fetch,
  port: config.port,
}, (info) => {
  console.log(`🌐 Botsters Broker listening on http://localhost:${info.port}`);
  console.log(`📖 Admin UI: http://localhost:${info.port}/dashboard`);
  console.log(`🔑 API Base: http://localhost:${info.port}/v1`);
  
  if (config.mode === 'single') {
    console.log('');
    console.log('📋 Quick Start Guide:');
    console.log('  1. Open the admin UI above');
    console.log('  2. Add your API keys (Anthropic, OpenAI, etc.)');
    console.log('  3. Create agents and register actuators');
    console.log('  4. Use the inference proxy at /v1/inference');
    
    if (!config.adminPassword) {
      console.log('');
      console.log('⚠️  Security Notice: Set ADMIN_PASSWORD env var to secure the admin UI');
    }
  }
});

// Handle WebSocket upgrades
server.on('upgrade', (request, socket, head) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
  if (url.pathname === '/ws') {
    hub.handleUpgrade(request, socket, head);
  } else {
    socket.destroy();
  }
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 Shutting down...');
  hub.stop();
  database.close();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 Shutting down...');
  hub.stop();
  database.close();
  process.exit(0);
});