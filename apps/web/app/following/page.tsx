import type { Metadata } from "next";
import Link from "next/link";
import { listFollows, profilePath } from "@champions/db";
import { CountryFlag } from "@/components/CountryFlag";
import { AgeNote } from "@/components/AgeNote";
import { SignInButton } from "@/components/SignInButton";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { currentUser, googleConfigured } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { SITE_NAME } from "@/lib/site";
import { FollowChip, FollowGroup } from "./FollowingControls";
import styles from "./following.module.css";

export const metadata: Metadata = { title: `Following | ${SITE_NAME}`, robots: { index: false } };
export const dynamic = "force-dynamic";

/** `filter` is the home page's `?kind=` value, which says "player" where the database says "person". */
const GROUPS = [
  { kind: "person", filter: "player", heading: "Players" },
  { kind: "team", filter: "team", heading: "Teams" },
] as const;

export default async function FollowingPage() {
  const user = await currentUser();
  if (!user) {
    return (
      <>
        <SiteHeader />
        <main className={styles.page}>
          <h1>Following</h1>
          <p>Sign in to follow champions and hear about their new trophies.</p>
          <SignInButton googleConfigured={googleConfigured} className={styles.signIn} />
          <AgeNote />
        </main>
        <SiteFooter />
      </>
    );
  }

  const follows = await listFollows(getDb(), user.id);

  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <h1>Following</h1>
        {follows.length === 0 ? (
          <p className={styles.empty}>
            You aren&apos;t following anyone yet. <Link href="/#discover">Find champions to follow</Link>.
          </p>
        ) : (
          GROUPS.map(({ kind, filter, heading }) => {
            const group = follows.filter((f) => f.kind === kind);
            const headingId = `following-${filter}`;
            return (
              <FollowGroup key={kind} heading={heading} headingId={headingId} total={group.length}>
                {group.length === 0 ? (
                  <p className={styles.empty}>
                    You aren&apos;t following any {heading.toLowerCase()} yet.{" "}
                    <Link href={`/?kind=${filter}#discover`}>Find {heading.toLowerCase()} to follow</Link>.
                  </p>
                ) : (
                  <ul className={styles.follows}>
                    {group.map((f) => (
                      <FollowChip
                        key={f.entityId}
                        entityId={f.entityId}
                        name={f.displayName}
                        href={profilePath({ id: f.entityId, kind: f.kind })}
                        sport={f.sportName}
                      >
                        {f.country && <CountryFlag country={f.country} />}
                      </FollowChip>
                    ))}
                  </ul>
                )}
              </FollowGroup>
            );
          })
        )}
      </main>
      <SiteFooter />
    </>
  );
}
