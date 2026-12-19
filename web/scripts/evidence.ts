import { evidenceCli } from "@/features/audit";

evidenceCli(process.argv.slice(2), { out: console.log, err: console.error, fetch }).then(
  (code) => {
    process.exitCode = code;
  },
  (err: unknown) => {
    console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  },
);
