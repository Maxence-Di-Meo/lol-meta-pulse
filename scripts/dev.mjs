import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const viteBin = join(projectRoot, "node_modules", "vite", "bin", "vite.js");
const tscBin = join(projectRoot, "node_modules", "typescript", "bin", "tsc");
const extraArgs = process.argv.slice(2);

function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: projectRoot,
      stdio: "inherit",
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`Command failed with exit code ${code}`));
    });
  });
}

if (projectRoot.includes(":")) {
  console.warn("Path contains ':', so Vite dev file serving is not reliable here. Building and starting preview instead.");
  await run([tscBin, "--noEmit", "-p", "tsconfig.json"]);
  await run([tscBin, "--noEmit", "-p", "tsconfig.node.json"]);
  await run([viteBin, "build"]);
  await run([viteBin, "preview", "--host", "0.0.0.0", ...extraArgs]);
} else {
  await run([viteBin, "--host", "0.0.0.0", ...extraArgs]);
}
