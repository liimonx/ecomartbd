// Keep the developer's storefront build, environment and running dev server intact.
import { cpSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";

const cwd = mkdtempSync(join(tmpdir(), "admin-shopper-"));
const web = resolve("../store-web");
for (const name of ["src", "package.json", "package-lock.json", "tsconfig.json", "next.config.ts"]) {
  cpSync(join(web,name), join(cwd,name), {recursive:true});
}
for (const name of ["node_modules", "public"]) symlinkSync(join(web,name), join(cwd,name), "dir");
const api = "http://localhost:18003/api";
const server = spawn(join(web, "node_modules/.bin/next"), ["dev","--webpack","-H","localhost","-p","3193"], {
  cwd, stdio:"inherit", env:{...process.env, NEXT_PUBLIC_API_URL:api, STORE_API_URL:api},
});
process.on("SIGTERM", () => server.kill());
server.on("exit", code => {
  rmSync(cwd, {recursive:true, force:true});
  process.exitCode = code ?? 0;
});
