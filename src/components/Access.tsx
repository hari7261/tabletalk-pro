"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-store";
import { signInCustomer } from "@/lib/services/auth";
import { db } from "@/lib/venue";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
  SheetDescription,
} from "@/components/ui/sheet";
import { PageLoader } from "@/components/ui/PageLoader";
import {
  ArrowRight,
  ChefHat,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Menu,
  ShieldCheck,
  Store,
} from "lucide-react";

type Branch = { id: string; name: string };
type AccessState = {
  uid: string;
  r: string;
  venues: Branch[];
  admin: boolean;
  kitchen: boolean;
  feedback: boolean;
  unavailable?: boolean;
};

const Staff = createContext<AccessState | null>(null);
export function useStaff() {
  const staff = useContext(Staff);
  if (!staff) throw Error("Staff access required");
  return { ...staff, name: staff.venues.find((v) => v.id === staff.r)?.name };
}

function Branches({ access }: { access: AccessState }) {
  if (!access.venues.length || (access.venues.length === 1 && access.r))
    return null;
  return (
    <label className="block text-sm font-semibold">
      Operating branch
      <select
        className="mt-2 block w-full rounded-xl border bg-background p-3"
        value={access.r}
        onChange={(e) => {
          sessionStorage.setItem("tt-staff:" + access.uid, e.target.value);
          location.reload();
        }}
      >
        <option value="" disabled>
          Choose a branch
        </option>
        {access.venues.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function StaffMenu() {
  const access = useStaff();
  const { logout } = useAuth();
  return (
    <Sheet>
      <SheetTrigger
        className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-foreground transition-colors hover:bg-muted"
        aria-label="Staff menu"
      >
        <Menu size={18} />
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto bg-background sm:max-w-md">
        <SheetTitle className="break-words pr-8">{access.name}</SheetTitle>
        <SheetDescription>Staff account</SheetDescription>
        <div className="mt-6 grid gap-6">
          <Branches access={access} />
          <button
            className="flex items-center gap-2 border-t py-4 text-sm font-semibold"
            onClick={logout}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function StaffLoginPage({ isKitchen }: { isKitchen: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await signInCustomer(email, password);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Sign-in failed. Check your email and password.",
      );
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div className="pointer-events-none absolute -top-40 left-1/2 size-[620px] -translate-x-1/2 rounded-full bg-surface-warm blur-3xl" />

      <div className="surface-card relative w-full max-w-4xl overflow-hidden rounded-[2rem] border border-border/70 shadow-[var(--shadow-lift)] md:grid md:grid-cols-12">
        {/* Left Brand Panel */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-primary via-[#d9322f] to-[#b71c1c] p-8 text-primary-foreground md:col-span-5 md:p-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold backdrop-blur-sm">
              {isKitchen ? <ChefHat className="size-4" /> : <Store className="size-4" />}
              {isKitchen ? "Kitchen Display System" : "Restaurant Admin Portal"}
            </div>
            <h1 className="mt-6 text-3xl font-bold tracking-tight">
              TableTalk Pro
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-white/85">
              {isKitchen
                ? "Live kitchen queue, real-time prep stages, and instant table notifications."
                : "Manage your menu stock, floor tables, UPI payments & UTRs, and live kitchen orders in one place."}
            </p>
          </div>

          <div className="mt-8 space-y-2.5 border-t border-white/20 pt-6 text-xs text-white/85">
            <p className="flex items-center gap-2">
              <ShieldCheck className="size-4 shrink-0" />
              Verified restaurant staff access only
            </p>
            <p className="text-white/70">
              Need help with your login? Contact your TableTalk platform administrator.
            </p>
          </div>
        </div>

        {/* Right Sign-in Form */}
        <div className="bg-card p-8 md:col-span-7 md:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            {isKitchen ? "Kitchen Sign In" : "Restaurant Owner & Manager"}
          </p>
          <h2 className="mt-2 text-2xl font-bold text-foreground">
            Welcome back
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Sign in with your restaurant staff email and password.
          </p>

          <form onSubmit={onSubmit} className="mt-7 space-y-4">
            <fieldset disabled={busy} className="space-y-4">
              <label className="block text-sm font-semibold text-foreground">
                Staff email
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="username"
                  placeholder="owner@restaurant.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 block w-full rounded-2xl border border-border bg-background px-4 py-3 text-base font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </label>

              <div>
                <label
                  htmlFor="staff-password"
                  className="block text-sm font-semibold text-foreground"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="staff-password"
                    required
                    name="password"
                    type={visible ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full rounded-2xl border border-border bg-background px-4 py-3 pr-12 text-base font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                  <button
                    type="button"
                    onClick={() => setVisible(!visible)}
                    aria-label={visible ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 px-4 text-muted-foreground hover:text-foreground"
                  >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="press flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-bold text-primary-foreground shadow-[var(--shadow-lift)] transition hover:bg-primary/95 disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Signing in…
                  </>
                ) : (
                  <>
                    Sign in to {isKitchen ? "Kitchen" : "Dashboard"}
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>
            </fieldset>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-border pt-5 text-xs text-muted-foreground">
            <a href="/" className="font-semibold text-primary hover:underline">
              ← Customer ordering portal
            </a>
            {!isKitchen ? (
              <a href="/kds" className="font-semibold hover:text-foreground">
                Open Kitchen Display →
              </a>
            ) : (
              <a href="/admin" className="font-semibold hover:text-foreground">
                Open Restaurant Admin →
              </a>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function Access({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const path = usePathname();
  const scope = path.startsWith("/kds")
    ? "kitchen"
    : path.startsWith("/admin/feedback")
      ? "feedback"
      : "admin";
  const [access, set] = useState<AccessState>();
  useEffect(() => {
    let live = true;
    if (!user) return;
    const uid = user.id;
    const key = "tt-staff:" + uid;
    let timer: ReturnType<typeof setTimeout>;
    let first = true;
    let selected = sessionStorage.getItem(key) || "";
    const refresh = async () => {
      try {
        const permissions = async (r: string) => {
          const { data, error } = await db.rpc("tt_permissions", {
            r: r || null,
          });
          if (error || !data) throw Error("Access unavailable");
          return data as AccessState;
        };
        let data = await permissions(selected);
        if (!live) return;
        const list = data.venues || [];
        if (!list.some((v) => v.id === selected)) {
          selected = first && list.length === 1 ? list[0].id : "";
          if (selected) data = await permissions(selected);
        }
        if (!live) return;
        first = false;
        const venues = data.venues || [];
        if (!venues.some((v) => v.id === selected)) selected = "";
        if (selected) sessionStorage.setItem(key, selected);
        else sessionStorage.removeItem(key);
        set({ ...data, venues, r: selected, uid });
      } catch {
        if (live)
          set({
            uid,
            r: "",
            venues: [],
            admin: false,
            kitchen: false,
            feedback: false,
            unavailable: true,
          });
      } finally {
        if (live) timer = setTimeout(refresh, 30000);
      }
    };
    refresh();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [user]);
  if (loading || (user && access?.uid !== user.id))
    return <PageLoader title="Checking staff access…" subtitle="Verifying your restaurant permissions" />;
  if (!user) return <StaffLoginPage isKitchen={path.startsWith("/kds")} />;
  if (access?.r && access[scope])
    return (
      <Staff.Provider key={access.uid + access.r} value={access}>
        {children}
      </Staff.Provider>
    );
  return (
    <main className="mx-auto grid min-h-[70vh] max-w-md content-center gap-5 p-8">
      <div className="surface-card grid gap-5 rounded-3xl p-6 shadow-[var(--shadow-lift)]">
        <h1 className="text-2xl font-bold">
          {access?.unavailable
            ? "Could not verify access"
            : access?.venues.length && !access.r
              ? "Choose a branch"
              : "Access unavailable"}
        </h1>
        {access && <Branches access={access} />}
        {access?.r && access.admin && (
          <a href="/admin" className="font-semibold text-primary underline">
            Restaurant dashboard
          </a>
        )}
        {access?.r && access.kitchen && (
          <a href="/kds" className="font-semibold text-primary underline">
            Kitchen display
          </a>
        )}
        {access?.unavailable && (
          <button
            onClick={() => location.reload()}
            className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            Try again
          </button>
        )}
        <button className="justify-self-start text-sm font-semibold text-muted-foreground hover:text-foreground" onClick={logout}>
          Sign out
        </button>
      </div>
    </main>
  );
}
