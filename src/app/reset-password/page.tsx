"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
export default function ResetPassword() {
  const [email, show] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [done, finish] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const hash = new URLSearchParams(location.hash.slice(1));
    history.replaceState(history.state, "", location.pathname);
    const token = hash.get("access_token"),
      refresh = hash.get("refresh_token");
    const invalid = () =>
      fail("This link is invalid or expired. Request a new link.");
    if (hash.get("type") !== "recovery" || !token || !refresh) {
      invalid();
      return;
    }
    supabase.auth
      .setSession({ access_token: token, refresh_token: refresh })
      .then(({ data, error }) => {
        if (error || !data.user?.email) invalid();
        else show(data.user.email);
      })
      .catch(invalid);
  }, []);
  return (
    <main className="mx-auto max-w-md p-6 sm:pt-24">
      <h1 className="text-2xl font-bold">Reset your password</h1>
      {done ? (
        <p className="mt-6">
          Password updated.{" "}
          <a className="underline" href="/admin">
            Go to restaurant sign-in
          </a>
        </p>
      ) : email ? (
        <form
          className="mt-6 grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget),
              password = String(fields.get("password"));
            if (password !== fields.get("confirm"))
              return fail("Passwords do not match.");
            fail("");
            wait(true);
            try {
              const { error } = await supabase.auth.updateUser({ password });
              if (error) return fail(error.message);
              finish(true);
              await supabase.auth.signOut();
            } catch {
              fail("Could not complete the request. Try again.");
            } finally {
              wait(false);
            }
          }}
        >
          <p>Changing the password for {email}</p>
          {["password", "confirm"].map((name) => (
            <label key={name}>
              {name === "password" ? "New password" : "Confirm new password"}
              <input
                className="mt-1 block w-full rounded-xl border p-3"
                required
                minLength={12}
                type="password"
                name={name}
                autoComplete="new-password"
              />
            </label>
          ))}
          <p className="text-sm">Use at least 12 characters.</p>
          <button
            className="rounded-xl bg-primary p-3 font-semibold text-primary-foreground"
            disabled={busy}
          >
            Save password
          </button>
        </form>
      ) : (
        !error && <p role="status">Checking link…</p>
      )}
      {error && (
        <p role="alert" className="mt-4">
          {error}
        </p>
      )}
    </main>
  );
}
