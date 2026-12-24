"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

// Same-site paths only, so ?next= cannot send the user elsewhere
function nextPath() {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && new URL(next, window.location.origin).origin === window.location.origin ? next : "/dashboard";
}

export default function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"renter" | "agent">("renter");
  const [whatsapp, setWhatsapp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const signup = mode === "signup";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(""); setMessage("");
    const { data, error: err } = signup
      ? await supabase.auth.signUp({ email, password, options: { data: { full_name: name, role, whatsapp: role === "agent" ? whatsapp : "" } } })
      : await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (err) return setError(err.message);
    // With "Confirm email" on, sign-up returns a user but no session
    if (!data.session) return setMessage(`Check your email. We sent a link to ${email} to finish signing up.`);
    window.location.href = nextPath();
  }

  async function forgotPassword() {
    setMessage("");
    if (!email) return setError("Enter your email first.");
    setLoading(true); setError("");
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback` });
    setLoading(false);
    if (err) setError(err.message);
    // Same words whether or not the account exists
    else setMessage("If that email has an account, we sent a link to reset the password.");
  }

  function swap() {
    setMode(signup ? "signin" : "signup");
    setError(""); setMessage("");
  }

  return (
    <main className="flex flex-1 items-center justify-center px-5 py-8">
      <div className="card rise w-full max-w-md p-6 sm:p-8">
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <p className="mb-6 mt-2 text-soft">{signup ? "Save searches, shortlist homes, or list a property." : "Sign in to contact owners and manage your homes."}</p>

        {error && <p role="alert" className="note mb-4 text-danger">{error}</p>}
        {message && <p role="status" className="note mb-4">{message}</p>}

        <form onSubmit={submit} className="flex flex-col gap-4">
          {signup && (
            <label className="block">
              <span className="label">Full name</span>
              <input type="text" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="input" />
            </label>
          )}
          <label className="block">
            <span className="label">Email</span>
            <input type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
          </label>
          <label className="block">
            <span className="label">Password</span>
            <input type="password" required minLength={signup ? 6 : undefined} autoComplete={signup ? "new-password" : "current-password"} placeholder={signup ? "At least 6 characters" : ""} value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
          </label>
          {signup && (
            <div>
              <span className="label">I am</span>
              <div className="seg" role="group" aria-label="I am">
                <button type="button" aria-pressed={role === "renter"} onClick={() => setRole("renter")}>Looking for a home</button>
                <button type="button" aria-pressed={role === "agent"} onClick={() => setRole("agent")}>An agent</button>
              </div>
            </div>
          )}
          {signup && role === "agent" && (
            <label className="block">
              <span className="label">WhatsApp number</span>
              <input type="tel" required pattern="[0-9]{10}" placeholder="10-digit mobile" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="input" />
            </label>
          )}
          <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
            {loading ? "Please wait..." : signup ? "Create account" : "Sign in"}
          </button>
        </form>

        {!signup && <button type="button" onClick={forgotPassword} disabled={loading} className="text-link mt-2 text-sm">Forgot password?</button>}

        <div className="mt-4 flex items-center justify-center gap-2 border-t border-line pt-3 text-sm text-soft">
          {signup ? "Already have an account?" : "No account yet?"}
          <button type="button" onClick={swap} className="text-link">{signup ? "Log in" : "Sign up"}</button>
        </div>
      </div>
    </main>
  );
}
