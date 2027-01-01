/**
 * How many people with accounts use the site. Prints totals only, with no names or IDs.
 *
 *   pnpm usage:report
 *
 * It reads the database in DATABASE_URL, or the local one. Visits without an account are in Vercel Web Analytics.
 */
import { getActiveUsers } from "./activity";
import { createDb } from "./client";
import { requireDatabaseOrExit } from "./reachable";

// The site records each visit under the UK date.
const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" })
  .format(new Date())
  .split("-")
  .map(Number);

await requireDatabaseOrExit();
const { db, sql } = createDb();
try {
  const users = await getActiveUsers(db, { year: year!, month: month!, day: day! });
  console.log(`Signed-in users active today:        ${users.daily}`);
  console.log(`Signed-in users active in 7 days:    ${users.weekly}`);
  console.log(`Signed-in users active in 30 days:   ${users.monthly}`);
  console.log(`Accounts:                            ${users.accounts}`);
  console.log(`Accounts created in 30 days:         ${users.newAccounts}`);
} finally {
  await sql.end();
}
