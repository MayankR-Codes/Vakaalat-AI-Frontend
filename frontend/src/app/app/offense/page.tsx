"use client";
import { useState } from "react";
import { BookOpen } from "lucide-react";
import { api } from "@/lib/api";
import type { Incident } from "@/lib/types";
import { PageTitle } from "@/components/navigation";
import { useComposer, QuestionForm } from "@/components/questions/composer";
import { Results, type Turn } from "@/components/questions/results";
import { Picker } from "@/components/questions/picker";
import { Analysis } from "./results";
const examples = {
  "Bag theft":
    "Someone grabbed my handbag while I was waiting at a bus stop and ran away.",
  "Online purchase":
    "A seller used a fake profile to collect an advance for a laptop and then blocked me.",
  Threats: "My neighbour threatened to damage my car unless I paid him money.",
};
// The API filters by indexed filename, independently of the display name.
const acts = {
  "": "All Acts",
  BNS: "BNS",
  BNSS: "BNSS",
  BNSA: "BSA",
  "IT ACT": "IT Act",
  "POCSO ACT": "POCSO Act",
  "NDPS ACT": "NDPS Act",
  "Motor Vehicle ACT": "Motor Vehicles Act",
  "Consumer Protection Act": "Consumer Protection Act",
  "Dowry Prohibition ACT": "Dowry Prohibition Act",
  "Protection Of Women From Domestic Violence Act, 2005":
    "Protection of Women from Domestic Violence Act, 2005",
  "ARMS ACT": "Arms Act",
  "Digital Personal Data Protection Act":
    "Digital Personal Data Protection Act",
  "CARE AND Protection OF Children ACT":
    "Juvenile Justice (Care and Protection of Children) Act",
  "CGST Act": "CGST Act",
  "Companies Act": "Companies Act",
  "Constitution Of India": "Constitution of India",
  "Copyright Act": "Copyright Act",
  "Environment (protection) Act, 1986": "Environment (Protection) Act, 1986",
  "Income Tax Act": "Income Tax Act",
  "Prevention Of Money Laundering Act": "Prevention of Money Laundering Act",
  "The Disaster Management Act": "Disaster Management Act",
  "THE Indian Contract ACT,": "Indian Contract Act",
  "THE Prevention OF Corruption ACT,": "Prevention of Corruption Act",
  "The SC And The ST": "SC and ST (Prevention of Atrocities) Act",
  "The Trade Marks Act": "Trade Marks Act",
  "Wildlife Protection Act": "Wildlife Protection Act",
};

type Submission = Turn<Incident> & { filter_act?: string };
export default function Offense() {
  const [act, choose] = useState("");
  const [submission, setSubmission] = useState<Submission>();
  const { q, lang, busy, recording, analysis, begin, reset, restore, form } =
    useComposer(!!submission);

  function clear(draft = "") {
    setSubmission(undefined);
    reset(draft);
  }
  function analyse(request: Submission) {
    if (busy) return;
    begin(request.query);
    setSubmission(request);
    analysis.run(
      "Analysing the incident",
      async (signal) => {
        try {
          return await api("offense/identify", request, signal);
        } catch (error) {
          if (!signal.aborted) restore(request.query);
          throw error;
        }
      },
      (data) => setSubmission({ ...request, data }),
    );
  }
  return (
    <>
      {submission ? (
        <Results<Incident>
          title="Offense Identifier"
          newLabel="New analysis"
          regionLabel="Incident analysis"
          turns={[submission]}
          task={analysis}
          recording={recording}
          onRetry={() => analyse(submission)}
          onCancel={() => clear(q || submission.query)}
          onNew={() => clear()}
          renderAnswer={(data, turn, cited) => (
            <Analysis data={data} lang={turn.language} cited={cited} />
          )}
        />
      ) : (
        <PageTitle
          title="Offense Identifier"
          desc="Describe what happened in your own words. Leave out names and identifying details."
        />
      )}
      <QuestionForm
        form={form}
        label="What happened?"
        sendLabel="Analyse incident"
        micLabel="Record audio"
        placeholder={
          submission
            ? "Describe a new incident…"
            : "For example, someone took my bag at the bus stop…"
        }
        examples={examples}
        minimum={5}
        short={q.trim().length < 5}
        overLimit={q.length > 2000}
        limitMessage={
          q.length > 2000
            ? "Shorten your draft to 2,000 characters before sending."
            : q.length === 2000
              ? "You’ve reached the 2,000-character limit."
              : undefined
        }
        onSubmit={() =>
          analyse({
            query: q.trim(),
            language: lang,
            ...(act ? { filter_act: act } : {}),
          })
        }
      >
        <Picker
          label="Filter by Act"
          options={acts}
          value={act}
          onChange={choose}
          icon={BookOpen}
          searchable
        />
      </QuestionForm>
    </>
  );
}
