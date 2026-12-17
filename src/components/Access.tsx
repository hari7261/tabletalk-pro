"use client";
import StaffInbox from "./StaffInbox";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-store";
import { AuthModal } from "@/components/auth/AuthModal";
import { db } from "@/lib/venue";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
  SheetDescription,
} from "@/components/ui/sheet";
import { Menu, LogOut } from "lucide-react";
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
        className="inline-flex size-10 items-center justify-center rounded-full border bg-card"
        aria-label="Staff menu"
      >
        <Menu size={18} />
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto bg-background sm:max-w-md">
        <SheetTitle className="break-words pr-8">{access.name}</SheetTitle>
        <SheetDescription>Staff account</SheetDescription>
        <div className="mt-6 grid gap-6">
          <Branches access={access} />
          {access.admin && <StaffInbox key={access.r} r={access.r} />}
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

export default function Access({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const path = usePathname();
  const scope = path.startsWith("/kds")
    ? "kitchen"
    : path.startsWith("/admin/feedback")
      ? "feedback"
      : "admin";
  const [access, set] = useState<AccessState>();
  const [open, show] = useState(false);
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
    return <p className="p-8">Checking access…</p>;
  if (!user)
    return (
      <main className="mx-auto max-w-md p-8">
        <h1 className="text-2xl font-bold">Staff access</h1>
        <button
          className="mt-6 rounded-full bg-primary p-3 text-primary-foreground"
          onClick={() => show(true)}
        >
          Sign in to TableTalk
        </button>
        <AuthModal
          isOpen={open}
          onClose={() => show(false)}
          onSuccess={() => show(false)}
        />
      </main>
    );
  if (access?.r && access[scope])
    return (
      <Staff.Provider key={access.uid + access.r} value={access}>
        {children}
      </Staff.Provider>
    );
  return (
    <main className="mx-auto grid max-w-md gap-5 p-8">
      <h1 className="text-2xl font-bold">
        {access?.unavailable
          ? "Could not verify access"
          : access?.venues.length && !access.r
            ? "Choose a branch"
            : "Access unavailable"}
      </h1>
      {access && <Branches access={access} />}
      {access?.r && access.admin && <a href="/admin">Restaurant dashboard</a>}
      {access?.r && access.kitchen && <a href="/kds">Kitchen display</a>}
      {access?.unavailable && (
        <button onClick={() => location.reload()}>Try again</button>
      )}
      <button className="justify-self-start font-semibold" onClick={logout}>
        Sign out
      </button>
    </main>
  );
}
