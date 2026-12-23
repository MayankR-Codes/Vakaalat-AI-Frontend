import { memo } from "react";
import type { Cite } from "./questions/results";
import type { Grade } from "@/lib/types";
import { CopyButton } from "./controls";
import { SourceDialog } from "./evidence";
import { BookOpen, ChevronDown } from "lucide-react";
export const Feedback = memo(function Feedback({
  grade: g,
  title,
  cited,
  showModelAnswer = false,
}: {
  grade: Grade;
  title: string;
  cited?: Cite;
  showModelAnswer?: boolean;
}) {
  const render = cited ?? ((text: string) => text);
  const pillars = Object.entries(g.irac_breakdown || {});
  const text = [
    title,
    g.score + " / " + g.max_marks,
    g.feedback,
    ...pillars.map(
      ([k, v]) => k + " " + v.score + "/" + v.max_score + " — " + v.critique,
    ),
    ...(g.missing_elements || []),
    g.improvement_advice,
    g.model_answer,
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <article className={cited ? "flow answer" : "paper flow answer"}>
      <div className="between row">
        <h2>{title}</h2>
        <span className="score">
          {g.score} / {g.max_marks}
        </span>
      </div>
      {g.input_mode !== "text" && (
        <div className="inset">
          <b>Extracted text</b>
          <p>{g.extracted_answer}</p>
          <small>
            Check for recognition errors before interpreting the score.
          </small>
        </div>
      )}
      {g.feedback && <p>{render(g.feedback)}</p>}
      {pillars.map(([name, item]) => (
        <section key={name} className="rubric">
          <div className="between">
            <b className="capitalize">{name}</b>
            <span>
              {item.score} / {item.max_score}
            </span>
          </div>
          <progress value={item.score} max={item.max_score} aria-label={name} />
          <p>{render(item.critique)}</p>
        </section>
      ))}
      {!!g.missing_elements?.length && (
        <section>
          <h3>Missing elements</h3>
          <ul>
            {g.missing_elements.map((x, i) => (
              <li key={i}>{render(x)}</li>
            ))}
          </ul>
        </section>
      )}
      {g.improvement_advice && (
        <section>
          <h3>How to improve</h3>
          <p>{render(g.improvement_advice)}</p>
        </section>
      )}
      {g.model_answer &&
        (showModelAnswer ? (
          <section>
            <h3>Model answer</h3>
            <p>{render(g.model_answer)}</p>
          </section>
        ) : (
          <details>
            <summary>
              Model answer <ChevronDown />
            </summary>
            <p>{render(g.model_answer)}</p>
          </details>
        ))}
      <p className="muted">
        AI practice feedback can contain mistakes. Check section references
        against the Act.
      </p>
      <div className="row">
        <CopyButton text={text} label="Copy feedback" />
        {!cited && !!g.citation_details?.length && (
          <SourceDialog items={g.citation_details}>
            <BookOpen /> View grading sources ({g.citation_details.length})
          </SourceDialog>
        )}
      </div>
    </article>
  );
});
