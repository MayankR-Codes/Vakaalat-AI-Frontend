"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Github,
  Instagram,
  Linkedin,
  ArrowUpRight,
  BookOpen,
  ClipboardCheck,
  History,
  LayoutGrid,
  Info,
  CircleUserRound,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  MessagesSquare,
  NotebookPen,
  UserRound,
  X,
  ArrowRightLeft,
  Mail,
} from "lucide-react";
import { Button } from "./ui/button";
import { useSession } from "./session";
export const tools = [
  {
    title: "Offense Identifier",
    summary: "Find relevant laws",
    href: "/app/offense",
    icon: MessagesSquare,
    desc: "Describe an incident and find the laws that may apply.",
  },
  {
    title: "Law Tutor",
    summary: "Ask about an Act",
    href: "/app/tutor",
    icon: BookOpen,
    desc: "Ask a question and study the supporting Act excerpts.",
  },
  {
    title: "Law Mapper",
    summary: "Compare sections",
    href: "/app/law-map",
    icon: ArrowRightLeft,
    desc: "Compare old and new section numbers side by side.",
  },
  {
    title: "Quiz Studio",
    summary: "Practise for exams",
    href: "/app/quiz",
    icon: ClipboardCheck,
    desc: "Test your knowledge with five exam-style questions.",
  },
  {
    title: "IRAC Coach",
    summary: "Get answer feedback",
    href: "/app/irac",
    icon: NotebookPen,
    desc: "Get feedback on the structure of your legal answers.",
  },
];
export function Brand({ label = "Vakalat AI home" }: { label?: string }) {
  return (
    <Link className="brand" href="/" aria-label={label}>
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
function MobileHeaderMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 961px)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);
  return (
    <div className="mobile-header-menu">
      <Dialog.Root modal={false} open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="mobile-menu"
            aria-label={open ? "Close menu" : "Open navigation"}
          >
            <span aria-hidden="true" className="menu-lines">
              <span />
            </span>
          </Button>
        </Dialog.Trigger>
        <Dialog.Content
          className="mobile-links"
          aria-describedby={undefined}
          onClick={(event) => {
            if ((event.target as Element).closest("a")) setOpen(false);
          }}
        >
          <Dialog.Title className="sr-only">Navigation</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Root>
    </div>
  );
}
function HeaderMenu({ children }: { children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!expanded) return;
    function dismiss(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setExpanded(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [expanded]);

  const trigger = {
    "aria-expanded": expanded,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      // Keep Escape and Tab working in browsers that don't focus clicked buttons.
      event.currentTarget.focus({ preventScroll: true });
      setExpanded(!expanded);
    },
  };
  return (
    <div
      ref={root}
      className="account-menu"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false);
      }}
      onKeyDown={(e) => {
        if (expanded && e.key === "Escape") {
          e.stopPropagation();
          setExpanded(false);
          e.currentTarget.querySelector("button")?.focus();
        }
      }}
    >
      <Button size="icon" aria-label="Account menu" {...trigger}>
        <UserRound />
      </Button>
      {expanded && <div className="drop">{children}</div>}
    </div>
  );
}

export function PublicHeader() {
  const path = usePathname();
  const landing = path === "/";
  const { profile } = useSession();
  const [floating, setFloating] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const transferFocus = useRef(false);
  useEffect(() => {
    if (!landing) return;
    let compact = false;
    function onScroll() {
      const next = window.scrollY >= 40;
      if (next === compact) return;
      compact = next;
      transferFocus.current = !!document.activeElement?.closest(
        next ? ".head-actions" : ".account-slot",
      );
      setFloating(next);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [landing]);

  // Wait for React to enable the replacement controls before moving focus.
  useEffect(() => {
    if (!transferFocus.current || !row.current) return;
    transferFocus.current = false;
    const candidates = row.current.querySelectorAll<HTMLElement>(
      floating ? ".account-menu button" : ".head-actions a, .mobile-menu",
    );
    Array.from(candidates)
      .find((el) => el.offsetWidth)
      ?.focus({ preventScroll: true });
  }, [floating]);

  const nav = (
    <nav className="sitenav" aria-label="Site">
      <Link href="/#tools">Tools</Link>
      <Link href="/app">Workspace</Link>
      <Link href="/#sources">How it works</Link>
      <Link aria-current={path === "/about" ? "page" : undefined} href="/about">
        About
      </Link>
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
    <header
      className={landing ? "site-header landing-header" : "site-header"}
      data-floating={landing && floating}
    >
      <div className="wrap head-row" ref={row}>
        <Brand label={landing ? "Vakalat AI" : undefined} />
        {nav}
        <div className="head-actions" inert={floating}>
          <Link
            className="header-account-button"
            href={profile?.user ? "/app/account" : "/login"}
            aria-current={path === (profile?.user ? "/app/account" : "/login") ? "page" : undefined}
          >
            <span>{profile?.user ? "Account" : "Sign in"}</span>
            <span className="header-account-icon"><UserRound size={18} aria-hidden /></span>
          </Link>
        </div>
        <MobileHeaderMenu>
          {nav}
          {account}
        </MobileHeaderMenu>
        {landing && (
          <div className="account-slot" inert={!floating}>
            <HeaderMenu key={String(floating)}>{account}</HeaderMenu>
          </div>
        )}
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-columns">
          <div className="footer-description">
            <Brand />
            <p>
              Explore Indian law in plain language. Find relevant sections, read
              the original Acts and practise writing legal answers.
            </p>
          </div>
          <nav aria-label="Vakalat resources">
            <h3>Explore</h3>
            <Link href="/#tools">Tools</Link>
            <Link href="/#faq">FAQs</Link>
            <Link href="/#feedback">Share feedback</Link>
          </nav>
          <nav aria-label="About Vakalat">
            <h3>Information</h3>
            <Link href="/about">About us</Link>
            <Link href="/privacy">Privacy policy</Link>
          </nav>
          <nav aria-label="Mayank Rana on social media">
            <h3>Connect with Mayank</h3>
            <a
              href="https://www.linkedin.com/in/mayank-rana-mr/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Linkedin />
              LinkedIn
            </a>
            <a
              href="https://github.com/MayankR-Codes"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Github />
              GitHub
            </a>
            <a
              href="https://www.instagram.com/sleepy._.mayank/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Instagram />
              Instagram
            </a>
            <a
              className="footer-email"
              href="mailto:mayank.rana.mr12@gmail.com"
            >
              <Mail />
              Gmail
            </a>
          </nav>
        </div>
        <div className="footer-credit">
          <p>
            Made by <strong>Mayank Rana</strong> for law students and anyone
            learning about their rights in India.
          </p>
          <p>&copy; {new Date().getFullYear()} Vakalat AI</p>
        </div>
      </div>
    </footer>
  );
}
function SidebarInfo() {
  const [open, setOpen] = useState(false);
  const info = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!info.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      ref={info}
      className="rail-info"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          info.current?.querySelector("button")?.focus();
        }
      }}
    >
      <Button
        size="icon"
        variant="ghost"
        aria-label="About and privacy"
        aria-expanded={open}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          setOpen(!open);
        }}
      >
        <Info />
      </Button>
      {open && (
        <div className="drop">
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy</Link>
        </div>
      )}
    </div>
  );
}

