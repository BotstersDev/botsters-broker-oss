/**
 * Configuration loaded from environment variables
 */

import { generateMasterKey } from './crypto.js';

export type BrokerMode = 'single' | 'multi';

export interface BrokerConfig {
  mode: BrokerMode;
  port: number;
  dbPath: string;
  masterKey: string;
  wsHeartbeatMs: number;
  commandTtlMs: number;
  // Single-tenant mode settings
  adminPassword?: string;
}

export function loadConfig(): BrokerConfig {
  const mode = (process.env.BROKER_MODE || 'single') as BrokerMode;
  
  let masterKey = process.env.MASTER_KEY;
  
  if (mode === 'single') {
    // In single-tenant mode, auto-generate MASTER_KEY if not set
    if (!masterKey) {
      masterKey = generateMasterKey();
      console.log('🔑 Auto-generated MASTER_KEY for single-tenant mode');
      console.log(`   Set MASTER_KEY=${masterKey} to persist this key across restarts`);
    }
  } else {
    // Multi-tenant mode requires explicit MASTER_KEY
    if (!masterKey) {
      console.error('FATAL: MASTER_KEY environment variable is required in multi-tenant mode');
      process.exit(1);
    }
  }

  return {
    mode,
    port: parseInt(process.env.HTTP_PORT || '8787', 10),
    dbPath: process.env.DB_PATH || './data/broker.db',
    masterKey,
    wsHeartbeatMs: parseInt(process.env.WS_HEARTBEAT_MS || '30000', 10),
    commandTtlMs: parseInt(process.env.COMMAND_TTL_MS || '300000', 10),
    adminPassword: process.env.ADMIN_PASSWORD,
  };
}