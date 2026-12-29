import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

const FONT_DIR = path.join(
  process.cwd(),
  "node_modules/pretendard/dist/public/static",
);

const loadFonts = async () => {
  const [regular, bold] = await Promise.all([
    readFile(path.join(FONT_DIR, "Pretendard-Regular.otf")),
    readFile(path.join(FONT_DIR, "Pretendard-Bold.otf")),
  ]);

  return [
    { name: "Pretendard", data: regular, weight: 400 as const },
    { name: "Pretendard", data: bold, weight: 700 as const },
  ];
};

type OgCardProps = {
  eyebrow: string;
  title: string;
  description: string;
  footer: string;
};

export const renderOgImage = async ({
  eyebrow,
  title,
  description,
  footer,
}: OgCardProps) =>
  new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: "#020617",
        color: "#f8fafc",
        fontFamily: "Pretendard",
        wordBreak: "keep-all",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          fontSize: 28,
          fontWeight: 700,
          color: "#67e8f9",
          letterSpacing: 1,
        }}
      >
        <div
          style={{
            display: "flex",
            width: 48,
            height: 6,
            borderRadius: 3,
            background: "#22d3ee",
          }}
        />
        {eyebrow}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div
          style={{
            display: "flex",
            fontSize: 72,
            fontWeight: 700,
            lineHeight: 1.2,
            letterSpacing: -2,
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 32,
            lineHeight: 1.55,
            color: "#cbd5e1",
          }}
        >
          {description}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          fontSize: 26,
          color: "#94a3b8",
        }}
      >
        {footer}
      </div>
    </div>,
    { ...OG_SIZE, fonts: await loadFonts() },
  );
