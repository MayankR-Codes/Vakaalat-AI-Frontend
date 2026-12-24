// Never log raw provider errors: they may include SMTP addresses, OTPs, SQL
// parameters, passwords or connection strings.
export class ServiceError extends Error {
  constructor(
    readonly stage: string,
    readonly code?: string,
    readonly status?: number,
  ) {
    super(stage);
  }
}

export function safeCode(value: unknown) {
  return typeof value === "string" && /^[A-Z0-9_]{1,32}$/.test(value)
    ? value
    : undefined;
}

export function neonErrorCode(data: unknown) {
  const error = data as { code?: unknown; message?: unknown } | null;
  // Some Neon proxy authentication errors omit the SQLSTATE entirely.
  // Classify the message without returning any of its sensitive contents.
  return (
    safeCode(error?.code) ||
    (typeof error?.message === "string" &&
    /password authentication failed/i.test(error.message)
      ? "DATABASE_AUTH_FAILED"
      : undefined)
  );
}

export function providerFailure(stage: string, error: unknown) {
  if (error instanceof ServiceError) return error;
  const e = error as {
    code?: unknown;
    responseCode?: unknown;
    cause?: { code?: unknown };
  } | null;
  return new ServiceError(
    stage,
    safeCode(e?.code) || safeCode(e?.cause?.code),
    typeof e?.responseCode === "number" ? e.responseCode : undefined,
  );
}

export function logServiceFailure(scope: string, error: unknown) {
  const safe = providerFailure("unexpected", error);
  console.error(`[${scope}]`, {
    stage: safe.stage,
    code: safe.code,
    status: safe.status,
  });
}