export function Workspace({
  children,
  initialCollapsed,
}: {
  children: ReactNode;
  initialCollapsed: boolean;
}) {
  const path = usePathname();
  const { profile } = useSession();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [tip, setTip] = useState<{ label: string; top: number }>();
  const panel = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    panel.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [path]);
  function showTip(target: EventTarget) {
    const item = (target as Element).closest("a, button");
    const label = item?.getAttribute("aria-label");
    if (
      !item ||
      !label ||
      (!collapsed && !item.matches(".rail-toggle")) ||
      item.matches('.rail-info [aria-expanded="true"]')
    ) {
      setTip(undefined);
      return;
    }
    const { top, height } = item.getBoundingClientRect();
    setTip({
      label,
      top: Math.max(20, Math.min(window.innerHeight - 20, top + height / 2)),
    });
  }
  function toggleSidebar() {
    setTip(undefined);
    document.cookie =
      "vakalat-sidebar=" +
      (collapsed ? "expanded" : "collapsed") +
      "; Path=/app; Max-Age=31536000; SameSite=Lax";
    setCollapsed(!collapsed);
  }
  const nav = (
    <nav aria-label="Workspace" className="sidenav">
      {[
        { title: "Workspace", href: "/app", icon: LayoutGrid },
        ...tools,
        { title: "History", href: "/app/history", icon: History },
        ...(profile?.user
          ? [{ title: "Account", href: "/app/account", icon: UserRound }]
          : []),
      ].map(({ title, href, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={href === "/app/account" ? "side-account" : undefined}
          aria-label={title}
          aria-current={href === path ? "page" : undefined}
        >
          <Icon />
          <span>{title}</span>
        </Link>
      ))}
      <div className="side-foot">
        {profile && !profile.user && (
          <Button asChild>
            <Link href={"/login?next=" + path} aria-label="Sign in">
              <CircleUserRound className="rail-login-icon" />
              <span>Sign in</span>
            </Link>
          </Button>
        )}
        <div className="row">
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy</Link>
        </div>
        <small>For legal information and study</small>
        {collapsed && <SidebarInfo />}
      </div>
    </nav>
  );
  return (
    <div className="workspace" data-collapsed={collapsed}>
      <aside
        className="rail"
        onMouseOver={(e) => showTip(e.target)}
        onMouseLeave={() => setTip(undefined)}
        onFocus={(e) => showTip(e.target)}
        onBlur={() => setTip(undefined)}
        onClick={() => setTip(undefined)}
        onScroll={() => setTip(undefined)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setTip(undefined);
        }}
      >
        <div className="rail-head">
          <Brand />
          <Button
            className="rail-toggle"
            size="icon"
            variant="ghost"
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggleSidebar}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        </div>
        {nav}
        {tip && (
          <span className="rail-tip" role="tooltip" style={{ top: tip.top }}>
            {tip.label}
          </span>
        )}
      </aside>
      <header className="mobile-bar">
        <Drawer>{nav}</Drawer>
        <Brand />
        {profile ? (
          <Link
            href={profile.user ? "/app/account" : "/login?next=" + path}
            className={profile.user ? "side-account" : undefined}
            aria-label={profile.user ? "Account" : "Sign in"}
          >
            {profile.user ? <UserRound /> : <CircleUserRound />}
          </Link>
        ) : (
          <span aria-hidden style={{ width: 24 }} />
        )}
      </header>
      <main ref={panel} id="main" className="work-panel" tabIndex={0}>
        <div className="work-main">{children}</div>
      </main>
    </div>
  );
}
export function ToolList() {
  return (
    <div className="tools-list">
      {tools.map(({ title, href, icon: Icon, summary }) => (
        <Link href={href} key={href}>
          <span className="between">
            <Icon className="feature-symbol" />
            <ArrowUpRight className="jump" />
          </span>
          <h3>{title}</h3>
          <p>{summary}</p>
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
