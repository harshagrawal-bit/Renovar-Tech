// Bundles the engine runtimes into public/engine/. `--watch` rebuilds on change (used by `npm run dev`).
import * as esbuild from "esbuild";

const options = {
  entryPoints: { worker: "src/engine/worker.ts", sandbox: "src/engine/sandbox.ts" },
  outdir: "public/engine",
  bundle: true,
  format: "iife",
  target: "es2020",
  minify: true,
  sourcemap: false,
  logLevel: "info",
};

if (process.argv.includes("--watch")) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
