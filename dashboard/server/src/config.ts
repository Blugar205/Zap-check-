import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

import type { Business, BusinessId } from './types.js';

const here = dirname(fileURLToPath(import.meta.url));
/** dashboard/ — the config + .env live next to each other at the app root. */
export const APP_ROOT = resolve(here, '..', '..');

dotenv.config({ path: join(APP_ROOT, '.env') });

export type AuthType = 'bearer' | 'basic' | 'header' | 'query' | 'none';

export interface AuthConfig {
  type: AuthType;
  token?: string;
  username?: string;
  password?: string;
  apiKey?: string;
  headerName?: string;
  queryParam?: string;
}

export interface ResourceConfig {
  path: string;
  query?: Record<string, string>;
  /** Candidate keys holding the array in the response envelope. */
  listPath?: string[];
  map: Record<string, string | string[]>;
}

export interface ErpSystemConfig {
  id: string;
  label: string;
  kind: 'erp-rest';
  description: string;
  baseUrl: string;
  auth: AuthConfig;
  timeoutMs?: number;
  cacheTtlSeconds?: number;
  businessField?: string | string[];
  businessMap?: Record<string, BusinessId>;
  resources: Record<string, ResourceConfig>;
}

export interface McpSystemConfig {
  id: string;
  label: string;
  kind: 'mcp';
  description: string;
  url: string;
  authorizationToken?: string;
  businesses?: BusinessId[];
  goodFor?: string;
}

export type SystemConfig = ErpSystemConfig | McpSystemConfig;

export interface AppConfig {
  businesses: Business[];
  systems: SystemConfig[];
  erp: ErpSystemConfig | null;
  mcpServers: McpSystemConfig[];
  anthropic: {
    apiKey: string;
    model: string;
    effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  };
  port: number;
}

/** `${FOO}` -> process.env.FOO, recursively, leaving unset vars as ''. */
function resolveEnv<T>(value: T): T {
  if (typeof value === 'string') {
    return value.replace(/\$\{([A-Z0-9_]+)\}/g, (_m, name: string) => process.env[name] ?? '') as unknown as T;
  }
  if (Array.isArray(value)) return value.map(resolveEnv) as unknown as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.startsWith('$')) continue; // drop $comment blocks
      out[k] = resolveEnv(v);
    }
    return out as unknown as T;
  }
  return value;
}

function isErp(s: SystemConfig): s is ErpSystemConfig {
  return s.kind === 'erp-rest';
}

function isMcp(s: SystemConfig): s is McpSystemConfig {
  return s.kind === 'mcp';
}

/** An ERP with no base URL is not "broken" — it just runs on demo data. */
export function erpIsLive(erp: ErpSystemConfig | null): erp is ErpSystemConfig {
  return Boolean(erp && erp.baseUrl);
}

export function mcpIsLive(server: McpSystemConfig): boolean {
  return Boolean(server.url);
}

function parseEffort(raw: string | undefined): AppConfig['anthropic']['effort'] {
  const allowed = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
  const found = allowed.find((e) => e === raw);
  return found ?? 'high';
}

function load(): AppConfig {
  const raw = JSON.parse(readFileSync(join(APP_ROOT, 'systems.config.json'), 'utf8')) as {
    businesses: Business[];
    systems: SystemConfig[];
  };
  const resolved = resolveEnv(raw);
  const systems = resolved.systems ?? [];

  return {
    businesses: resolved.businesses ?? [],
    systems,
    erp: systems.find(isErp) ?? null,
    mcpServers: systems.filter(isMcp),
    anthropic: {
      apiKey: process.env.ANTHROPIC_API_KEY ?? '',
      model: process.env.ANTHROPIC_MODEL || 'claude-opus-5',
      effort: parseEffort(process.env.ANTHROPIC_EFFORT),
    },
    port: Number(process.env.PORT ?? 8787),
  };
}

export const config: AppConfig = load();

export function businessIds(): BusinessId[] {
  return config.businesses.map((b) => b.id);
}

export function isKnownBusiness(id: string): boolean {
  return businessIds().includes(id);
}
