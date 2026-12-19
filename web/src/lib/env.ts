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

/** Throws when the zecd credentials are missing; call it only on the zecd code path. */
export function zecdConfig(): ZecdConfig {
  const e = env();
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
