import type { Metadata } from "next";
import Link from "next/link";
import { describeUpdate, getDailyDigest, listFollows, listTrophyUpdates, profilePath } from "@champions/db";
import { SignInButton } from "@/components/SignInButton";
import { SiteHeader } from "@/components/SiteHeader";
import { currentUser, googleConfigured } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { SITE_NAME } from "@/lib/site";
import { DigestToggle, MarkInboxRead, SignOutButton, UnfollowButton } from "./InboxControls";
import styles from "./inbox.module.css";

export const metadata: Metadata = { title: `Inbox | ${SITE_NAME}` };
export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

export default async function InboxPage() {
  const user = await currentUser();
  if (!user) {
    return (
      <>
        <SiteHeader />
        <main className={styles.page}>
          <h1>Inbox</h1>
          <p>Sign in to follow champions and hear about their new trophies.</p>
          <SignInButton googleConfigured={googleConfigured} className={styles.signIn} />
        </main>
      </>
    );
  }

  const db = getDb();
  const [updates, follows, digest] = await Promise.all([
    listTrophyUpdates(db, user.id, { limit: 100 }),
    listFollows(db, user.id),
    getDailyDigest(db, user.id),
  ]);
  const unread = updates.filter((u) => !u.readAt).length;

  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <h1>Inbox</h1>
        <MarkInboxRead unread={unread} />

        <section aria-labelledby="updates-title">
          <h2 id="updates-title">
            Trophy updates{unread > 0 && <span className={styles.newCount}> · {unread} new</span>}
          </h2>
          {updates.length === 0 ? (
            <p className={styles.empty}>
              Nothing yet. Follow champions from their pages, and new trophies they win will appear here.
            </p>
          ) : (
            <ul className={styles.updates}>
              {updates.map((update) => {
                const { who, text } = describeUpdate(update);
                return (
                  <li key={update.id} className={update.readAt ? undefined : styles.unread}>
                    {!update.readAt && <span className={styles.dot} aria-label="New" />}
                    <p>
                      <Link href={profilePath(who)}>{who.displayName}</Link> {text}
                    </p>
                    <time dateTime={update.createdAt.toISOString()}>{dateFormat.format(update.createdAt)}</time>
                  </li>
                );
              })}
            </ul>
          )}
          <p className={styles.note}>Trophies are added by hand once they&apos;re confirmed, so updates can arrive a few days after the event.</p>
        </section>

        <section aria-labelledby="following-title">
          <h2 id="following-title">Following</h2>
          {follows.length === 0 ? (
            <p className={styles.empty}>
              You aren&apos;t following anyone yet. <Link href="/#discover">Find champions to follow</Link>.
            </p>
          ) : (
            <ul className={styles.follows}>
              {follows.map((f) => (
                <li key={f.entityId}>
                  <Link href={profilePath({ id: f.entityId, kind: f.kind })}>{f.displayName}</Link>
                  <UnfollowButton entityId={f.entityId} name={f.displayName} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="settings-title">
          <h2 id="settings-title">Settings</h2>
          <DigestToggle initial={digest} />
          <p className={styles.account}>
            Signed in as {user.email}. <SignOutButton />
          </p>
        </section>
      </main>
    </>
  );
}
