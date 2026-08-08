"use client";

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { sendOtp, signUpCustomer, verifyCustomerOtp } from "@/lib/services/auth";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user?: any) => void;
}

type AuthStep = "register" | "login" | "otp";

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const [step, setStep] = useState<AuthStep>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [otpCountdown, setOtpCountdown] = useState(0);

  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const emailRef = useRef<HTMLInputElement>(null);

  // Auto-focus email field when modal opens
  useEffect(() => {
    if (isOpen && step !== "otp") {
      setTimeout(() => emailRef.current?.focus(), 150);
    }
  }, [isOpen, step]);

  // OTP resend countdown timer
  useEffect(() => {
    if (otpCountdown <= 0) return;
    const t = setInterval(() => setOtpCountdown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [otpCountdown]);

  // Auto-focus first OTP box
  useEffect(() => {
    if (step === "otp") {
      setTimeout(() => otpRefs.current[0]?.focus(), 150);
    }
  }, [step]);

  const resetForm = useCallback(() => {
    setName("");
    setEmail("");
    setPhone("");
    setOtpDigits(["", "", "", "", "", ""]);
    setOtpCountdown(0);
    setStep("login");
  }, []);

  const handleClose = () => {
    resetForm();
    onClose();
  };

  if (!isOpen) return null;

  // ── OTP individual digit handling ──
  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...otpDigits];
    next[index] = value.slice(-1);
    setOtpDigits(next);

    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all 6 digits filled
    if (value && index === 5 && next.every((d) => d)) {
      handleVerifyOtp(undefined, next.join(""));
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setOtpDigits(next);
    if (pasted.length === 6) {
      handleVerifyOtp(undefined, pasted);
    } else {
      otpRefs.current[pasted.length]?.focus();
    }
  };

  // ── Register: collect info → send OTP ──
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      toast.error("Please provide your name and email.");
      return;
    }
    setBusy(true);
    const res = await signUpCustomer({ name, email, phone });
    setBusy(false);

    if (!res.success) {
      toast.error("Registration failed", { description: res.error });
      return;
    }

    toast.success("Code sent!", { description: "Check your email for the 6-digit OTP." });
    setOtpCountdown(60);
    setStep("otp");
  };

  // ── Login: email only → send OTP ──
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Please enter your email address.");
      return;
    }
    setBusy(true);
    const res = await sendOtp(email);
    setBusy(false);

    if (!res.success) {
      toast.error("Failed to send OTP", { description: res.error });
      return;
    }

    toast.success("OTP sent!", { description: "Enter the 6-digit code from your email." });
    setOtpCountdown(60);
    setStep("otp");
  };

  // ── OTP Verify ──
  const handleVerifyOtp = async (e?: React.FormEvent, code?: string) => {
    if (e) e.preventDefault();
    const finalCode = code || otpDigits.join("");
    if (finalCode.length !== 6) {
      toast.error("Please enter all 6 digits.");
      return;
    }
    setBusy(true);
    const res = await verifyCustomerOtp(email, finalCode);
    setBusy(false);

    if (!res.success) {
      toast.error("Verification failed", { description: res.error });
      setOtpDigits(["", "", "", "", "", ""]);
      otpRefs.current[0]?.focus();
      return;
    }

    toast.success("You're in! 🎉");
    resetForm();
    onSuccess(res.user);
  };

  // ── Resend OTP ──
  const handleResend = async () => {
    if (otpCountdown > 0) return;
    setBusy(true);
    await sendOtp(email);
    setBusy(false);
    setOtpCountdown(60);
    setOtpDigits(["", "", "", "", "", ""]);
    otpRefs.current[0]?.focus();
    toast.success("New code sent!", { description: "Check your email inbox." });
  };

  // ── Shared input class ──
  const inputWrapCls =
    "mt-1.5 flex items-center gap-2.5 rounded-2xl border border-border bg-card px-4 py-3 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && handleClose()}
    >
      <div
        className="relative w-full max-w-md rounded-t-[2rem] bg-card p-6 pb-8 shadow-2xl sm:rounded-[2rem] animate-[var(--animate-slide-up)]"
        style={{ animationDuration: "300ms" }}
      >
        {/* ── Close button ── */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-surface text-muted-foreground transition-colors hover:bg-surface-warm hover:text-foreground"
        >
          <X className="size-4" />
        </button>

        {/* ── Back button (OTP step) ── */}
        {step === "otp" && (
          <button
            type="button"
            onClick={() => { setStep("login"); setOtpDigits(["", "", "", "", "", ""]); }}
            className="absolute left-4 top-4 grid size-9 place-items-center rounded-full bg-surface text-muted-foreground transition-colors hover:bg-surface-warm hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
          </button>
        )}

        {/* ── Header ── */}
        <div className="text-center pt-2">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl gradient-warm text-xl text-primary-foreground shadow-warm">
            {step === "otp" ? <KeyRound className="size-6" /> : <Sparkles className="size-6" />}
          </div>
          <h2 className="mt-4 text-xl font-bold tracking-tight">
            {step === "register" && "Create your account"}
            {step === "login" && "Welcome back"}
            {step === "otp" && "Enter verification code"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
            {step === "otp" ? (
              <>
                We sent a 6-digit OTP to{" "}
                <span className="font-semibold text-foreground">{email}</span>
              </>
            ) : step === "register" ? (
              "Quick signup — we'll send a 6-digit code to verify your email."
            ) : (
              "Enter your email and we'll send a 6-digit OTP to sign you in."
            )}
          </p>
        </div>

        {/* ════════════════════════════════════════
             REGISTER FORM
            ════════════════════════════════════════ */}
        {step === "register" && (
          <form onSubmit={handleRegister} className="mt-6 space-y-3.5">
            {/* Name */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Full name</label>
              <div className={inputWrapCls}>
                <UserIcon className="size-4 shrink-0 text-muted-foreground" />
                <input
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Ananya Rao"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Email address</label>
              <div className={inputWrapCls}>
                <Mail className="size-4 shrink-0 text-muted-foreground" />
                <input
                  ref={emailRef}
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="ananya@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                />
              </div>
            </div>

            {/* Phone */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                Phone <span className="font-normal text-muted-foreground/60">(optional)</span>
              </label>
              <div className={inputWrapCls}>
                <Phone className="size-4 shrink-0 text-muted-foreground" />
                <input
                  type="tel"
                  autoComplete="tel"
                  placeholder="+91 98860 12345"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                />
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={busy}
              className="press mt-2 flex w-full items-center justify-center gap-2 rounded-full gradient-warm py-3.5 text-sm font-semibold text-primary-foreground shadow-warm transition-shadow hover:shadow-lg disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <>
                  Send OTP & create account
                  <ArrowRight className="size-4" />
                </>
              )}
            </button>

            <p className="pt-1 text-center text-xs text-muted-foreground">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => setStep("login")}
                className="font-semibold text-primary hover:underline"
              >
                Sign in
              </button>
            </p>
          </form>
        )}

        {/* ════════════════════════════════════════
             LOGIN FORM (email only → sends OTP)
            ════════════════════════════════════════ */}
        {step === "login" && (
          <form onSubmit={handleLogin} className="mt-6 space-y-3.5">
            {/* Email */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Email address</label>
              <div className={inputWrapCls}>
                <Mail className="size-4 shrink-0 text-muted-foreground" />
                <input
                  ref={emailRef}
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="ananya@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                />
              </div>
            </div>

            {/* Submit — sends OTP */}
            <button
              type="submit"
              disabled={busy}
              className="press mt-2 flex w-full items-center justify-center gap-2 rounded-full gradient-warm py-3.5 text-sm font-semibold text-primary-foreground shadow-warm transition-shadow hover:shadow-lg disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <>
                  Send OTP
                  <ArrowRight className="size-4" />
                </>
              )}
            </button>

            <p className="pt-1 text-center text-xs text-muted-foreground">
              New here?{" "}
              <button
                type="button"
                onClick={() => setStep("register")}
                className="font-semibold text-primary hover:underline"
              >
                Create account
              </button>
            </p>
          </form>
        )}

        {/* ════════════════════════════════════════
             OTP VERIFICATION (6-digit boxes)
            ════════════════════════════════════════ */}
        {step === "otp" && (
          <form onSubmit={(e) => handleVerifyOtp(e)} className="mt-6">
            {/* 6 individual digit boxes */}
            <div className="flex justify-center gap-2.5">
              {otpDigits.map((digit, i) => (
                <input
                  key={i}
                  ref={(el) => { otpRefs.current[i] = el; }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(i, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(i, e)}
                  onPaste={i === 0 ? handleOtpPaste : undefined}
                  className={`size-12 rounded-xl border-2 bg-surface text-center text-lg font-bold outline-none transition-all
                    ${digit ? "border-primary text-foreground" : "border-border text-muted-foreground"}
                    focus:border-primary focus:ring-2 focus:ring-primary/20`}
                />
              ))}
            </div>

            {/* Resend */}
            <div className="mt-5 text-center">
              {otpCountdown > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Resend code in <span className="font-semibold text-foreground">{otpCountdown}s</span>
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={busy}
                  className="text-xs font-semibold text-primary hover:underline disabled:opacity-50"
                >
                  Didn't receive a code? Resend
                </button>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={busy || otpDigits.join("").length !== 6}
              className="press mt-5 flex w-full items-center justify-center gap-2 rounded-full gradient-warm py-3.5 text-sm font-semibold text-primary-foreground shadow-warm transition-shadow hover:shadow-lg disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <>
                  Verify & continue
                  <CheckCircle2 className="size-4" />
                </>
              )}
            </button>

            {/* Security note */}
            <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-3.5" /> Secure OTP verification · Never shared
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
