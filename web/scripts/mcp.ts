import { mcpCli } from "@/features/agent";

// a client that stops the server or goes away ends the input, and then no new payment starts
const stop = () => void process.stdin.destroy();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.stdout.on("error", stop);
process.stderr.on("error", () => undefined);

mcpCli(process.argv.slice(2), {
  input: process.stdin,
  write: (line) => void process.stdout.write(`${line}\n`),
  log: (line) => void process.stderr.write(`${line}\n`),
}).then((code) => process.exit(code));
