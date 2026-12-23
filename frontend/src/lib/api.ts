import type { Responses } from "./types";
export class ApiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}
export async function api<T extends keyof Responses>(
  path: T,
  body?: object,
  signal?: AbortSignal,
): Promise<Responses[T]> {
  const query =
    path === "offense/law-map" ||
    path === "offense/history" ||
    path === "tutor/history";
  const form = body instanceof FormData;
  const post = !!body && !query;
  let response;
  try {
    response = await fetch(
      "/api/v1/" +
        path +
        (query && body
          ? "?" + new URLSearchParams(body as Record<string, string>)
          : ""),
      {
        method: post ? "POST" : "GET",
        headers:
          post && !form ? { "Content-Type": "application/json" } : undefined,
        body: post ? (form ? body : JSON.stringify(body)) : undefined,
        signal,
        cache: "no-store",
      },
    );
  } catch {
    throw new ApiError("Connection lost. Check your network and retry.");
  }
  if (!response.ok) {
    const { detail } = await response.json().catch(() => ({}));
    const error = Array.isArray(detail)
      ? detail
          .map((i) =>
            [i.loc?.slice(1).join(" "), i.msg].filter(Boolean).join(" — "),
          )
          .join(". ")
      : detail;
    throw new ApiError(
      response.status === 404 && path.includes("/grade")
        ? "This quiz session is unavailable. Start a new quiz."
        : typeof error === "string"
          ? error
          : "Something went wrong. Please retry.",
      response.status,
    );
  }
  return path === "audio/synthesize"
    ? ((await response.blob()) as Responses[T])
    : response.json();
}
export function upload(
  file: File,
  fields: Record<string, string | number> = {},
) {
  const data = new FormData();
  data.set("file", file, "answer." + file.name.split(".").pop()?.toLowerCase());
  for (const [name, value] of Object.entries(fields))
    data.set(name, String(value));
  return data;
}
