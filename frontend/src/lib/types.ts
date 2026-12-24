export type User = {
  id: number;
  email: string;
  full_name: string;
  is_active: boolean;
  google_linked?: boolean;
  is_subscribed: boolean;
  subscription_plan: string | null;
  subscription_expires_at: string | null;
  created_at: string;
};
export type Profile = {
  user: User | null;
  access: boolean;
  plan?: string;
  expires_at?: string;
  activation?: boolean;
  notice?: string;
};
export type Source = {
  label: string;
  act_name: string;
  pages: string;
  excerpt: string;
};
export type Evidence = {
  citation_details?: Source[];
  source_citations?: string[];
  audio_url?: string | null;
};
export type Incident = Evidence & {
  primary_offense: string;
  primary_act: string;
  plain_explanation: string;
  recommended_action: string;
  confidence_score: number;
  sections: {
    section_number: string;
    section_title: string;
    punishment: string;
    old_equivalent?: string | null;
    is_bailable: boolean | null;
    is_cognizable: boolean | null;
  }[];
};
export type Mapping = {
  old_label: string;
  new_label: string;
  title: string;
  note: string;
};
export const modes = {
  full: "Full",
  summary: "Summary",
  points: "Study Points",
  quotes: "Act Quotes",
  example: "Example",
  punishment: "Punishment and Bail",
};
export type Mode = keyof typeof modes;
export type Explanation = Evidence & {
  mode: Mode | "out_of_scope";
  topic: string;
  act_name: string;
  new_law_section?: string;
  old_law_equivalent?: string;
  summary?: string;
  points?: string[];
  full_explanation?: string;
  keywords?: string[];
  official_quotes?: string[];
  punishment_and_bail?: string;
  real_world_example?: string;
};
export type Quiz = {
  session_id: number;
  topic: string;
  act_name: string;
  total_max_marks: number;
  questions: {
    question_number: number;
    question_type: string;
    question_text: string;
    max_marks: number;
  }[];
};
export type Grade = Evidence & {
  question_number: number;
  input_mode: "text" | "audio" | "image";
  extracted_answer: string;
  score: number;
  max_marks: number;
  feedback: string;
  irac_breakdown?: Record<
    "issue" | "rule" | "application" | "conclusion",
    { score: number; max_score: number; critique: string }
  >;
  missing_elements?: string[];
  improvement_advice?: string;
  model_answer: string;
};
export type Attempt = {
  attempt_id: number;
  session_id: number;
  topic: string;
  total_score: number;
  max_score: number;
  percentage: number;
};
export type Results = Attempt & { results: Grade[] };
export type HistoryItem = Attempt & { created_at: string };
export type SearchRecord = {
  id: number;
  query: string;
  created_at: string;
  response: Partial<Incident & Explanation>;
};
export type Transcript = { text: string; detected_language: string };
export type Responses = {
  "auth/session": Profile;
  "auth/login": User;
  "auth/send-reset-code": { ok: true };
  "auth/check-reset-code": { ok: true };
  "auth/reset-password": { ok: true };
  "auth/send-code": { ok: true };
  "auth/check-code": { ok: true };
  "auth/register": User;
  "auth/subscribe": User;
  "auth/logout": { ok: true };
  "offense/law-map": { mappings: Mapping[]; count: number };
  "offense/history": SearchRecord[];
  "tutor/history": SearchRecord[];
  "offense/identify": Incident;
  "offense/identify-voice": Incident;
  "audio/transcribe": Transcript;
  "audio/synthesize": Blob;
  "audio/voices": { voices: Record<string, string> };
  "tutor/explain": Explanation;
  "tutor/quiz/generate": Quiz;
  "tutor/quiz/grade": Results;
  "tutor/quiz/grade-file": Grade;
  "tutor/quiz/history": HistoryItem[];
  "tutor/irac-coach": Grade;
  "tutor/irac-coach-file": Grade;
};
