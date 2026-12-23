"use client";
import { LogOut, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Gate, useSession, Status, useTask } from "@/components/session";
import { PageTitle } from "@/components/navigation";
import { api } from "@/lib/api";
import { GoogleButton } from "@/components/google-button";
import { History } from "@/components/history";
import "./account.css";
import { Button } from "@/components/ui/button";
function Profile() {
  const { profile, refresh } = useSession();
  const [plan, set] = useState("monthly");
  const task = useTask();
  if (!profile?.user) return null;
  const { user, access } = profile;
  const expiry = profile.expires_at || user.subscription_expires_at;
  return (
    <div className="account-view">
      <section className="account-summary">
        <div className="account-identity">
          <span aria-hidden="true">
            {user.full_name
              ?.trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((word) => word[0])
              .join("")
              .toUpperCase() || user.email[0].toUpperCase()}
          </span>
          <div>
            <h2>{user.full_name || "Your profile"}</h2>
            <p>{user.email}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={!!task.busy}
            onClick={() =>
              task.run(
                "Signing out",
                (s) => api("auth/logout", {}, s),
                () => {
                  if ("BroadcastChannel" in window)
                    new BroadcastChannel("vakalat-signout").postMessage(
                      "clear",
                    );
                  window.location.replace("/");
                },
              )
            }
          >
            <LogOut />
            Sign out
          </Button>
        </div>
        <div className="account-access">
          <div>
            <h3>Google sign-in</h3>
            <p>
              {user.google_linked
                ? "Google account linked."
                : "Link the Google account that uses your Vakalat email."}
            </p>
          </div>
          {!user.google_linked && (
            <GoogleButton
              mode="link"
              next="/app/account"
              disabled={!!task.busy}
            />
          )}
        </div>
        <div className="account-access">
          <div>
            <h3>Study access</h3>
            <p>
              {access
                ? "Active · " + (profile.plan || "Tutor access")
                : profile.notice || "Access required"}
            </p>
            {expiry && (
              <p>
                Plan expiry ·{" "}
                {new Date(expiry).toLocaleDateString("en-IN", {
                  dateStyle: "long",
                })}
              </p>
            )}
            {!access && (
              <p>
                Online billing is unavailable. Contact your account
                administrator for access or renewal.
              </p>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={!!task.busy}
            onClick={() => task.run("Checking access", refresh, () => {})}
          >
            <RefreshCw />
            Refresh access
          </Button>
        </div>
        {!access && profile.activation && (
          <div className="flow">
            <h3>Local testing</h3>
            <p>
              Activate study access on this development server. No payment is
              taken.
            </p>
            <div className="row">
              <select
                aria-label="Test plan"
                value={plan}
                onChange={(e) => set(e.target.value)}
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
              <Button
                disabled={!!task.busy}
                onClick={() =>
                  task.run(
                    "Activating",
                    async (s) => {
                      await api("auth/subscribe", { plan }, s);
                      await refresh();
                    },
                    () => {},
                  )
                }
              >
                Activate test access
              </Button>
            </div>
          </div>
        )}
        <Status task={task} />
      </section>
      <History view="searches" />
    </div>
  );
}
export default function Account() {
  return (
    <>
      <PageTitle
        title="Account"
        desc="Your profile, study access and recent searches."
      />
      <Gate account>
        <Profile />
      </Gate>
    </>
  );
}
