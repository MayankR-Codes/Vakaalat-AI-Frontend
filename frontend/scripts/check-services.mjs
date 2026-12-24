import { createTransport } from "nodemailer";

// Read-only configuration check: never sends a message or writes to Postgres.
function safeError(source, error) {
  const code = error?.code || error?.cause?.code;
  console.error(`${source}: FAILED`, {
    code:
      typeof code === "string" && /^[A-Z0-9_]{1,32}$/.test(code)
        ? code
        : undefined,
    status:
      typeof error?.responseCode === "number" ? error.responseCode : undefined,
  });
  process.exitCode = 1;
}

const connection = (
  process.env.OTP_DATABASE_URL?.trim() ||
  process.env.FEEDBACK_DATABASE_URL?.trim() ||
  ""
).replace(/^("|')([\s\S]*)\1$/, "$2");
try {
  const db = new URL(connection);
  if (
    !["postgresql:", "postgres:"].includes(db.protocol) ||
    !db.hostname.endsWith(".neon.tech") ||
    db.pathname !== "/vakalat_db" ||
    !db.username ||
    !db.password
  ) {
    throw Object.assign(new Error(), { code: "INVALID_DATABASE_URL" });
  }
  const response = await fetch(
    "https://" + db.hostname.replace(/^[^.]+\./, "api.") + "/sql",
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Content-Type": "application/json",
        "Neon-Connection-String": connection,
      },
      body: JSON.stringify({
        query:
          "SELECT to_regclass('public.website_feedback') IS NOT NULL AS feedback, to_regclass('public.email_verification_codes') IS NOT NULL AS otp_codes, to_regclass('public.email_verification_budget') IS NOT NULL AS otp_budget",
        params: [],
      }),
    },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw Object.assign(new Error(), {
      code:
        data?.code ||
        (typeof data?.message === "string" &&
        /password authentication failed/i.test(data.message)
          ? "DATABASE_AUTH_FAILED"
          : undefined),
      responseCode: response.status,
    });
  }
  if (
    !data?.rows?.[0] ||
    !["feedback", "otp_codes", "otp_budget"].every((key) =>
      [true, "t", "true"].includes(data.rows[0][key]),
    )
  ) {
    throw Object.assign(new Error(), { code: "MISSING_TABLES" });
  }
  console.log("Neon: connected; all required tables exist.");
} catch (error) {
  safeError("Neon", error);
}

let transporter;
try {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_APP_PASSWORD?.replace(/\s/g, "");
  const port = Number(process.env.SMTP_PORT?.trim() || "587");
  if (!user || !pass || ![465, 587].includes(port)) {
    throw Object.assign(new Error(), { code: "INVALID_SMTP_CONFIG" });
  }
  transporter = createTransport({
    host: "smtp.gmail.com",
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  await transporter.verify();
  console.log(
    "Gmail SMTP: connection and authentication succeeded; no email sent.",
  );
} catch (error) {
  safeError("Gmail SMTP", error);
} finally {
  transporter?.close();
}
