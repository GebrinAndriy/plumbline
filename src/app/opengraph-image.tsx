import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { PREVIEW_DARK_COLORS } from "@/lib/link-preview-colors";

export const alt = "Plumbline: instant price quotes for small service businesses";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const { paper, ink, muted, rule, accent } = PREVIEW_DARK_COLORS;
const LOGO = { width: 577, height: 160 };
const LOGO_WIDTH = 760;
const siteHost = process.env.APP_URL ? new URL(process.env.APP_URL).host : null;

// Satori applies hue-rotate unlike browsers, so the header's dark-mode filter would turn the plumb bob pink.
const logoSrc = `data:image/png;base64,${await readFile(join(process.cwd(), "src/assets/plumbline-logo-on-dark.png"), "base64")}`;

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: paper, color: ink, border: `16px solid ${rule}` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori draws plain <img> only. */}
        <img src={logoSrc} alt="" width={LOGO_WIDTH} height={(LOGO_WIDTH * LOGO.height) / LOGO.width} />
        <div style={{ display: "flex", width: 96, height: 6, marginTop: 44, background: accent, borderRadius: 3 }} />
        <div style={{ display: "flex", marginTop: 36, fontSize: 36, color: muted }}>Instant price quotes for small service businesses</div>
        {siteHost && (
          <div style={{ display: "flex", position: "absolute", bottom: 48, fontSize: 26, fontWeight: 700, letterSpacing: 2, color: muted }}>
            {siteHost}
          </div>
        )}
      </div>
    ),
    size,
  );
}
