"use client";

import { createPortal } from "react-dom";
import { useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, Mail, X } from "lucide-react";
import {
  sendCustomerEmailOtp,
  signInCustomer,
  verifyCustomerEmailOtp,
} from "@/lib/services/auth";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
  mode?: "customer" | "staff";
}

const field =
  "mt-1.5 block w-full rounded-2xl border border-border bg-card px-4 py-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export function AuthModal(props: AuthModalProps) {
  // Unmount on close so credentials never persist between openings.
  if (!props.isOpen || typeof document === "undefined") return null;
  return createPortal(
    props.mode === "staff" ? (
      <StaffPasswordForm {...props} />
    ) : (
      <CustomerOtpForm {...props} />
    ),
    document.body,
  );
}

function CustomerOtpForm({ onClose, onSuccess }: AuthModalProps) {
  const [step, setStep] = useState<"email" | "otp">("email");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleSendOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await sendCustomerEmailOtp({ name, email });
      setStep("otp");
      setOtp("");
      setNotice(`We sent a verification code to ${email.trim().toLowerCase()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send verification code. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const user = await verifyCustomerEmailOtp({ name, email, token: otp });
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or expired code. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await sendCustomerEmailOtp({ name, email });
      setNotice("A fresh verification code has been sent to your email.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend code. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (!busy && e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        className="relative max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-[2rem] bg-card p-6 shadow-2xl sm:rounded-[2rem]"
      >
        <button
          type="button"
          aria-label="Close"
          disabled={busy}
          onClick={onClose}
          className="absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-surface"
        >
          <X className="size-4" />
        </button>

        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Mail />
        </div>
        <h2 id="auth-title" className="mt-3 text-center text-2xl font-bold">
          {step === "email" ? "Verify your email" : "Enter OTP code"}
        </h2>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          {step === "email"
            ? "Just enter your name and email. We'll send a one-time code — no password needed."
            : `Enter the code sent to ${email.trim().toLowerCase()}`}
        </p>

        {step === "email" ? (
          <form onSubmit={handleSendOtp} className="mt-5">
            <fieldset className="space-y-3 text-sm font-medium" disabled={busy}>
              <label className="block">
                Your name
                <input
                  required
                  name="name"
                  autoComplete="name"
                  maxLength={100}
                  placeholder="e.g. Rahul Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={field}
                />
              </label>
              <label className="block">
                Email address
                <input
                  required
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={field}
                />
              </label>
              {error && (
                <p role="alert" className="text-destructive">
                  {error}
                </p>
              )}
              {notice && (
                <p role="status" className="text-muted-foreground">
                  {notice}
                </p>
              )}
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 font-bold text-primary-foreground disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <>
                    Send OTP <ArrowRight size={17} />
                  </>
                )}
              </button>
            </fieldset>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-5">
            <fieldset className="space-y-3 text-sm font-medium" disabled={busy}>
              <label className="block">
                One-time password (OTP)
                <input
                  required
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className={field + " text-center text-lg font-bold tracking-[0.25em]"}
                />
              </label>
              {error && (
                <p role="alert" className="text-destructive">
                  {error}
                </p>
              )}
              {notice && (
                <p role="status" className="text-muted-foreground">
                  {notice}
                </p>
              )}
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 font-bold text-primary-foreground disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <>
                    Verify &amp; Continue <ArrowRight size={17} />
                  </>
                )}
              </button>
              <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setError("");
                    setNotice("");
                  }}
                  className="font-semibold text-primary"
                >
                  Change email
                </button>
                <button type="button" onClick={handleResend} className="font-semibold text-primary">
                  Resend OTP
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </section>
    </div>
  );
}

function StaffPasswordForm({ onClose, onSuccess }: AuthModalProps) {
  const [email, setEmail] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const input = new FormData(event.currentTarget);
    const password = String(input.get("password") || "");
    setError("");
    setBusy(true);
    try {
      const user = await signInCustomer(email, password);
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to connect. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (!busy && e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        className="relative max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-[2rem] bg-card p-6 shadow-2xl sm:rounded-[2rem]"
      >
        <button
          type="button"
          aria-label="Close"
          disabled={busy}
          onClick={onClose}
          className="absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-surface"
        >
          <X className="size-4" />
        </button>
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
          <KeyRound />
        </div>
        <h2 id="auth-title" className="mt-3 text-center text-2xl font-bold">
          Staff sign in
        </h2>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          Sign in with your restaurant staff email and password.
        </p>
        <form onSubmit={submit} className="mt-5">
          <fieldset className="space-y-3 text-sm font-medium" disabled={busy}>
            <label className="block">
              Email address
              <input
                required
                name="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={field}
              />
            </label>
            <div>
              <label htmlFor="account-password">Password</label>
              <div className="relative">
                <input
                  id="account-password"
                  required
                  name="password"
                  type={visible ? "text" : "password"}
                  autoComplete="current-password"
                  className={field + " pr-12"}
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 px-4"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 font-bold text-primary-foreground disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="animate-spin" />
              ) : (
                <>
                  Sign in <ArrowRight size={17} />
                </>
              )}
            </button>
          </fieldset>
        </form>
      </section>
    </div>
  );
}
