"use client";
import { useState, useRef } from "react";
import { ArrowRight, Mic } from "lucide-react";
import { api, upload } from "@/lib/api";
import type { Language, Incident } from "@/lib/types";
import { PageTitle } from "@/components/navigation";
import { Button } from "@/components/ui/button";
import { useTask, Status } from "@/components/session";
import { Attachment } from "@/components/attachment";
import { OutputActions, LanguageSelect } from "@/components/controls";
import { Reading, SourceLinks } from "@/components/evidence";
const examples = {
  "Bag theft":
    "Someone grabbed my handbag while I was waiting at a bus stop and ran away.",
  "Online purchase":
    "A seller used a fake profile to collect an advance for a laptop and then blocked me.",
  Threats: "My neighbour threatened to damage my car unless I paid him money.",
};
const acts = [
  "BNS",
  "BNSS",
  "BNSA",
  "IT ACT",
  "POCSO ACT",
  "NDPS ACT",
  "Motor Vehicle ACT",
  "Consumer Protection Act",
  "Dowry Prohibition ACT",
  "Protection Of Women From Domestic Violence Act, 2005",
  "ARMS ACT",
  "Digital Personal Data Protection Act",
  "CARE AND Protection OF Children ACT",
  "CGST Act",
  "Companies Act",
  "Constitution Of India",
  "Copyright Act",
  "Environment (protection) Act, 1986",
  "Income Tax Act",
  "Prevention Of Money Laundering Act",
  "The Disaster Management Act",
  "THE Indian Contract ACT,",
  "THE Prevention OF Corruption ACT,",
  "The SC And The ST",
  "The Trade Marks Act",
  "Wildlife Protection Act",
];
const yes = (value: boolean | null) =>
  value == null ? "Unknown" : value ? "Yes" : "No";
function Analysis({ data, lang }: { data: Incident; lang: Language }) {
  const sections = data.sections ?? [];
  const text = [
    data.primary_offense,
    data.primary_act,
    data.plain_explanation,
    ...sections.map((s) =>
      [
        s.section_number,
        s.section_title,
        s.punishment,
        s.old_equivalent,
        "Bailable — " + yes(s.is_bailable),
        "Cognizable — " + yes(s.is_cognizable),
      ]
        .filter(Boolean)
        .join(". "),
    ),
    data.recommended_action,
  ].join("\n");
  return (
    <Reading data={data}>
      <article className="paper answer flow" lang={lang === "hi" ? "hi" : "en"}>
        <small>AI interpretation · For legal information and study</small>
        <h2>
          {data.primary_act === "None"
            ? "Outside the scope of this tool"
            : data.primary_offense || "No offense identified"}
        </h2>
        {data.primary_act !== "None" && (
          <strong className="teal">{data.primary_act}</strong>
        )}
        <p>
          {data.plain_explanation ||
            "No explanation was returned. Add more detail and try again."}
        </p>
        {!sections.length && <p>No applicable sections were identified.</p>}
        {sections.map((s, i) => (
          <section key={i} className="inset flow">
            <h3>
              {s.section_number} · {s.section_title}
            </h3>
            <p>
              <b>Punishment</b>
              <br />
              {s.punishment}
            </p>
            {s.old_equivalent && <p>Legacy equivalent · {s.old_equivalent}</p>}
            <div className="row">
              <span>Bailable — {yes(s.is_bailable)}</span>
              <span>Cognizable — {yes(s.is_cognizable)}</span>
            </div>
          </section>
        ))}
        {data.recommended_action && (
          <section>
            <h3>Suggested next steps</h3>
            <p>{data.recommended_action}</p>
            <small>Confirm any action with a qualified lawyer.</small>
          </section>
        )}
        <OutputActions text={text} lang={lang} audio={data.audio_url} />
        <SourceLinks data={data} />
      </article>
    </Reading>
  );
}
export default function Offense() {
  const [q, set] = useState(""),
    [lang, language] = useState<Language>("en"),
    [act, choose] = useState("");
  const [file, attach] = useState<File>(),
    [response, show] = useState<{ data: Incident; lang: Language }>();
  const result = useRef<HTMLDivElement>(null);
  const task = useTask();
  function submit(voice = false) {
    const fields = { language: lang, ...(act ? { filter_act: act } : {}) };
    show(undefined);
    task.run(
      "Analysing the incident",
      (s) =>
        voice && file
          ? api("offense/identify-voice", upload(file, fields), s)
          : api("offense/identify", { ...fields, query: q.trim() }, s),
      (data) => {
        show({ data, lang });
        requestAnimationFrame(() => {
          result.current?.focus();
          result.current?.scrollIntoView({ block: "start" });
        });
      },
    );
  }
  return (
    <>
      <PageTitle
        title="Offense Identifier"
        desc="Describe what happened in your own words. Leave out names and identifying details."
      />
      <form
        className="paper flow"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="row">
          <small>Fictional examples</small>
          {Object.entries(examples).map(([label, t]) => (
            <button
              type="button"
              className="chip"
              key={label}
              onClick={() => set(t)}
            >
              {label}
            </button>
          ))}
        </div>
        <label>
          What happened?
          <textarea
            value={q}
            onChange={(e) => set(e.target.value)}
            rows={6}
            placeholder="For example, someone took my bag at the bus stop…"
            minLength={5}
            maxLength={2000}
            aria-describedby={task.error ? "request-error" : "incident-limits"}
            required
          />
        </label>
        <div className="between">
          <small id="incident-limits">5–2,000 characters</small>
          <small>{q.length} / 2,000</small>
        </div>
        <div className="row filters">
          <LanguageSelect value={lang} onChange={language} />
          <select
            aria-label="Filter by Act"
            value={act}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All Acts</option>
            {acts.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
        <details className="extra">
          <summary>
            <span className="row">
              <Mic />
              Use voice instead
            </span>
          </summary>
          <Attachment
            file={file}
            setFile={attach}
            disabled={!!task.busy}
            onText={(t) => set(q ? q + " " + t : t)}
          />
          {file && (
            <div className="flow">
              <small>
                Direct analysis sends the audio, language and Act filter
                immediately. Your typed draft is excluded.
              </small>
              <Button
                variant="outline"
                disabled={!!task.busy}
                onClick={() => submit(true)}
              >
                Analyse audio directly
              </Button>
            </div>
          )}
        </details>
        {q.length > 2000 && (
          <p role="alert">Shorten the transcript to 2,000 characters.</p>
        )}
        <Status task={task} cancelable />
        <Button
          type="submit"
          disabled={!!task.busy || q.trim().length < 5 || q.length > 2000}
        >
          Analyse incident <ArrowRight />
        </Button>
      </form>
      <div tabIndex={-1} ref={result} className="result">
        {response && <Analysis {...response} />}
      </div>
    </>
  );
}
