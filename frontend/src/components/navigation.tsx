"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowUpRight,
  BookOpen,
  ClipboardCheck,
  History,
  LayoutGrid,
  Menu,
  MessagesSquare,
  NotebookPen,
  UserRound,
  X,
  ArrowRightLeft,
  ChevronDown,
} from "lucide-react";
import { Button } from "./ui/button";
import { useSession } from "./session";
export const tools = [
  {
    title: "Offense Identifier",
    href: "/app/offense",
    icon: MessagesSquare,
    desc: "Describe an incident and find the laws that may apply.",
  },
  {
    title: "Law Tutor",
    href: "/app/tutor",
    icon: BookOpen,
    desc: "Ask a question and study the supporting Act excerpts.",
  },
  {
    title: "Law Mapper",
    href: "/app/law-map",
    icon: ArrowRightLeft,
    desc: "Compare old and new section numbers side by side.",
  },
  {
    title: "Quiz Studio",
    href: "/app/quiz",
    icon: ClipboardCheck,
    desc: "Test your knowledge with five exam-style questions.",
  },
  {
    title: "IRAC Coach",
    href: "/app/irac",
    icon: NotebookPen,
    desc: "Get feedback on the structure of your legal answers.",
  },
];
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Vakalat AI home">
      <svg
        viewBox="0 0 44 44"
        width="42"
        height="42"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden
      >
        <path d="M22 10v25M16 35h12M11 39h22M4 12c6 1 13-5 18-1 5-4 12 2 18 1M9 13 3 26h12L9 13ZM35 13l-6 13h12l-6-13Z" />
        <path
          fill="currentColor"
          d="M3 26a6.5 6.5 0 0 0 12 0ZM29 26a6.5 6.5 0 0 0 12 0ZM22 2l2.4 3L22 8l-2.4-3Z"
        />
      </svg>
      <span>
        Vakalat <em>AI</em>
      </span>
    </Link>
  );
}
function Drawer({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="mobile-menu"
          aria-label="Open navigation"
        >
          <Menu />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content
          className="drawer"
          aria-describedby={undefined}
          onClick={(e) => {
            if ((e.target as Element).closest("a")) setOpen(false);
          }}
        >
          <Dialog.Title className="sr-only">Navigation</Dialog.Title>
          <Dialog.Close asChild>
            <Button
              variant="ghost"
              size="icon"
              className="close"
              aria-label="Close menu"
            >
              <X />
            </Button>
          </Dialog.Close>
          <Brand />
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function PublicHeader() {
  const path = usePathname();
  const { profile } = useSession();
  const [expanded, setExpanded] = useState(false);
  const nav = (
    <nav className="sitenav" aria-label="Site">
      <div
        className="tools-menu"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setExpanded(false);
            e.currentTarget.querySelector("button")?.focus();
          }
        }}
      >
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          Tools <ChevronDown size={15} />
        </button>
        {expanded && (
          <div className="drop">
            {tools.map(({ title, icon: Icon, href }) => (
              <Link key={href} href={href}>
                <Icon />
                {title}
              </Link>
            ))}
          </div>
        )}
      </div>
      <Link href="/#sources">How it works</Link>
      <Link aria-current={path === "/about" ? "page" : undefined} href="/about">
        About
      </Link>
      <Link href="/#faq">FAQ</Link>
    </nav>
  );
  const account = profile?.user ? (
    <Link href="/app/account">Account</Link>
  ) : (
    <Link aria-current={path === "/login" ? "page" : undefined} href="/login">
      Sign in
    </Link>
  );
  return (
    <header className="site-header">
      <div className="wrap head-row">
        <Brand />
        {nav}
        <div className="head-actions">
          {account}
          <Button asChild>
            <Link href="/app">
              Open workspace <ArrowUpRight />
            </Link>
          </Button>
        </div>
        <Drawer>
          {nav}
          {account}
          <Link href="/app">
            Open workspace <ArrowUpRight />
          </Link>
        </Drawer>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer>
      <div className="wrap row">
        <Brand />
        <span>For legal information and study</span>
        <Link href="/about">About</Link>
        <Link href="/privacy">Privacy</Link>
      </div>
    </footer>
  );
}
export function Workspace({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { profile } = useSession();
  const nav = (
    <nav aria-label="Workspace" className="sidenav">
      {[
        { title: "Workspace", href: "/app", icon: LayoutGrid },
        ...tools,
        { title: "Quiz history", href: "/app/quiz/history", icon: History },
        { title: "Account", href: "/app/account", icon: UserRound },
      ].map(({ title, href, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={href === path ? "page" : undefined}
        >
          <Icon />
          {title}
        </Link>
      ))}
      <div className="side-foot">
        {!profile?.user && (
          <Button asChild>
            <Link href={"/login?next=" + path}>Sign in</Link>
          </Button>
        )}
        <div className="row">
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy</Link>
        </div>
        <small>For legal information and study</small>
      </div>
    </nav>
  );
  return (
    <div className="workspace">
      <aside className="rail">
        <Brand />
        {nav}
      </aside>
      <header className="mobile-bar">
        <Drawer>{nav}</Drawer>
        <Brand />
        <Link href="/app/account" aria-label="Account">
          <UserRound />
        </Link>
      </header>
      <main id="main" className="work-main">
        {children}
      </main>
    </div>
  );
}
export function ToolList() {
  return (
    <div className="tools-list">
      {tools.map(({ title, href, desc, icon: Icon }) => (
        <Link href={href} key={href}>
          <span className="between">
            <Icon className="feature-symbol" />
            <ArrowUpRight className="jump" />
          </span>
          <h3>{title}</h3>
          <p>{desc}</p>
        </Link>
      ))}
    </div>
  );
}
export function PageTitle({
  title,
  desc,
  children,
}: {
  title: string;
  desc: string;
  children?: ReactNode;
}) {
  return (
    <header className="work-heading">
      <div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {children}
    </header>
  );
}
