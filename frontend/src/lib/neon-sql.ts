import {
  neonErrorCode,
  providerFailure,
  ServiceError,
} from "./service-diagnostics";

// Both sets of tables are in the same Vakalat production database. Use one
// connection configuration for both to avoid inconsistent or stale credentials.
export function neonConnection() {
  const value =
    process.env.OTP_DATABASE_URL?.trim() ||
    process.env.FEEDBACK_DATABASE_URL?.trim() ||
    "";
  const connection = value.replace(/^("|')([\s\S]*)\1$/, "$2");
  if (!connection)
    throw new ServiceError("neon.config", "MISSING_DATABASE_URL");
  let db: URL;
  try {
    db = new URL(connection);
  } catch {
    throw new ServiceError("neon.config", "INVALID_DATABASE_URL");
  }
  if (
    !["postgresql:", "postgres:"].includes(db.protocol) ||
    !db.hostname.endsWith(".neon.tech") ||
    db.pathname !== "/vakalat_db" ||
    !db.username ||
    !db.password
  )
    throw new ServiceError("neon.config", "INVALID_DATABASE_URL");
  return {
    connection,
    endpoint: "https://" + db.hostname.replace(/^[^.]+\./, "api.") + "/sql",
  };
}

export async function neonSql(query: string, params: (string | null)[] = []) {
  const { connection, endpoint } = neonConnection();
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Content-Type": "application/json",
        "Neon-Connection-String": connection,
      },
      body: JSON.stringify({ query, params }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ServiceError(
        "neon.query",
        neonErrorCode(data),
        response.status,
      );
    }
    if (!Array.isArray(data?.rows)) {
      throw new ServiceError(
        "neon.response",
        "INVALID_RESULT",
        response.status,
      );
    }
    return data.rows as Record<string, unknown>[];
  } catch (error) {
    throw providerFailure("neon.connection", error);
  }
}
