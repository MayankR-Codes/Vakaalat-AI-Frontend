"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { api } from "@/lib/api";
import type { Mapping } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/navigation";
import { useTask, Status, useSession } from "@/components/session";
export default function Mapper() {
  const [fields, toggle] = useState(false),
    [query, set] = useState(""),
    [act, choose] = useState("IPC"),
    [section, number] = useState("");
  const [data, show] = useState<Mapping[]>();
  const { prefill } = useSession();
  const task = useTask();
  return (
    <>
      <PageTitle
        title="Law Mapper"
        desc="Look up a section in either direction across the old and new criminal laws."
      />
      <form
        className="paper flow"
        onSubmit={(e) => {
          e.preventDefault();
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
        <div className="row">
          <button
            className="chip"
            type="button"
            aria-pressed={!fields}
            onClick={() => toggle(false)}
          >
            Quick search
          </button>
          <button
            className="chip"
            type="button"
            aria-pressed={fields}
            onClick={() => toggle(true)}
          >
            Act and section
          </button>
        </div>
        {fields ? (
          <div className="columns">
            <label>
              Act
              <select value={act} onChange={(e) => choose(e.target.value)}>
                {["IPC", "BNS", "CrPC", "BNSS", "IEA", "BNSA"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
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
          </div>
        ) : (
          <>
            <label>
              Section or keyword
              <input
                required
                pattern=".*\S.*"
                value={query}
                placeholder="IPC 420"
                onChange={(e) => set(e.target.value)}
                maxLength={150}
              />
            </label>
            <div className="row">
              <small>Try</small>
              {["IPC 420", "BNSS 173", "IEA 65B"].map((q) => (
                <button
                  type="button"
                  key={q}
                  className="chip"
                  onClick={() => set(q)}
                >
                  {q}
                </button>
              ))}
            </div>
          </>
        )}
        <Button type="submit" disabled={!!task.busy}>
          <Search />
          Find mapping
        </Button>
        <Status task={task} />
      </form>
      <p className="muted note">
        This curated crosswalk covers selected sections. Wording and scope can
        differ between Acts.
      </p>
      <div aria-live="polite" className="flow">
        {data?.length === 0 && (
          <div className="paper">
            <h2>No matches found</h2>
            <p>
              Check the Act abbreviation and section or try a broader keyword.
            </p>
          </div>
        )}
        {data?.map((m, i) => (
          <article key={i} className="paper flow">
            <h2>{m.title}</h2>
            <div className="columns">
              {[m.old_label, m.new_label].map((label, n) => (
                <div key={label} className="inset flow">
                  <small>{n ? "New law" : "Old law"}</small>
                  <h3>{label}</h3>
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
    </>
  );
}
