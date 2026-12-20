import { randomBytes } from "node:crypto";
import { z } from "zod";

// The only module that reads process.env. Secrets are checked when used, not at import, so CI
// and the fixture mode build without them.
const EnvSchema = z.object({
  ZCASH_NETWORK: z.enum(["test", "main"]).default("test"),
  CHAIN_SOURCE: z.enum(["fixture", "zecd"]).default("fixture"),
  ZECD_RPC_URL: z.url().default("http://127.0.0.1:18232"),
  ZECD_HEALTH_URL: z.url().default("http://127.0.0.1:9233"),
  /** The watch-only wallet (imported from a UFVK) the server reads. It cannot spend. */
  ZECD_WALLET: z.string().regex(/^[A-Za-z0-9_-]+$/).default("watch"),
  ZECD_RPC_USER: z.string().optional(),
  ZECD_RPC_PASSWORD: z.string().optional(),
  /** Testnet spending wallet for scripts/agent.ts, in its own zecd with its own password, so the
   *  server's credentials can never reach a wallet that spends. */
  ZECD_AGENT_RPC_URL: z.url().default("http://127.0.0.1:18242"),
  ZECD_AGENT_WALLET: z.string().regex(/^[A-Za-z0-9_-]+$/).default("agent"),
  ZECD_AGENT_RPC_USER: z.string().optional(),
  ZECD_AGENT_RPC_PASSWORD: z.string().optional(),
  /** Operator-only watch wallet (our own viewing key, never published) for audit --decrypt. */
  ZECD_AUDIT_WALLET: z.string().regex(/^[A-Za-z0-9_-]+$/).default("audit"),
  /** Mainnet spending zecd with the treasury wallet, used only by scripts/topup.ts. */
  ZECD_MAIN_RPC_URL: z.url().default("http://127.0.0.1:8232"),
  ZECD_MAIN_WALLET: z.string().regex(/^[A-Za-z0-9_-]+$/).default("treasury"),
  ZECD_MAIN_RPC_USER: z.string().optional(),
  ZECD_MAIN_RPC_PASSWORD: z.string().optional(),
  /** Mainnet watch-only zecd the server reads when ZCASH_NETWORK=main: treasury_watch, imported
   *  from the treasury UFVK, in its own daemon with its own password. */
  ZECD_MAIN_WATCH_RPC_URL: z.url().default("http://127.0.0.1:8242"),
  ZECD_MAIN_HEALTH_URL: z.url().default("http://127.0.0.1:9234"),
  ZECD_MAIN_WATCH_WALLET: z.string().regex(/^[A-Za-z0-9_-]+$/).default("treasury_watch"),
  ZECD_MAIN_WATCH_RPC_USER: z.string().optional(),
  ZECD_MAIN_WATCH_RPC_PASSWORD: z.string().optional(),
  OVERPAY_SOURCE: z.enum(["fixture", "live"]).default("fixture"),
  OVERPAY_API_URL: z.url().default("https://overpay.com/api/v1"),
  OVERPAY_API_KEY: z.string().optional(),
  OVERPAY_MODEL: z.string().min(1).default("deepseek/deepseek-chat"),
  /** Price of one summarize call in zatoshi (0.001 ZEC). The mainnet run sets it high enough to
   *  cover TOPUP_AMOUNT_CENTS plus the fee at the day's rate. */
  PRICE_ZAT: z.coerce.number().int().positive().default(100_000),
  /** Top up Overpay when its balance falls under this many cents. */
  TOPUP_THRESHOLD_CENTS: z.coerce.number().int().positive().default(200),
  TOPUP_AMOUNT_CENTS: z.coerce.number().int().min(100).default(100),
  /** Folder of the call store, relative to web/. The e2e suite uses its own, emptied per run. */
  DATA_DIR: z.string().min(1).default(".data"),
  /** Hours after serving when a call's model output is deleted from the store. */
  PURGE_AFTER_HOURS: z.coerce.number().int().positive().default(24),
  /** Bearer token for the operator view (dashboard, call list, stats). At least 24 chars. */
  OPERATOR_TOKEN: z.string().min(24).optional(),
  /** HMAC key for the stored request hash, so a known text cannot be matched to a call. At least
   *  32 chars. Unset, each process makes its own, and a paid retry after a restart answers 409. */
  REQUEST_HASH_KEY: z.string().min(32).optional(),
});

export type Env = z.infer<typeof EnvSchema>;

let cached: Env | undefined;

