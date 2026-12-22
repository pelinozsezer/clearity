// Moves the web app deployment to a new version. The deployment id stays out of git:
// it is read from DEPLOYMENT_ID or from the git-ignored file .deployment-id.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const file = new URL("../.deployment-id", import.meta.url);
const id = process.env.DEPLOYMENT_ID || (existsSync(file) ? readFileSync(file, "utf8").trim() : "");
if (!id) {
  console.error("Missing deployment id. Run `bunx clasp deployments`, then save the id in .deployment-id.");
  process.exit(1);
}
execFileSync("clasp", ["deploy", "--deploymentId", id], { stdio: "inherit" });
