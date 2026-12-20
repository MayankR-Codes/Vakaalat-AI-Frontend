import { Footer, PublicHeader } from "@/components/navigation";
import Link from "next/link";
export const metadata = { title: "About Vakalat and its sources" };
export default function About() {
  return (
    <>
      <PublicHeader />
      <main id="main" className="article flow">
        <h1>About Vakalat AI</h1>
        <p>
          Vakalat helps readers understand Indian law and gives students a place
          to practise. Describe a fictionalised incident, compare sections, or
          study an Act with the Law Tutor.
        </p>
        <h2>How sources work</h2>
        <p>
          Source coverage depends on the collection available to the connected
          Vakalat API. Page numbers refer to the PDF edition cited in each
          result.
        </p>
        <p>
          Law Mapper uses a curated list of old and new references. The Tutor
          can use those mappings and search the indexed texts. A citation opens
          a retrieved passage for comparison. It does not establish that every
          claim in an answer is correct.
        </p>
        <h2>For legal information and study</h2>
        <p>
          AI can misread a passage, invent details or miss an exception. Check
          the law in force on the relevant date using{" "}
          <a className="inline-link" href="https://www.indiacode.nic.in/">
            India Code
          </a>
          . Consult a qualified lawyer about your circumstances.
        </p>
        <p>
          Study tools require access. Quiz scores and IRAC comments are practice
          feedback. Vakalat does not award academic credit or provide
          representation.
        </p>
        <Link className="inline-link" href="/privacy">
          Read how data is handled
        </Link>
      </main>
      <Footer />
    </>
  );
}
