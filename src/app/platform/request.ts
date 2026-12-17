export async function request(op: string, payload: object = {}) {
  const res = await fetch("/platform/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, payload }),
  });
  if (res.status === 401 && op !== "login") location.replace("/platform/login");
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Request failed");
  return data;
}
