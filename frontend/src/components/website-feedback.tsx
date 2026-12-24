"use client";

import { useRef, useState } from "react";
import { ArrowRight, CircleCheck, Star } from "lucide-react";
import { Button } from "./ui/button";

export function Feedback() {
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"ready" | "sending" | "sent">("ready");
  const [error, setError] = useState("");
  const id = useRef("");
  const busy = status === "sending";
  function edit() {
    id.current = "";
    setError("");
  }
  return (
    <section
      className="section feedback"
      id="feedback"
      aria-labelledby="feedback-title"
    >
      <div>
        <h2 id="feedback-title">
          Share your <em>feedback</em>
        </h2>
        <p>
          What helped you understand the law? Tell us what worked, what felt
          confusing, or what you’d like to see next.
        </p>
      </div>
      {status === "sent" ? (
        <div role="status" className="feedback-sent">
          <CircleCheck size={30} />
          <h3>Thanks for your feedback.</h3>
          <p>Your response has been saved.</p>
          <Button
            variant="link"
            onClick={() => {
              edit();
              setStatus("ready");
            }}
          >
            Share another comment
          </Button>
        </div>
      ) : (
        <form
          method="post"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            if (!message.trim()) {
              setError("Please write a comment before sending.");
              return;
            }
            setStatus("sending");
            setError("");
            try {
              id.current ||= crypto.randomUUID();
              const response = await fetch("/api/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  id: id.current,
                  rating: rating || null,
                  message,
                }),
              });
              const result = await response.json();
              if (!response.ok || !result.ok) throw new Error();
              setMessage("");
              setRating(0);
              setStatus("sent");
            } catch {
              setError(
                "We couldn’t save your feedback. Your comment is still here. Please try again.",
              );
              setStatus("ready");
            }
          }}
        >
          <fieldset disabled={busy}>
            <legend>How was your experience?</legend>
            <div className="feedback-stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-label={n === 1 ? "1 star" : n + " stars"}
                  aria-pressed={rating === n}
                  onClick={() => {
                    edit();
                    setRating(rating === n ? 0 : n);
                  }}
                >
                  <Star
                    size={25}
                    fill={rating >= n ? "currentColor" : "none"}
                  />
                </button>
              ))}
              <span aria-live="polite">
                {["", "Poor", "Fair", "Good", "Very good", "Excellent"][rating]}
              </span>
            </div>
            <label htmlFor="feedback-message">Your feedback</label>
            <div className="incident-box feedback-input">
              <textarea
                id="feedback-message"
                required
                rows={4}
                value={message}
                onChange={(e) => {
                  edit();
                  setMessage(e.target.value);
                }}
                placeholder="What could we improve?"
                aria-describedby="feedback-note"
              />
            </div>
            <div id="feedback-note">
              <small>
                Leave out personal details and confidential case information.
              </small>
            </div>
            {error && <p role="alert">{error}</p>}
            <Button type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send feedback"} <ArrowRight />
            </Button>
          </fieldset>
        </form>
      )}
    </section>
  );
}
