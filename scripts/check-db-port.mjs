import { execFileSync } from "node:child_process";

const compose = (...args) => execFileSync("docker", ["compose", ...args], { encoding: "utf8" }).trim();

/** Compose can call a container healthy with no published port, leaving 5433 to someone else's database. */
if (!compose("port", "db", "5432").endsWith(":5433")) {
  compose("stop", "db");
  console.error(
    "\nThe database is not on port 5433, so it has been stopped. Something else is using that port,\n" +
      "and migrate, sync and tests would have written to it. Run `docker ps`, stop whatever holds\n" +
      "5433 with `docker stop <name>`, then run `pnpm db:up` again.",
  );
  process.exit(1);
}
console.log("Database ready on port 5433. Every checkout and worktree of this repository shares it.");
