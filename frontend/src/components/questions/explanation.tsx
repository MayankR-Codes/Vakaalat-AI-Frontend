import { memo } from "react";
import { BookOpen } from "lucide-react";
import { CopyButton } from "../controls";
import { modes, type Explanation } from "@/lib/types";
import type { Cite } from "./results";

// Reuse the explanation while the study controls react to composer changes.
export const ExplanationBody = memo(function ExplanationBody({
  data: a,
  cited = (value) => value,
}: {
  data: Partial<Explanation>;
  cited?: Cite;
}) {
  const out = a.mode === "out_of_scope";
  const text = [
    a.topic,
    a.act_name,
    a.new_law_section,
    a.old_law_equivalent,
    a.summary,
    a.full_explanation,
    ...(a.points || []),
    ...(a.keywords || []),
    ...(a.official_quotes || []),
    a.punishment_and_bail,
    a.real_world_example,
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <>
      <span className="row teal">
        <BookOpen />
        Law Tutor ·{" "}
        {a.mode === "out_of_scope" ? "Outside scope" : modes[a.mode ?? "full"]}
      </span>
      {a.topic && <h2>{cited(a.topic)}</h2>}
      {!out && (
        <p className="muted">
          {[a.act_name, a.new_law_section, a.old_law_equivalent]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {a.full_explanation && <p>{cited(a.full_explanation)}</p>}
      {a.summary && <p>{cited(a.summary)}</p>}
      {!!a.points?.length && (
        <ul>
          {a.points.map((p, i) => (
            <li key={i}>{cited(p)}</li>
          ))}
        </ul>
      )}
      {!!a.keywords?.length && (
        <section>
          <h3>Keywords</h3>
          <ul>
            {a.keywords.map((p, i) => (
              <li key={i}>{cited(p)}</li>
            ))}
          </ul>
        </section>
      )}
      {!!a.official_quotes?.length && (
        <section>
          <h3>Act quotes</h3>
          {a.official_quotes.map((q, i) => (
            <blockquote key={i}>{cited(q)}</blockquote>
          ))}
        </section>
      )}
      {a.punishment_and_bail && (
        <section>
          <h3>Punishment and bail</h3>
          <p>{cited(a.punishment_and_bail)}</p>
        </section>
      )}
      {a.real_world_example && (
        <section>
          <h3>Example</h3>
          <p>{cited(a.real_world_example)}</p>
        </section>
      )}
      {!a.summary &&
        !a.full_explanation &&
        !a.points?.length &&
        !a.official_quotes?.length &&
        !a.punishment_and_bail &&
        !a.real_world_example && (
          <p>No explanation was returned in this mode. Try a different mode.</p>
        )}
      {!out && (
        <>
          <CopyButton text={text} />
          {!a.source_citations?.length && !a.citation_details?.length && (
            <small className="muted">
              No sources were returned with this answer.
            </small>
          )}
        </>
      )}
    </>
  );
});
