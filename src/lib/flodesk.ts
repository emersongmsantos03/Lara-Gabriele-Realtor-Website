import "server-only";

// Adds newsletter signups to Flodesk (https://developers.flodesk.com).
// Optional: without FLODESK_API_KEY the signup still reaches Lara as a lead
// email and she adds the address by hand.
//   FLODESK_API_KEY       Flodesk → Account settings → Integrations → API keys
//   FLODESK_SEGMENT_IDS   comma-separated segment ids to put subscribers in
//   FLODESK_DOUBLE_OPTIN  "true" to send Flodesk's confirmation email first

const API = "https://api.flodesk.com/v1";

export const flodeskConfigured = () => Boolean(process.env.FLODESK_API_KEY);

/** true when the address is now in Flodesk. Never throws. */
export async function addFlodeskSubscriber(email: string): Promise<boolean> {
  const key = process.env.FLODESK_API_KEY;
  if (!key) return false;
  const headers = {
    Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}`,
    "Content-Type": "application/json",
    "User-Agent": "Pacific Friendly Realty website",
  };
  const segmentIds = (process.env.FLODESK_SEGMENT_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  try {
    const res = await fetch(`${API}/subscribers`, {
      method: "POST",
      headers,
      body: JSON.stringify({ email, double_optin: process.env.FLODESK_DOUBLE_OPTIN === "true" }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error("Flodesk subscriber error:", res.status, await res.text().catch(() => ""));
      return false;
    }
    if (segmentIds.length) {
      const seg = await fetch(`${API}/subscribers/${encodeURIComponent(email)}/segments`, {
        method: "POST",
        headers,
        body: JSON.stringify({ segment_ids: segmentIds }),
        signal: AbortSignal.timeout(8000),
      });
      // Still counts as subscribed; the segment can be fixed in Flodesk.
      if (!seg.ok) console.error("Flodesk segment error:", seg.status, await seg.text().catch(() => ""));
    }
    return true;
  } catch (err) {
    console.error("Flodesk request failed:", err);
    return false;
  }
}
