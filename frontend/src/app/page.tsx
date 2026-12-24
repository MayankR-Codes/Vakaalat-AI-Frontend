import { Feedback } from "@/components/website-feedback";
import { PublicHeader, Footer, ToolList } from "@/components/navigation";
import { Hero, Demo } from "@/components/landing";
import { Plus } from "lucide-react";
import Link from "next/link";
const questions = [
  [
    "Can Vakalat give me legal advice?",
    "Vakalat provides legal information and study support. AI answers can be incomplete or wrong. For advice about your own circumstances, consult a qualified lawyer.",
  ],
  [
    "Which laws are covered?",
    "Coverage depends on the Acts indexed by the Vakalat API. The mapper covers selected sections. Check for amendments and confirm which law applied on the relevant date.",
  ],
  [
    "How do I look up an old IPC section in the BNS?",
    "Open Law Mapper and search for the IPC section number or a keyword. Compare the suggested BNS provisions and read the text of each section. Some older sections have more than one match.",
  ],
  [
    "How can I practise writing a legal answer?",
    "Use IRAC Coach to organise your answer into Issue, Rule, Application and Conclusion. Submit a draft for feedback, then revise how you apply the rule to the facts.",
  ],
  [
    "Do I need an account?",
    "You can describe an incident or compare sections without signing in. Sign in to see your history. Law Tutor, Quiz Studio and IRAC Coach require an account with active study access. Online checkout is unavailable.",
  ],
];
export default function Home() {
  return (
    <>
      <PublicHeader />
      <main className="wrap" id="main">
        <Hero />
        <section className="section explore" id="tools">
          <div className="section-head">
            <h2>Explore the tools</h2>
            <Link href="/app">
              View workspace <span aria-hidden>↗</span>
            </Link>
          </div>
          <ToolList />
        </section>
        <Demo />
        <section className="section faq" id="faq">
          <h2>Frequently asked questions</h2>
          <div>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <Feedback />
      </main>
      <Footer />
    </>
  );
}
