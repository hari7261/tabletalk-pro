export const dynamic = "force-dynamic";

// Advance each edition only after its signed APK is available.
export function GET() {
  return Response.json({
    standard: { code: 12, name: "0.2.9" },
    preview: { code: 12, name: "0.2.9" },
  }, { headers: { "Cache-Control": "no-store" } });
}
