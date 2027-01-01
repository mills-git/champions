import { requireDatabaseOrExit } from "../src/reachable";

/** Stops the run once, with the message alone, instead of failing in every test file. */
export default async function setup() {
  await requireDatabaseOrExit();
}
