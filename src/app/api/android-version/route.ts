export const dynamic = "force-dynamic";

// Advance each edition only after its signed APK is available.
export function GET() {
  return Response.json({
    standard: { code: 16, name: "0.4.2" },
    preview: { code: 13, name: "0.3.0" },
  }, { headers: { "Cache-Control": "no-store" } });
}

