"use client";
import { useState } from "react";
import { Entrance, Brand, Dish } from "../elements";
import { request } from "../request";
export default function Login() {
  const [error, set] = useState(""),
    [busy, wait] = useState(false);
  return (
    <main className="login">
      <Entrance>
        <div className="signin">
          <div className="poster">
            <Dish />
            <strong>TableTalk Pro</strong>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              wait(true);
              try {
                await request(
                  "login",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
                location.replace("/platform");
              } catch {
                set("Sign-in failed. Check your password and platform access.");
                wait(false);
              }
            }}
          >
            <Brand />
            <h1>Platform sign in</h1>
            <label>
              Email
              <input
                name="email"
                autoComplete="username"
                type="email"
                required
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>{busy ? "Checking…" : "Sign in"}</button>
          </form>
        </div>
      </Entrance>
    </main>
  );
}
