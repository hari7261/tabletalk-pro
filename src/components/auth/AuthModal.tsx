"use client";

import { createPortal } from "react-dom";
import { useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, X } from "lucide-react";
import { signInCustomer, signUpCustomer } from "@/lib/services/auth";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
}

const field = "mt-1.5 block w-full rounded-2xl border border-border bg-card px-4 py-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export function AuthModal(props: AuthModalProps) {
  // Unmount on close so credentials never persist between openings.
  return props.isOpen && typeof document !== "undefined" ? createPortal(<PasswordForm {...props} />, document.body) : null;
}

function PasswordForm({ onClose, onSuccess }: AuthModalProps) {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function switchMode(next: boolean) {
    setRegister(next);
    setVisible(false);
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const input = new FormData(event.currentTarget);
    const password = String(input.get("password") || "");
    setError("");
    setNotice("");
    if (register && password !== input.get("confirm")) {
      setError("The passwords don’t match.");
      return;
    }
    setBusy(true);
    try {
      const user = register
        ? await signUpCustomer({
            name: String(input.get("name") || ""),
            phone: String(input.get("phone") || ""),
            email, password,
          })
        : await signInCustomer(email, password);
      if (!user) {
        switchMode(false);
        setNotice("Check your inbox for an account confirmation link, then sign in with your password.");
        return;
      }
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to connect. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={e => { if (!busy && e.target === e.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="auth-title"
        className="relative max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-[2rem] bg-card p-6 shadow-2xl sm:rounded-[2rem]">
        <button type="button" aria-label="Close" disabled={busy} onClick={onClose}
          className="absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-surface">
          <X className="size-4" />
        </button>
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><KeyRound /></div>
        <h2 id="auth-title" className="mt-3 text-center text-2xl font-bold">{register ? "Create your account" : "Welcome back"}</h2>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          {register ? "Use your email and choose a password." : "Sign in with your email and password."}
        </p>
        <form key={register ? "register" : "login"} onSubmit={submit} className="mt-5">
          <fieldset className="space-y-3 text-sm font-medium" disabled={busy}>
            {register && <label className="block">Full name<input required autoComplete="name" name="name" maxLength={100} className={field} /></label>}
            <label className="block">Email address
              <input required name="email" type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} className={field}/>
            </label>
            {register && <label className="block">Phone (optional)<input type="tel" name="phone" autoComplete="tel" maxLength={24} className={field}/></label>}
            <div>
              <label htmlFor="account-password">Password</label>
              <div className="relative">
                <input id="account-password" required name="password" type={visible?"text":"password"}
                  autoComplete={register?"new-password":"current-password"} minLength={register?8:undefined}
                  placeholder={register?"At least 8 characters":undefined} className={field+" pr-12"}/>
                <button type="button" className="absolute inset-y-0 right-0 px-4" aria-label={visible?"Hide password":"Show password"} onClick={()=>setVisible(!visible)}>
                  {visible?<EyeOff size={18}/>:<Eye size={18}/>}
                </button>
              </div>
            </div>
            {register && <label className="block">Confirm password<input required name="confirm" type="password" autoComplete="new-password" className={field}/></label>}
            {error && <p role="alert" className="text-destructive">{error}</p>}
            {notice && <p role="status">{notice}</p>}
            <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 font-bold text-primary-foreground disabled:opacity-60">
              {busy?<Loader2 className="animate-spin"/>:<>{register?"Create account":"Sign in"}<ArrowRight size={17}/></>}
            </button>
            <p className="text-center text-muted-foreground">
              {register?"Already have an account? ":"New to TableTalk? "}
              <button className="font-semibold text-primary" type="button" onClick={()=>switchMode(!register)}>{register?"Sign in":"Register"}</button>
            </p>
          </fieldset>
        </form>
      </section>
    </div>
  );
}
