import { Footer, PublicHeader } from "@/components/navigation";
export const metadata = { title: "Privacy and data handling" };
export default function Privacy() {
  return (
    <>
      <PublicHeader />
      <main className="article flow" id="main">
        <h1>Privacy and your data</h1>
        <p>
          Use fictional names and leave out addresses, contact details and case
          identifiers. This is a study and information service. Do not submit
          confidential documents.
        </p>
        <h2>In your browser</h2>
        <p>
          Vakalat keeps drafts, the current Tutor thread and file previews in
          page memory. It does not save them to browser storage. The website
          uses an encrypted, HttpOnly session cookie to sign you in. Sign out to
          clear your session. Your browser may keep its own form history or
          downloads.
        </p>
        <h2>Signing in with Google</h2>
        <p>
          If you choose Google sign-in, Vakalat uses your Google account ID,
          verified email and name to create or link your account. A temporary
          cookie connects the sign-in request to this browser. You can still use
          email and password if you registered that way.
        </p>
        <h2>When you ask or upload</h2>
        <p>
          The website forwards submitted questions, account details, and uploads
          to the connected Vakalat API. The API operator determines which
          services process those requests and how long the data is kept.
        </p>
        <p>
          Audio is sent when you request transcription, analysis, or grading.
          Review-first transcription lets you edit the returned text before
          submitting it for analysis.
        </p>
        <h2>Website feedback</h2>
        <p>
          When you share feedback, we store your comment, optional star rating,
          submission time and a random reference number in our Neon PostgreSQL
          database. We use this feedback to improve Vakalat. The form does not
          attach your account details. Please leave out personal and confidential
          information.
        </p>
        <h2>What is kept</h2>
        <p>
          Account details and quiz scores are retrieved from the connected
          Vakalat API. When you’re signed in, the API can also save your Offense
          Identifier and Law Tutor searches and answers. You can review these
          records in History. Contact the service operator about retention and
          deletion.
        </p>
        <p>
          Quiz Studio and IRAC Coach save graded questions, answer text, scores
          and feedback in this browser for your account. Uploaded files are
          excluded. These records stay on this device after sign-out. You can
          remove individual IRAC entries in History or clear this site’s data in
          your browser.
        </p>
        <p>
          Law Mapper terms are sent as URL parameters and can appear in
          infrastructure logs. Use section references and general keywords
          there.
        </p>
      </main>
      <Footer />
    </>
  );
}
