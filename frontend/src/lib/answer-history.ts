import type { Grade, HistoryItem, Quiz } from "./types";

export type IracRecord = {
  id: number;
  query: string;
  grade: Grade;
  created_at: string;
};

// History endpoints don't expose the graded answers. Keep the returned
// text and feedback per account, never the uploaded file.
function withAttempts<T>(
  tool: "irac" | "quiz",
  userId: number,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
) {
  return new Promise<T>((resolve, reject) => {
    if (!Number.isSafeInteger(userId)) throw Error("Missing account ID");
    const open = indexedDB.open("vakalat-" + tool + "-" + userId, 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore("attempts", {
        keyPath: "id",
        autoIncrement: true,
      });
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction("attempts", mode);
        const request = run(tx.objectStore("attempts"));
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}

export function saveIrac(userId: number, query: string, grade: Grade) {
  return withAttempts("irac", userId, "readwrite", (store) =>
    store.add({ query, grade, created_at: new Date().toISOString() }),
  );
}

export function readIrac(userId: number) {
  return withAttempts<IracRecord[]>("irac", userId, "readonly", (store) =>
    store.getAll(),
  );
}

export function removeIrac(userId: number, id: number) {
  return withAttempts("irac", userId, "readwrite", (store) => store.delete(id));
}

export type QuizDetails = {
  id: number;
  sessionId: number;
  attemptId?: number;
  answers: { question: string; grade: Grade }[];
};

export function saveQuizAnswers(
  userId: number,
  quiz: Quiz,
  grades: Grade[],
  attemptId?: number,
) {
  const answers = grades.map((grade) => ({
    question:
      quiz.questions.find((q) => q.question_number === grade.question_number)
        ?.question_text ?? "",
    grade,
  }));
  return withAttempts("quiz", userId, "readwrite", (store) =>
    store.add({ sessionId: quiz.session_id, attemptId, answers }),
  );
}

export async function readQuizAnswers(userId: number, scores: HistoryItem[]) {
  const saved = await withAttempts<QuizDetails[]>(
    "quiz",
    userId,
    "readonly",
    (store) => store.getAll(),
  );
  const byAttempt = new Map<number, QuizDetails>();
  const files: QuizDetails[] = [];
  for (const item of saved) {
    if (item.attemptId !== undefined) byAttempt.set(item.attemptId, item);
    else files.push(item);
  }
  // File grading returns no attempt ID. Each submission is graded serially
  // within its session. Match newest first, consuming each result only once.
  files.reverse();
  for (const score of [...scores].sort((a, b) => b.attempt_id - a.attempt_id)) {
    if (byAttempt.has(score.attempt_id)) continue;
    const index = files.findIndex(
      ({ sessionId, answers }) =>
        sessionId === score.session_id &&
        answers[0].grade.score === score.total_score &&
        answers[0].grade.max_marks === score.max_score,
    );
    if (index >= 0) byAttempt.set(score.attempt_id, files.splice(index, 1)[0]);
  }
  return byAttempt;
}
