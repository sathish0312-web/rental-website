import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { loadEnvFile } from "node:process";

if (existsSync(".env.rentalweb")) {
  loadEnvFile(".env.rentalweb");
}

const [command, ...args] = process.argv.slice(2);
if (!["dev", "build", "start"].includes(command)) {
  throw new Error(`Unsupported Next.js command: ${command ?? "(missing)"}`);
}

const nextCli = path.resolve("node_modules/next/dist/bin/next");
const child = spawn(process.execPath, [nextCli, command, ...args], {
  env: process.env,
  stdio: "inherit",
});

child.on("error", (error) => {
  console.error("Could not start the Next.js process.", error);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
