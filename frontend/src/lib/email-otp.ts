import { createHmac, randomInt, randomUUID } from "node:crypto";
import { createTransport } from "nodemailer";
import { secret } from "./web-session";
import { neonSql as sql } from "./neon-sql";
import {
  logServiceFailure,
  providerFailure,
  ServiceError,
} from "./service-diagnostics";

const digest = (...parts: string[]) =>
  createHmac("sha256", secret()).update(JSON.stringify(parts)).digest("hex");
const recipient = (email: string, reset: boolean) =>
  digest("recipient", reset ? "reset" : "signup", email.toLowerCase());
const codeHash = (email: string, reset: boolean, code: string) =>
  digest("code", reset ? "reset" : "signup", email, code);

export const reserveQuery = `
INSERT INTO public.email_verification_codes AS codes
(recipient_key,code_hash,challenge_id,expires_at,sent_at,window_start,sends,attempts,consumed)
VALUES($1,$2,$3::uuid,now()+interval '10 minutes',now(),now(),1,0,false)
ON CONFLICT(recipient_key) DO UPDATE SET
code_hash=excluded.code_hash,challenge_id=excluded.challenge_id,
expires_at=excluded.expires_at,sent_at=now(),
sends=CASE WHEN codes.window_start<=now()-interval '1 hour' THEN 1 ELSE codes.sends+1 END,
window_start=CASE WHEN codes.window_start<=now()-interval '1 hour' THEN now() ELSE codes.window_start END,
attempts=0,consumed=false
WHERE codes.sent_at<=now()-interval '60 seconds'
AND (codes.sends<5 OR codes.window_start<=now()-interval '1 hour')
RETURNING challenge_id`;

export const budgetQuery = `
INSERT INTO public.email_verification_budget AS budget(budget_day,sends)
VALUES((now() AT TIME ZONE 'UTC')::date,1)
ON CONFLICT(budget_day) DO UPDATE SET sends=budget.sends+1
WHERE budget.sends<200 RETURNING sends`;

export const checkQuery = `
UPDATE public.email_verification_codes
SET attempts=attempts+1,consumed=(code_hash=$2)
WHERE recipient_key=$1 AND expires_at>now() AND attempts<5 AND NOT consumed
RETURNING consumed AS approved`;

export async function verifyCode(email: string, reset: boolean, code: string) {
  const rows = await sql(checkQuery, [
    recipient(email, reset),
    codeHash(email, reset, code),
  ]);
  // The Neon HTTP response can carry PostgreSQL booleans as raw text.
  const approved = rows[0]?.approved;
  return approved === true || approved === "t" || approved === "true";
}

export function smtpConfigured() {
  return !!(
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_APP_PASSWORD?.replace(/\s/g, "")
  );
}

type MailSender = (
  email: string,
  reset: boolean,
  code: string,
) => Promise<void>;

export function verificationMessage(reset: boolean, code: string) {
  if (!/^\d{6}$/.test(code)) throw new Error("Invalid verification code");
  const action = reset ? "reset your password" : "create your account";
  const subject = reset
    ? "Reset your Vakalat AI password"
    : "Verify your Vakalat AI email";
  return {
    subject,
    text: `Your Vakalat AI verification code is ${code}. Use this code to ${action}. It expires in 10 minutes. If you didn't request this, ignore this email.`,
    html: `<div style="background:#f5f1e8;padding:28px 12px;font-family:Arial,sans-serif;color:#132436"><div style="max-width:480px;margin:auto;background:#fffef9;border:1px solid #e1dbcf;border-radius:16px;padding:28px"><p style="color:#12675d;font-size:24px;font-weight:bold;margin:0 0 24px">Vakalat AI</p><h1 style="font-size:22px;margin:0 0 12px">${subject}</h1><p style="line-height:1.6">Use the verification code below to ${action}.</p><p style="background:#e8f2ed;color:#103631;border-radius:10px;padding:18px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:8px">${code}</p><p style="line-height:1.6">This code expires in 10 minutes and can only be used once. Do not share it with anyone.</p><p style="font-size:13px;color:#52605b;line-height:1.5">If you didn't request this email, you can safely ignore it.</p></div></div>`,
  };
}
export function smtpOptions() {
  const user = process.env.SMTP_USER?.trim() || "";
  const pass = process.env.SMTP_APP_PASSWORD?.replace(/\s/g, "") || "";
  const port = Number(process.env.SMTP_PORT?.trim() || "587");
  if (!user || !pass || (port !== 465 && port !== 587)) {
    throw new ServiceError("smtp.config", "INVALID_SMTP_CONFIG");
  }
  return {
    host: "smtp.gmail.com",
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  };
}

async function sendMail(email: string, reset: boolean, code: string) {
  // A static import makes Nodemailer visible to Next's production file tracing.
  const config = smtpOptions();
  const transporter = createTransport(config);
  try {
    const result = await transporter.sendMail({
      from: { name: "Vakalat AI", address: config.auth.user },
      to: { address: email, name: "" },
      ...verificationMessage(reset, code),
    });
    if (!result.accepted?.length)
      throw new ServiceError("smtp.delivery", "NO_RECIPIENT_ACCEPTED");
  } catch (error) {
    throw providerFailure("smtp.delivery", error);
  } finally {
    transporter.close();
  }
}

export async function issueCode(
  email: string,
  reset: boolean,
  deliver: MailSender = sendMail,
) {
  const code = String(randomInt(0, 1000000)).padStart(6, "0");
  const key = recipient(email, reset);
  const challenge = randomUUID();
  const reserved = await sql(reserveQuery, [
    key,
    codeHash(email, reset, code),
    challenge,
  ]);
  if (!reserved.length) return false;
  const budget = await sql(budgetQuery);
  if (!budget.length) {
    await sql(
      "UPDATE public.email_verification_codes SET consumed=true WHERE recipient_key=$1 AND challenge_id=$2::uuid",
      [key, challenge],
    );
    return false;
  }
  try {
    await deliver(email, reset, code);
  } catch (error) {
    try {
      await sql(
        "UPDATE public.email_verification_codes SET consumed=true WHERE recipient_key=$1 AND challenge_id=$2::uuid",
        [key, challenge],
      );
    } catch (cleanupError) {
      logServiceFailure("otp-cleanup", cleanupError);
    }
    throw providerFailure("smtp.delivery", error);
  }
  return true;
}
