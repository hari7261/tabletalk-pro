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
export async function session() {
  const token = cookies().get(key)?.value;
  if (!token) return null;
  try {
    return await call("/rest/v1/rpc/tt_console", { op: "session" }, token);
  } catch {
    return null;
  }
}
