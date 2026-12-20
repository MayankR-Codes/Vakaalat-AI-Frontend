"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Languages,
  MessageSquareText,
  Sparkles,
} from "lucide-react";
import { Button } from "./ui/button";
import { sampleQuestions } from "@/lib/sample-questions";
import { useSession } from "./session";

export function Hero() {
  const [index, set] = useState(0);
  const question = sampleQuestions[index];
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
          <div className="langs">
            <Languages /> Answers in English, <span lang="hi">हिन्दी</span> and
            Hinglish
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
            <div className="between">
              <span className="sample-label">
                <Sparkles size={18} />
                Law Tutor
              </span>
              <span className="sample-tag">Sample</span>
            </div>
            <label className="question">
              <span>{question}</span>
              <ChevronDown size={18} />
              <select
                aria-label="Select sample question"
                value={index}
                onChange={(e) => set(+e.target.value)}
              >
                {sampleQuestions.map((sample, i) => (
                  <option key={sample} value={i}>
                    {sample}
                  </option>
                ))}
              </select>
            </label>
            <p>Start with a sample question and edit it before sending.</p>
            <div className="between">
              <Link href="/app/tutor" className="try-link" onClick={carry}>
                Try it <ArrowRight />
              </Link>
            </div>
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
          Ask a question, read the explanation, then open a citation. You’ll see
          the Act, PDF page and exact passage from the indexed copy.
        </p>
      </div>
      <div className="demo flow">
        <span className="row">
          <BookOpen /> Source viewer
        </span>
        <h3>Compare the answer with the Act</h3>
        <p>When the API returns sources, open a citation to read its passage and page reference.</p>
        <Link className="inline-link" href="/app/tutor">
          Open Law Tutor <ArrowUpRight />
        </Link>
      </div>
    </section>
  );
}
