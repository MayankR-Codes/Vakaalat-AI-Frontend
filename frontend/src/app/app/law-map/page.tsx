"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Search } from "lucide-react";
import { api } from "@/lib/api";
import type { Mapping } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/navigation";
import { Picker } from "@/components/questions/picker";
import { useTask, Status, useSession } from "@/components/session";

const acts = {
  IPC: "IPC",
  BNS: "BNS",
  CrPC: "CrPC",
  BNSS: "BNSS",
  IEA: "IEA",
  BNSA: "BSA",
};

export default function Mapper() {
  const [fields, toggle] = useState(false),
    [query, set] = useState(""),
    [act, choose] = useState("IPC"),
    [section, number] = useState("");
  const [data, show] = useState<Mapping[]>();
  const { prefill } = useSession();
  const task = useTask();
  function switchMode(next: boolean) {
    if (fields === next) return;
    task.cancel();
    task.setError(undefined);
    show(undefined);
    toggle(next);
  }
  const button = (
    <Button type="submit" disabled={!!task.busy}>
      <Search /> Find mapping
    </Button>
  );
  return (
    <div className="mapper">
      <PageTitle
        title="Law Mapper"
        desc="Look up a section in either direction across the old and new criminal laws."
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (task.busy) return;
          show(undefined);
          task.run(
            "Finding sections",
            (s) =>
              api(
                "offense/law-map",
                fields
                  ? { act, section: section.trim() }
                  : { query: query.trim() },
                s,
              ),
            (r) => show(r.mappings),
          );
        }}
      >
        <div
          className="map-switch"
          role="group"
          aria-label="Search mode"
          data-fields={fields}
        >
          <button
            type="button"
            aria-pressed={!fields}
            onClick={() => switchMode(false)}
          >
            Quick search
          </button>
          <button
            type="button"
            aria-pressed={fields}
            onClick={() => switchMode(true)}
          >
            Act and section
          </button>
        </div>
        {fields ? (
          <div className="map-fields">
            <div className="map-act">
              <span>Act</span>
              <Picker
                label="Act"
                options={acts}
                value={act}
                onChange={choose}
                icon={BookOpen}
              />
            </div>
            <label>
              Section
              <input
                required
                pattern=".*\S.*"
                maxLength={28}
                value={section}
                placeholder="420"
                onChange={(e) => number(e.target.value)}
              />
            </label>
            {button}
          </div>
        ) : (
          <div className="map-bar">
            <input
              aria-label="Section or keyword"
              required
              pattern=".*\S.*"
              value={query}
              placeholder="Section or keyword"
              onChange={(e) => set(e.target.value)}
              maxLength={150}
            />
            {button}
          </div>
        )}
        <div className="map-examples">
          <small>Try</small>
          {["IPC 420", "BNSS 173", "IEA 65B"].map((q) => (
            <button
              type="button"
              key={q}
              className="chip"
              onClick={() => {
                if (fields) {
                  const [law, sec] = q.split(" ");
                  choose(law);
                  number(sec);
                } else set(q);
              }}
            >
              {q}
            </button>
          ))}
        </div>
        <p className="muted map-note">
          This curated crosswalk covers selected sections. Wording and scope can
          differ between Acts.
        </p>
        <Status task={task} cancelable />
      </form>
      <div aria-live="polite" className="map-results flow">
        {data?.length === 0 && (
          <div className="map-empty">
            <h2>No matches found</h2>
            <p>
              Check the Act abbreviation and section or try a broader keyword.
            </p>
          </div>
        )}
        {data?.map((m, i) => (
          <article key={i} className="map-match">
            <h2>{m.title}</h2>
            <div className="map-pair">
              {[m.old_label, m.new_label].map((label, n) => (
                <div key={n}>
                  <small>{n ? "New law" : "Old law"}</small>
                  <h3>{label.replace(/^BNSA\b/, "BSA")}</h3>
                  {label.includes("Section") && (
                    <Link
                      className="inline-link"
                      href="/app/tutor"
                      onClick={() =>
                        prefill(
                          "/app/tutor",
                          "Explain " + label + " and its equivalent.",
                        )
                      }
                    >
                      Ask Law Tutor <ArrowUpRight />
                    </Link>
                  )}
                </div>
              ))}
            </div>
            {m.note && <p>{m.note}</p>}
          </article>
        ))}
      </div>
    </div>
  );
}
