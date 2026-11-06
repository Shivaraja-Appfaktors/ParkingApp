import { Given, When, Then, setDefaultTimeout } from "@cucumber/cucumber";
import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";
import * as assert from "assert";

setDefaultTimeout(120 * 1000);

const LOCK_FILE = path.resolve(__dirname, "../../../../pnpm-lock.yaml");
const BACKEND_DIR = path.resolve(__dirname, "../../../..");

let lockFileContent: string = "";
let buildExitCode: number = 0;
let buildOutput: string = "";

Given("the TSK02IDA pnpm-lock.yaml is loaded", function () {
  assert.ok(fs.existsSync(LOCK_FILE), `pnpm-lock.yaml not found at ${LOCK_FILE}`);
  lockFileContent = fs.readFileSync(LOCK_FILE, "utf-8");
});

When("I scan the lock file for vulnerable glob versions", function () {
  // lockFileContent loaded in Given
});

Then("glob 10.5.0 should not appear in the lock file", function () {
  const hasVulnerable =
    /glob@10\.5\.0/.test(lockFileContent) || /glob:\s*10\.5\.0/.test(lockFileContent);
  assert.strictEqual(hasVulnerable, false, "Found vulnerable glob@10.5.0 in pnpm-lock.yaml");
});

When("I check the lock file overrides section for glob", function () {
  // lockFileContent loaded in Given
});

Then("glob should be overridden to version 14 or higher", function () {
  const overrideMatch = lockFileContent.match(/overrides:[\s\S]*?\n  glob:\s*(\d+)\./m);
  assert.ok(
    overrideMatch,
    "No glob entry found in the overrides section of pnpm-lock.yaml"
  );
  const majorVersion = parseInt(overrideMatch[1], 10);
  assert.ok(
    majorVersion >= 14,
    `glob override major version ${majorVersion} is less than 14`
  );
});

Given("the TSK02IDA backend dependencies are installed", function () {
  execSync("pnpm install --frozen-lockfile", {
    cwd: BACKEND_DIR,
    stdio: "pipe",
  });
});

When("I compile the TSK02IDA backend TypeScript sources", function () {
  try {
    buildOutput = execSync("pnpm run build", {
      cwd: BACKEND_DIR,
      stdio: "pipe",
    }).toString();
    buildExitCode = 0;
  } catch (err: any) {
    buildOutput = (err.stdout?.toString() ?? "") + (err.stderr?.toString() ?? err.message);
    buildExitCode = err.status ?? 1;
  }
});

Then("the TypeScript compilation completes without errors", function () {
  assert.strictEqual(
    buildExitCode,
    0,
    `TypeScript build failed with exit code ${buildExitCode}:\n${buildOutput}`
  );
});
