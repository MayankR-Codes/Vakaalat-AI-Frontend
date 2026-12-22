"use client";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  MessageSquareText,
  Sparkles,
} from "lucide-react";
import { Button } from "./ui/button";
import { sampleQuestions } from "@/lib/sample-questions";
import { useSession } from "./session";

export function Hero() {
  const question = sampleQuestions[0];
  const { prefill } = useSession();
  function carry() {
    prefill("/app/tutor", question);
  }
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>
            Read the law.
            <br />
            <em>See the source.</em>
          </h1>
          <p>
            Understand Indian law in plain language. Explore Acts, compare
            sections, and practise for exams with AI answers grounded in legal
            texts.
          </p>
          <div className="row ctas">
            <Button asChild>
              <Link href="/app/tutor" onClick={carry}>
                Open Law Tutor <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/app/offense">
                <MessageSquareText /> Describe an incident
              </Link>
            </Button>
          </div>
        </div>
        <div className="photobox">
          <Image
            src="/library.webp"
            fill
            priority
            alt="A stack of Indian law books and an open text on a sunlit library desk"
            sizes="(max-width: 860px) 95vw, (max-width: 1440px) 46vw, 604px"
          />
          <div className="sample">
            <span className="sample-label">
              <Sparkles size={18} />
              Law Tutor
            </span>
            <strong>{question}</strong>
            <Link href="/app/tutor" className="try-link" onClick={carry}>
              Try it <ArrowRight />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
export function Demo() {
  return (
    <section className="section how" id="sources">
      <div>
        <h2>Follow an answer to its source.</h2>
        <p>
          When an answer includes a citation, open it to read the passage and
          page number.
        </p>
      </div>
      <div className="demo flow">
        <span className="row">
          <BookOpen /> Example
        </span>
        <h3>What counts as personal data?</h3>
        <p>
          Personal data is information about someone who can be identified from
          it or in connection with it.{" "}
          <a
            className="cite-mark"
            href="#example-source"
            aria-label="Read citation 1"
          >
            1
          </a>
        </p>
        <div id="example-source" tabIndex={-1}>
          <strong>Digital Personal Data Protection Act, 2023</strong>
          <small>Section 2(t) · PDF page 3</small>
          <blockquote>
            “personal data” means any data about an individual who is
            identifiable by or in relation to such data;
          </blockquote>
        </div>
        <Link className="inline-link" href="/app/tutor">
          Open Law Tutor <ArrowUpRight />
        </Link>
      </div>
    </section>
  );
}
