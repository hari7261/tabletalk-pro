// Only inspect session data returned directly by Supabase after OTP verification.
// No roles, user IDs or access tokens are accepted from the request body here.
type Verified = {
  user: { id: string; email?: string; role?: string };
  access_token: string;
};
export function inspectCustomerSession(
  session: Verified,
  id: string,
  email: string,
) {
  if (
    !id ||
    !email ||
    session.user.id !== id ||
    session.user.email?.trim().toLowerCase() !== email
  )
    return "reject";
  try {
    const payload = JSON.parse(
      Buffer.from(session.access_token.split(".")[1], "base64url").toString(
        "utf8",
      ),
    );
    if (payload.sub !== id) return "reject";
    if (payload.role === "authenticated") return "ready";
    if (payload.role === "user" && session.user.role === "user")
      return "legacy";
  } catch {
    return "reject";
  }
  return "reject";
}

export function missingCustomerRole(
  error: { message: string; code: string } | null,
) {
  return (
    error?.code === "42704" &&
    /^role "user" does not exist$/i.test(error.message.trim())
  );
}
