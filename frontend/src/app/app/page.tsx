"use client";
import { PageTitle, tools } from "@/components/navigation";
import { useSession } from "@/components/session";
import { History } from "@/components/history";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
export default function Home() {
  const { profile } = useSession();
  return (
    <>
      <PageTitle
        title={
          profile?.user
            ? "Welcome, " + profile.user.full_name.split(" ")[0]
            : "Your workspace"
        }
        desc="Start with an incident, look up a section or practise an exam answer."
      />
      <div className="home-list">
        {tools.map(({ title, href, desc, icon: Icon }) => (
          <Link key={href} href={href}>
            <Icon />
            <div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
            <ArrowUpRight />
          </Link>
        ))}
      </div>
      <section className="recent flow">
        <div className="between">
          <h2>Recent activity</h2>
          {profile?.user && (
            <Link className="inline-link" href="/app/history">
              View all
            </Link>
          )}
        </div>
        {profile?.user ? (
          <History view="recent" />
        ) : (
          <p>
            <Link href="/login?next=/app/history" className="inline-link">
              Sign in
            </Link>{" "}
            to see your history.
          </p>
        )}
      </section>
    </>
  );
}
