/** The app mark as plain elements, for ImageResponse (no CSS variables there). */
export function IconArt({ size, padded = false }: { size: number; padded?: boolean }) {
  const inner = padded ? size * 0.7 : size;
  const bar = (width: number, top: number, opacity: number) => (
    <div
      style={{
        position: "absolute",
        left: inner * 0.25,
        top: inner * top,
        width: inner * width,
        height: inner * 0.08,
        borderRadius: inner * 0.04,
        background: "#ffffff",
        opacity,
      }}
    />
  );
  return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", background: "#235e52", borderRadius: padded ? 0 : size * 0.22 }}>
      <div style={{ position: "relative", width: inner, height: inner, display: "flex" }}>
        {bar(0.5, 0.28, 1)}
        {bar(0.34, 0.46, 0.8)}
        {bar(0.19, 0.64, 0.6)}
      </div>
    </div>
  );
}
