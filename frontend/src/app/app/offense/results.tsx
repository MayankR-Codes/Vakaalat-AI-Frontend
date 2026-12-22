import { memo } from "react";
import { ShieldAlert } from "lucide-react";
import { OutputActions } from "@/components/controls";
import type { Cite } from "@/components/questions/results";
import type { Incident, Language } from "@/lib/types";
// The API has no safety flag. Use the returned assessment, never the user's
// draft, Act filter, or generic passages from the retrieval index.
function needsReportingHelp(data: Incident) {
  const assessment = [
    data.primary_offense,
    data.primary_act,
    ...(data.sections ?? []).map((s) => s.section_title),
    data.plain_explanation,
    data.recommended_action,
  ].join("\n");
  const signals = [
    /\b(?:pocso|sexual offences against children|domestic violence|rape|molest(?:ation|ed)|sexual (?:assault|harassment|exploitation))\b/i,
    /\b(?:child|sexual|physical|domestic|emotional|elder|spousal|partner|verbal) abuse\b|^abuse$/im,
    /\b(?:child|minor|victim|person) (?:is |may be |could be )?(?:at risk of harm|in danger|unsafe|facing abuse)\b/i,
    /\b(?:was|is|been|being|were) (?:\w+ )?abused\b|\babus(?:ed|ing|e of) (?:a |the )?(?:child|minor|woman|person|him|her|them)\b/i,
    /\b(?:human trafficking|child trafficking|kidnapping|abduction|attempt(?:ed| to) murder|threat to (?:\w+ )?life)\b/i,
    /\b(?:(?:imminent|immediate) (?:danger|threat|harm|risk)|ongoing (?:violence|assault|attack)|(?:call|dial|contact) (?:childline )?(?:112|1098))\b/i,
    /पॉक्सो|पोक्सो|यौन (?:शोषण|उत्पीड़न|हमला|अपराध)|बाल दुर्व्यवहार|बच्चे (?:का शोषण|के साथ दुर्व्यवहार)|घरेलू हिंसा|बलात्कार|अपहरण|(?:तत्काल|तुरंत|जान को) खतरा/,
    /\b(?:turant khatra|yaun shoshan|gharelu hinsa|balatkar|jaan ko khatra)\b/i,
  ];
  const findings = assessment.replace(
    /\b(?:no|not in|without|no evidence of|if (?:you are |someone is )?in) (?:any )?(?:immediate danger|imminent danger|child abuse|sexual abuse|domestic violence)\b/gi,
    "",
  );
  return signals.some((signal) => signal.test(findings));
}
const yes = (value: boolean | null) =>
  value == null ? "Unknown" : value ? "Yes" : "No";

export const Analysis = memo(function Analysis({
  data,
  lang,
  cited,
}: {
  data: Incident;
  lang: Language;
  cited: Cite;
}) {
  const urgent = needsReportingHelp(data);
  const nextSteps = data.recommended_action && (
    <section>
      <h3>Suggested next steps</h3>
      <p>{cited(data.recommended_action)}</p>
      <small>Confirm any action with a qualified lawyer.</small>
    </section>
  );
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
    <article className="answer flow" lang={lang === "hi" ? "hi" : "en"}>
      <small>AI interpretation · For legal information and study</small>
      <h2>
        {data.primary_act === "None"
          ? "Outside the scope of this tool"
          : cited(data.primary_offense || "No offense identified")}
      </h2>
      {data.primary_act !== "None" && (
        <strong className="teal">{cited(data.primary_act)}</strong>
      )}
      {urgent && (
        <section className="incident-help" lang="en">
          <h3>
            <ShieldAlert aria-hidden="true" /> Get help and report the incident
          </h3>
          <p>
            If someone is in immediate danger, call <a href="tel:112">112</a>.
            Report abuse to the local police. For a child in distress, call{" "}
            <a href="tel:1098">Childline 1098</a>.
          </p>
        </section>
      )}
      {urgent && nextSteps}
      <p>
        {data.plain_explanation
          ? cited(data.plain_explanation)
          : "No explanation was returned. Add more detail and try again."}
      </p>
      {!sections.length && <p>No applicable sections were identified.</p>}
      {sections.map((s, i) => (
        <section key={i} className="inset flow">
          <h3>
            {cited(s.section_number)} · {cited(s.section_title)}
          </h3>
          <p>
            <b>Punishment</b>
            <br />
            {cited(s.punishment)}
          </p>
          {s.old_equivalent && (
            <p>Legacy equivalent · {cited(s.old_equivalent)}</p>
          )}
          <div className="row">
            <span>Bailable — {yes(s.is_bailable)}</span>
            <span>Cognizable — {yes(s.is_cognizable)}</span>
          </div>
        </section>
      ))}
      {!urgent && nextSteps}
      <OutputActions text={text} lang={lang} audio={data.audio_url} />
      {!data.citation_details?.length && !data.source_citations?.length && (
        <p className="muted">No sources were returned with this answer.</p>
      )}
    </article>
  );
});
