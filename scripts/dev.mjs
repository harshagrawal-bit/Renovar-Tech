// `npm run dev`: builds the engine runtimes, keeps them rebuilding on change, and runs `next dev`.
import { spawn } from "node:child_process";

const run = (cmd, args) => spawn(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });

const engine = run(process.execPath, ["scripts/build-engine.mjs", "--watch"]);
const next = run(process.execPath, ["node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)]);

const stop = () => {
  engine.kill();
  next.kill();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
next.on("exit", (code) => {
  engine.kill();
  process.exit(code ?? 0);
});
