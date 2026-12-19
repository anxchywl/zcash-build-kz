import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { CallSchema, TopupSchema } from "./schema";

const StoreSchema = z.object({ calls: z.array(CallSchema), topups: z.array(TopupSchema) });
export type Store = z.infer<typeof StoreSchema>;

export class StoreError extends Error {}

// Next.js can load this module once per route bundle, so the queue lives on globalThis:
// every route in the process must share the same one.
const shared = globalThis as typeof globalThis & { z402StoreQueue?: Promise<unknown> };

function storePath(): string {
  return path.join(process.cwd(), ".data", "z402.json");
}

/** Oldest first. A missing file is an empty store; a damaged one throws and is left as it is. */
export async function readStore(): Promise<Store> {
  const file = storePath();
  let raw: string;
  try {
    raw = await readFile(file, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return { calls: [], topups: [] };
    throw err;
  }
  try {
    return StoreSchema.parse(JSON.parse(raw));
  } catch (err) {
    throw new StoreError(`call store .data/z402.json is damaged; fix or move the file, it was not changed`, { cause: err });
  }
}

async function save(store: Store): Promise<void> {
  const file = storePath();
  const data = JSON.stringify(StoreSchema.parse(store), null, 2);
  const temp = `${file}.${randomUUID()}.tmp`;
  await mkdir(path.dirname(file), { recursive: true });
  try {
    await writeFile(temp, data, { mode: 0o600 });
    await rename(temp, file);
  } catch (err) {
    await rm(temp, { force: true });
    throw err;
  }
}

/**
 * Runs `change` on the current store and saves it. Changes run one at a time, each on the result
 * of the one before. If `change` throws, nothing is saved and the next change still runs.
 */
export function writeStore<T>(change: (store: Store) => T): Promise<T> {
  const run = async () => {
    const store = await readStore();
    const result = change(store);
    await save(store);
    return result;
  };
  const next = (shared.z402StoreQueue ?? Promise.resolve()).then(run);
  shared.z402StoreQueue = next.catch(() => undefined);
  return next;
}
