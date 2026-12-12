import { useEffect, useRef, useState } from "react";
import anime from "animejs";
import {
  signInWithGoogle,
  signInWithPasscode,
  usesSupabaseAuth,
} from "../auth/authProvider.js";

export default function PasswordGate({
  onUnlock,
  initialError,
  isCheckingSession,
}) {
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError || "");
  const [isChecking, setIsChecking] = useState(false);
  const panelRef = useRef(null);
  const isSupabaseMode = usesSupabaseAuth();

  useEffect(() => {
    setErrorMessage(initialError || "");
  }, [initialError]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return undefined;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timeline = anime.timeline({ easing: "easeOutQuad" });
    timeline
      .add({
        targets: panel,
        opacity: [0, 1],
        translateY: [22, 0],
        scale: [0.98, 1],
        duration: reducedMotion ? 0 : 820,
      })
      .add(
        {
          targets: panel.querySelector(".gate-orbit"),
          rotate: [-14, 0],
          scale: [0.88, 1],
          duration: reducedMotion ? 0 : 760,
        },
        "-=560",
      )
      .add(
        {
          targets: panel.querySelectorAll("h1, .gate-copy, .gate-form"),
          opacity: [0, 1],
          translateY: [12, 0],
          delay: anime.stagger(90),
          duration: reducedMotion ? 0 : 620,
        },
        "-=620",
      );

    return () => timeline.pause();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isChecking || isCheckingSession) return;

    setErrorMessage("");
    setIsChecking(true);

    try {
      if (isSupabaseMode) {
        await signInWithGoogle();
      } else {
        const content = await signInWithPasscode(passcode);
        onUnlock(content);
      }
    } catch (error) {
      setErrorMessage(error.message);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        anime({
          targets: ".gate-panel",
          translateX: [-5, 5, -3, 3, 0],
          duration: 320,
          easing: "easeOutQuad",
        });
      }
    } finally {
      setIsChecking(false);
    }
  }

  return (
    <main className="gate-screen">
      <section className="gate-panel" ref={panelRef} aria-labelledby="gate-title">
        <div className="gate-orbit" aria-hidden="true">
          <svg viewBox="0 0 64 64" fill="none">
            <path
              d="M20 28v-7a12 12 0 0 1 24 0v7M16 28h32v25H16z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="39" r="3" fill="currentColor" />
            <path d="M32 42v5" stroke="currentColor" strokeWidth="2" />
          </svg>
        </div>

        <h1 id="gate-title">A surprise is waiting.</h1>
        <p className="gate-copy">
          {isSupabaseMode
            ? "Sign in with the invited Google account to open it."
            : "Enter the passcode to open it."}
        </p>

        <form className="gate-form" onSubmit={handleSubmit}>
          {!isSupabaseMode && (
            <>
              <label className="sr-only" htmlFor="passcode">
                Passcode
              </label>
              <div className="passcode-field">
                <input
                  id="passcode"
                  type={showPasscode ? "text" : "password"}
                  value={passcode}
                  onChange={(event) => setPasscode(event.target.value)}
                  placeholder="Passcode"
                  autoComplete="current-password"
                  enterKeyHint="go"
                  aria-describedby="passcode-feedback"
                  aria-invalid={Boolean(errorMessage)}
                  disabled={isCheckingSession || isChecking}
                  required
                />
                <button
                  className="show-passcode"
                  type="button"
                  onClick={() => setShowPasscode((visible) => !visible)}
                  aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
                  disabled={isCheckingSession || isChecking}
                >
                  {showPasscode ? "Hide" : "Show"}
                </button>
              </div>
            </>
          )}
          <p
            className={`form-feedback ${errorMessage ? "form-feedback--error" : ""}`}
            id="passcode-feedback"
            role="alert"
            aria-live="polite"
          >
            {errorMessage}
          </p>
          <button
            className="primary-button gate-submit"
            type="submit"
            disabled={isCheckingSession || isChecking}
          >
            {isCheckingSession
              ? "Checking session…"
              : isChecking
                ? isSupabaseMode
                  ? "Opening Google sign-in…"
                  : "Unlocking…"
                : isSupabaseMode
                  ? "Continue with Google"
                  : "Unlock surprise"}
            <span aria-hidden="true">↗</span>
          </button>
        </form>
      </section>
    </main>
  );
}
