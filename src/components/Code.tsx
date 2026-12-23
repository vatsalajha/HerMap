import QR from "qrcode";
/** A QR code drawn as one path, so it prints sharp at any size. */
export function Code({ text, label }: { text: string; label: string }) {
  const { modules } = QR.create(text, { errorCorrectionLevel: "M" }), n = modules.size;
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (modules.get(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return <svg viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label={label} shapeRendering="crispEdges"><rect x="-4" y="-4" width={n + 8} height={n + 8} fill="#fff" /><path d={d} fill="#15161a" /></svg>;
}
