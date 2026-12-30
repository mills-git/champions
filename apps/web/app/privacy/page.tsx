import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { CONTACT_EMAIL, REPO_URL, SITE_NAME } from "@/lib/site";
import styles from "../prose.module.css";

export const metadata: Metadata = {
  title: `Privacy notice | ${SITE_NAME}`,
  description: `What ${SITE_NAME} stores about you, why, for how long, and how to download or delete it.`,
};

/** Change this, and the text, whenever what the site stores or sends changes. */
const LAST_UPDATED = "30 December 2026";

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader account={false} />
      <main className={styles.page}>
        <h1>Privacy notice</h1>
        <p>Last updated {LAST_UPDATED}.</p>
        <p>
          The {SITE_NAME} maintainers run this site and decide how your information is used. For anything about your
          information, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>

        <h2>Browsing without an account</h2>
        <p>
          There are no adverts, and nothing follows you to other sites. The fonts, flags and pictures you see don&apos;t
          come from other companies&apos; sites. The company that hosts the site necessarily receives your IP address
          and browser details to send you each page.
        </p>
        <p>
          We count visits so we can tell whether the site is used and what to improve. Our hosting company&apos;s
          analytics records the page, the site you came from, your rough location (country, region and city), and your
          device and browser. It uses no cookies, doesn&apos;t tie this to your account, and can&apos;t recognise you
          from one day to the next.
        </p>

        <h2>If you sign in</h2>
        <p>You sign in with Google. We store:</p>
        <ul>
          <li>
            <strong>Your name, email address, whether Google has verified it, your Google account ID</strong> and what
            you let us see, with the dates. Used to sign you in. Kept until you delete your account.
          </li>
          <li>
            <strong>A sign-in session.</strong> Keeps you signed in. It ends when you sign out, or 7 days after it was
            last renewed. It is renewed as you use the site, and expired ones are cleared daily.
          </li>
          <li>
            <strong>The champions you follow.</strong> Used to tell you about their trophies. Kept until you unfollow
            them or delete your account.
          </li>
          <li>
            <strong>Your Sporting Idol, and each time you change it.</strong> Used for the rankings, which show only
            totals, and to limit how often it can be changed. Kept until you delete your account.
          </li>
          <li>
            <strong>Your inbox:</strong> the updates for you, and when they were read and emailed. Kept until you delete
            your account.
          </li>
          <li>
            <strong>The days you used the site.</strong> Only the date, used to count how many people are active. Kept
            for 13 months, or until you delete your account.
          </li>
          <li>
            <strong>Your daily email setting</strong>, and when we last emailed you. Kept until you delete your account.
          </li>
        </ul>
        <p>
          We don&apos;t keep your Google profile picture, the keys Google gives us, your date of birth, or the IP
          address and browser you signed in from with your account.
        </p>
        <p>You must be 13 or over to sign in.</p>

        <h2>Stopping abuse</h2>
        <p>
          To limit repeated requests, we count attempts such as signing in against a scrambled form of your IP address
          or account ID. Each count lasts no more than 10 minutes and is cleared by a daily job. Each sign-in attempt
          also leaves a temporary record that expires after 10 minutes and is cleared at a later sign-in. Error logs can
          include your account ID.
        </p>

        <h2>Cookies</h2>
        <p>The site only sets cookies it needs to work, so there is no cookie banner.</p>
        <ul>
          <li>One keeps you signed in, for up to 7 days at a time.</li>
          <li>One protects the Google sign-in, for 5 minutes.</li>
          <li>While the site is private, one remembers that you entered its password, for 30 days.</li>
        </ul>

        <h2>Who else handles your information</h2>
        <p>We don&apos;t sell it. These companies handle some of it for us, or when you choose to use them:</p>
        <ul>
          <li>
            <a href="https://vercel.com/legal/privacy-notice">Vercel</a> hosts the site and keeps its error and request
            logs for about an hour. It also provides the visit counts described above.
          </li>
          <li>
            <a href="https://neon.com/privacy-policy">Neon</a> holds the database. Deleted information can be restored
            from its history for up to 6 hours.
          </li>
          <li>
            <a href="https://policies.google.com/privacy">Google</a> handles sign-in, if you choose to sign in.
          </li>
          <li>
            <a href="https://resend.com/legal/privacy-policy">Resend</a> sends the daily email, if you turn it on. It
            receives your email address and the email, and keeps them for 30 days.
          </li>
          <li>
            If you email us, <a href="https://www.namecheap.com/legal/general/privacy-policy/">Namecheap</a> forwards
            the message to a maintainer&apos;s mailbox. We keep it only as long as we need to deal with it.
          </li>
          <li>
            <a href="https://policies.google.com/privacy">YouTube</a> is contacted only if you press play on a video or
            follow a link to watch it there.
          </li>
          <li>
            <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement">GitHub</a>,
            only if you follow a link to report something or help. What you post there is public.
          </li>
        </ul>
        <p>
          Some of these companies handle information outside the UK, including in the United States. Their privacy
          notices say how they protect it.
        </p>

        <h2>Why we&apos;re allowed to use it</h2>
        <ul>
          <li>To provide the account and features you ask for.</li>
          <li>With your consent, for the daily email. You can withdraw it at any time.</li>
          <li>
            Because we have a legitimate interest in keeping the site secure and working, keeping rankings fair, seeing
            how much the site is used and answering messages.
          </li>
        </ul>

        <h2>Your choices and rights</h2>
        <ul>
          <li>
            <Link href="/account">Download your data or delete your account</Link>. Deleting can&apos;t reach emails
            already sent, or the short-lived copies in the logs and database history described above.
          </li>
          <li>
            Turn the daily email off in your <Link href="/inbox">inbox</Link>, or with the unsubscribe link in any
            email.
          </li>
          <li>
            Ask us to show you, correct or erase your information, or to limit or stop how we use it. We&apos;ll reply
            within a month.
          </li>
          <li>
            If you&apos;re unhappy with our answer, you can{" "}
            <a href="https://ico.org.uk/make-a-complaint/">complain to the Information Commissioner&apos;s Office</a>.
          </li>
        </ul>

        <h2>Information about champions</h2>
        <p>
          The site also holds facts about professional players, such as names, dates of birth, nationality, honours and
          some portraits, taken from the published sources it lists. We have a legitimate interest in recording sporting
          history. If something about you is wrong or you object to it, email us.
        </p>

        <h2>Changes</h2>
        <p>
          We update the date above when this notice changes. Earlier versions are in the site&apos;s{" "}
          <a href={REPO_URL}>public code</a>.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