export function env(): Env {
  cached ??= EnvSchema.parse(
    Object.fromEntries(Object.keys(EnvSchema.shape).map((k) => [k, process.env[k] || undefined])),
  );
  return cached;
}

export type ZecdConfig = { rpcUrl: string; healthUrl: string; wallet: string; user: string; password: string };

const trim = (url: string) => url.replace(/\/$/, "");

function daemon(url: string, health: string, wallet: string, user: string | undefined, password: string | undefined, names: string): ZecdConfig {
  if (!user || !password) throw new Error(`this path needs ${names} in web/.env`);
  return { rpcUrl: trim(url), healthUrl: health ? trim(health) : "", wallet, user, password };
}

/** The watch-only wallet the server reads. Its daemon holds no spending wallet, so these
 *  credentials cannot send: testnet `watch` by default, mainnet `treasury_watch` when
 *  ZCASH_NETWORK=main. */
export function zecdConfig(): ZecdConfig {
  const e = env();
  if (e.ZCASH_NETWORK === "main") {
    return daemon(e.ZECD_MAIN_WATCH_RPC_URL, e.ZECD_MAIN_HEALTH_URL, e.ZECD_MAIN_WATCH_WALLET,
      e.ZECD_MAIN_WATCH_RPC_USER, e.ZECD_MAIN_WATCH_RPC_PASSWORD, "ZECD_MAIN_WATCH_RPC_USER and ZECD_MAIN_WATCH_RPC_PASSWORD");
  }
  return daemon(e.ZECD_RPC_URL, e.ZECD_HEALTH_URL, e.ZECD_WALLET, e.ZECD_RPC_USER, e.ZECD_RPC_PASSWORD,
    "ZECD_RPC_USER and ZECD_RPC_PASSWORD");
}

/** The operator's own watch wallet for scripts/audit.ts --decrypt, in the testnet watch daemon. */
export function zecdAuditConfig(): ZecdConfig {
  const e = env();
  return daemon(e.ZECD_RPC_URL, e.ZECD_HEALTH_URL, e.ZECD_AUDIT_WALLET, e.ZECD_RPC_USER, e.ZECD_RPC_PASSWORD,
    "ZECD_RPC_USER and ZECD_RPC_PASSWORD");
}

/** The testnet spending wallet, only for scripts/agent.ts, in its own daemon. */
export function zecdAgentConfig(): ZecdConfig {
  const e = env();
  return daemon(e.ZECD_AGENT_RPC_URL, "", e.ZECD_AGENT_WALLET, e.ZECD_AGENT_RPC_USER, e.ZECD_AGENT_RPC_PASSWORD,
    "ZECD_AGENT_RPC_USER and ZECD_AGENT_RPC_PASSWORD");
}

/** The mainnet treasury spending wallet, only for scripts/topup.ts; the web server never uses it. */
export function zecdMainConfig(): ZecdConfig {
  const e = env();
  return daemon(e.ZECD_MAIN_RPC_URL, "", e.ZECD_MAIN_WALLET, e.ZECD_MAIN_RPC_USER, e.ZECD_MAIN_RPC_PASSWORD,
    "ZECD_MAIN_RPC_USER and ZECD_MAIN_RPC_PASSWORD");
}

export type OverpayConfig = { apiUrl: string; apiKey: string; model: string };

/** Throws when OVERPAY_SOURCE=live has no key; call it only on the live code path. */
export function overpayConfig(): OverpayConfig {
  const e = env();
  if (!e.OVERPAY_API_KEY) throw new Error("OVERPAY_SOURCE=live needs OVERPAY_API_KEY in web/.env");
  return { apiUrl: e.OVERPAY_API_URL.replace(/\/$/, ""), apiKey: e.OVERPAY_API_KEY, model: e.OVERPAY_MODEL };
}

/** The operator token, or null in fixture mode without one (the dashboard is then open and
 *  labelled fixture). Throws when the chain is live and no token is set. */
export function operatorToken(): string | null {
  const e = env();
  if (e.OPERATOR_TOKEN) return e.OPERATOR_TOKEN;
  if (e.CHAIN_SOURCE === "fixture") return null;
  throw new Error("CHAIN_SOURCE=zecd needs OPERATOR_TOKEN in web/.env to protect the dashboard");
}

let processKey: string | undefined;

/** The key that turns a request body into its stored hash: REQUEST_HASH_KEY, or a random key
 *  made once per process when unset, so fixture mode and CI need none. */
export function requestHashKey(): string {
  return env().REQUEST_HASH_KEY ?? (processKey ??= randomBytes(32).toString("hex"));
}
