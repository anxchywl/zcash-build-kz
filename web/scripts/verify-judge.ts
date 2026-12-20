import { judgeCli } from "@/features/audit";

judgeCli(process.argv.slice(2), { out: console.log, fetch }).then(
  (code) => {
    process.exitCode = code;
  },
  (err: unknown) => {
    console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  },
);
