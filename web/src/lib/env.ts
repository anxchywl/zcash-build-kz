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
  /** Testnet spending wallet in the same zecd, used only by scripts/agent.ts. */
  ZECD_AGENT_WALLET: z.string().regex(/^[A-Za-z0-9_-]+$/).default("agent"),
  /** Operator-only watch wallet (our own viewing key, never published) for audit --decrypt. */
  ZECD_AUDIT_WALLET: z.string().regex(/^[A-Za-z0-9_-]+$/).default("audit"),
  /** Mainnet zecd: the treasury spending wallet (scripts/topup.ts only) and its watch-only twin
   *  that the server reads when ZCASH_NETWORK=main. */
  ZECD_MAIN_RPC_URL: z.url().default("http://127.0.0.1:8232"),
  ZECD_MAIN_HEALTH_URL: z.url().default("http://127.0.0.1:9234"),
  ZECD_MAIN_WALLET: z.string().regex(/^[A-Za-z0-9_-]+$/).default("treasury"),
  ZECD_MAIN_WATCH_WALLET: z.string().regex(/^[A-Za-z0-9_-]+$/).default("treasury_watch"),
  ZECD_MAIN_RPC_USER: z.string().optional(),
  ZECD_MAIN_RPC_PASSWORD: z.string().optional(),
  OVERPAY_SOURCE: z.enum(["fixture", "live"]).default("fixture"),
  OVERPAY_API_URL: z.url().default("https://overpay.com/api/v1"),
  OVERPAY_API_KEY: z.string().optional(),
  OVERPAY_MODEL: z.string().min(1).default("openai/gpt-5-mini"),
  /** Price of one summarize call in zatoshi (0.001 ZEC). The mainnet run sets it high enough to
   *  cover TOPUP_AMOUNT_CENTS plus the fee at the day's rate. */
  PRICE_ZAT: z.coerce.number().int().positive().default(100_000),
  /** Top up Overpay when its balance falls under this many cents. */
  TOPUP_THRESHOLD_CENTS: z.coerce.number().int().positive().default(200),
  TOPUP_AMOUNT_CENTS: z.coerce.number().int().min(100).default(100),
  /** Hours after serving when a call's model output is deleted from the store. */
  PURGE_AFTER_HOURS: z.coerce.number().int().positive().default(24),
  /** Bearer token for the operator view (dashboard, call list, stats). At least 24 chars. */
  OPERATOR_TOKEN: z.string().min(24).optional(),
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

/** The watch-only wallet the server reads: testnet daemon by default, the mainnet daemon's
 *  treasury_watch when ZCASH_NETWORK=main. Throws when credentials are missing. */
export function zecdConfig(): ZecdConfig {
  const e = env();
  if (e.ZCASH_NETWORK === "main") {
    return { ...zecdMainConfig(), healthUrl: e.ZECD_MAIN_HEALTH_URL.replace(/\/$/, ""), wallet: e.ZECD_MAIN_WATCH_WALLET };
  }
  if (!e.ZECD_RPC_USER || !e.ZECD_RPC_PASSWORD) {
    throw new Error("CHAIN_SOURCE=zecd needs ZECD_RPC_USER and ZECD_RPC_PASSWORD in web/.env");
  }
  return {
    rpcUrl: e.ZECD_RPC_URL.replace(/\/$/, ""),
    healthUrl: e.ZECD_HEALTH_URL.replace(/\/$/, ""),
    wallet: e.ZECD_WALLET,
    user: e.ZECD_RPC_USER,
    password: e.ZECD_RPC_PASSWORD,
  };
}

/** The testnet spending wallet for scripts/agent.ts: same daemon and credentials, another wallet. */
export function zecdAgentConfig(): ZecdConfig {
  return { ...zecdConfig(), wallet: env().ZECD_AGENT_WALLET };
}

/** The auditor's watch-only wallet for scripts/audit.ts --decrypt. */
export function zecdAuditConfig(): ZecdConfig {
  return { ...zecdConfig(), wallet: env().ZECD_AUDIT_WALLET };
}

/** The mainnet treasury spending wallet. Throws when credentials are missing; the web server
 *  never spends with it, only scripts/topup.ts does. */
export function zecdMainConfig(): ZecdConfig {
  const e = env();
  if (!e.ZECD_MAIN_RPC_USER || !e.ZECD_MAIN_RPC_PASSWORD) {
    throw new Error("mainnet needs ZECD_MAIN_RPC_USER and ZECD_MAIN_RPC_PASSWORD in web/.env");
  }
  return {
    rpcUrl: e.ZECD_MAIN_RPC_URL.replace(/\/$/, ""),
    healthUrl: "",
    wallet: e.ZECD_MAIN_WALLET,
    user: e.ZECD_MAIN_RPC_USER,
    password: e.ZECD_MAIN_RPC_PASSWORD,
  };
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
