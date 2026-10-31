import Link from "next/link";
import { SITE_NAME } from "@/lib/site";

export default function HomePage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>{SITE_NAME}</h1>
      <p>
        <Link href="/spike">Enter the cabinet spike</Link>
      </p>
    </main>
  );
}
