# Email verification for sign-up and password reset

Manual signup and password recovery need all of the following before rollout. Existing password login and Google sign-in are independent.

1. Install the declared Nodemailer dependency with npm install in frontend. Enable 2-Step Verification on your sending Gmail account and generate a Google App Password for mail. Gmail SMTP has provider limits and can block automated traffic.
2. Set SMTP_USER (sender Gmail address), SMTP_APP_PASSWORD (Google App Password) and FEEDBACK_DATABASE_URL in the frontend server environment (Vercel or frontend/.env.local). Optionally set OTP_DATABASE_URL to a Neon pooled URL for vakalat_db. Keep WEB_SESSION_KEY and WEB_ORIGIN configured as before. The SQL migration in nodemailer-migration.sql creates the OTP and send-budget tables and removes the feedback character constraint. Apply it once to databases where those changes are not yet present.
3. Generate a separate random value with the command below. Put the same REGISTRATION_KEY in both Next.js and FastAPI server environments. Keep it out of browser and mobile code.

   ~~~powershell
   node -p "require('crypto').randomBytes(32).toString('hex')"
   ~~~

4. Apply the FastAPI change from the frontend repository root with the sibling backend checkout present. Deploy both services together. Until the patch is deployed, callers can still register directly on FastAPI without proving email ownership.

   ~~~powershell
   git -C "../Vakalat Backend" apply (Resolve-Path docs/registration.patch)
   ~~~

5. Test with a real mailbox. Send a code, enter it in the same browser, then create and confirm the password within ten minutes. Verify that direct FastAPI registration without the server key returns 403. Other clients that previously registered directly with FastAPI must also use a trusted verification flow.

The browser receives an HttpOnly cookie bound to the verified email. The server validates the cookie and password match before sending only the account fields to FastAPI. The cookie is cleared after success.

## Password recovery

The combined patch includes both registration and reset. FastAPI startup creates the password_reset_state table through init_db. If the deployment uses migrations instead, provision the table before routing traffic. The backend uses the most recent reset time to reject old sessions and previously used reset approvals. Keep the application clocks synchronized.

On the login page choose **Forgot password?** and request a code. Enter it in the same browser. Set and confirm a new password within ten minutes. Test that the old password and old session fail and that the new password works. Existing passwords remain valid until users change them.

Both services require at least six characters including an uppercase ASCII letter, a lowercase ASCII letter, a digit and an ASCII punctuation character. The bcrypt input limit is 72 UTF-8 bytes.

## Production troubleshooting

The frontend uses one Neon connection for both OTP and feedback: `OTP_DATABASE_URL` when set, otherwise `FEEDBACK_DATABASE_URL`. Point it at the production `vakalat_db` containing `website_feedback`, `email_verification_codes` and `email_verification_budget`. Set `SMTP_PORT=587` (default, mandatory STARTTLS) or `465` (implicit TLS). Both routes log only safe diagnostic fields (stage, provider code and status) to Vercel Runtime Logs, not credentials, message text, email addresses or codes. A `smtp.delivery` error with `EAUTH` / `535` indicates Gmail authentication failed; verify the sending account and its current Google App Password. `neon.query` with SQLSTATE `28P01` or `DATABASE_AUTH_FAILED` indicates database authentication failed. Copy the current connection string from the correct Neon branch, database and role. Do not reset a shared role password without updating every service using it. `42P01` indicates a missing table. Environment changes require a new Vercel deployment.

Run `npm run check:services` from `frontend` on a network that can reach Neon and Gmail SMTP to check the local `.env.local` credentials. It only checks table existence and SMTP authentication; it does not send mail or modify the database. Test production separately after deploying, since Vercel stores different environment variables.

Nodemailer sends six-digit codes over Gmail SMTP. Neon stores keyed hashes (never plaintext codes), separately for sign-up and reset, with ten-minute expiry, five check attempts, a 60-second resend cooldown, five sends per hour per recipient and purpose, and a project-wide budget of 200 sends per UTC day. Correct codes can be redeemed once. Review expired OTP records periodically as part of database maintenance. Gmail and hosting quotas apply independently.
