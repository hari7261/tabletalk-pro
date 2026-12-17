"use client";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-store";
import { AuthModal } from "@/components/auth/AuthModal";
import { db, venue, selectVenue } from "@/lib/venue";

export default function Access({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const path = usePathname();
  const scope = path.startsWith("/platform")
    ? "platform"
    : path.startsWith("/kds")
      ? "kitchen"
      : path.startsWith("/admin/feedback")
        ? "feedback"
        : "admin";
  const [access, set] = useState<any>();
  const [open, show] = useState(false);
  useEffect(() => {
    let live = true;
    if (!user) return;
    const refresh = async () => {
      const r = await venue().catch(() => null);
      const { data } = await db.rpc("tt_permissions", { r });
      if (live) set({ ...data, r, uid: user.id });
    };
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [user]);
  if (loading || (user && access?.uid !== user.id)) return <p className="p-8">Checking access…</p>;
  if (!user)
    return (
      <main className="mx-auto max-w-md p-8">
        <h1 className="text-2xl font-bold">{scope === "platform" ? "Super Admin sign in" : "Staff access"}</h1>
        <button
          className="mt-6 rounded-full bg-primary p-3 text-primary-foreground"
          onClick={() => show(true)}
        >
          Sign in to TableTalk
        </button>
        <AuthModal isOpen={open} onClose={() => show(false)} onSuccess={() => show(false)} />
      </main>
    );
  return (
    <>
      <nav className="flex flex-wrap items-center gap-4 border-b bg-card px-5 py-3 text-sm">
        <a href="/">TableTalk</a>
        {access.platform && <a href="/platform">Platform</a>}
        {access.admin && <a href="/admin">Restaurant</a>}
        {access.kitchen && <a href="/kds">Kitchen</a>}
        <select
          className="max-w-full rounded-lg border bg-card p-2"
          aria-label="Operating branch"
          value={access.r || ""}
          onChange={(e) => {
            selectVenue(e.target.value);
            location.reload();
          }}
        >
          <option value="" disabled>
            Choose a branch
          </option>
          {access.venues?.map((v: any) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <button className="ml-auto" onClick={logout}>
          Sign out
        </button>
      </nav>
      {access[scope] ? (
        children
      ) : (
        <main className="p-8">
          Access unavailable. Choose an authorized branch or contact the platform administrator.
        </main>
      )}
    </>
  );
}
