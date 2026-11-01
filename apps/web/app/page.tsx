import Link from "next/link";
import { getFeaturedEntities } from "@champions/db";
import { getDb } from "@/lib/db";
import { SITE_NAME } from "@/lib/site";
import styles from "./home.module.css";

// Reads the database per request, so a build never needs one.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const entities = await getFeaturedEntities(getDb());
  return (
    <main className={styles.page}>
      <h1>{SITE_NAME}</h1>
      <ul className={styles.list}>
        {entities.map((entity) => (
          <li key={entity.id}>
            <Link href={`/${entity.kind === "person" ? "players" : "teams"}/${entity.id}`}>
              <strong>{entity.displayName}</strong>
              <span>{entity.sportName}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p>
        <Link href="/spike">Walk the cabinet prototype</Link>
      </p>
    </main>
  );
}
