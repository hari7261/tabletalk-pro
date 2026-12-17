import { cookies } from "next/headers";
export const key = "tt-console";
export async function call(path: string, body: unknown, token?: string) {
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const response = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + path, {
    method: "POST",
    cache: "no-store",
    headers: {
      apikey: anon,
      Authorization: "Bearer " + (token || anon),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.message || "Access unavailable");
  return data;
}
export async function dashboard(section: string, id?: string) {
  const token = cookies().get(key)?.value;
  if (!token) return null;
  try {
    return await call(
      "/rest/v1/rpc/tt_workspace",
      { section, location_id: id ?? null },
      token,
    );
  } catch (err) {
    if (
      err instanceof Error &&
      /JWT|Platform access required/i.test(err.message)
    )
      return null;
    if (err instanceof Error && err.message === "Access denied")
      return { owner: false, rights: [] };
    throw err;
  }
}
