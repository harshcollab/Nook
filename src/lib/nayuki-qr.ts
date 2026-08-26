import qrcodegen from "nayuki-qr-code-generator";
import { tagUrl } from "@/lib/qr";

const INK = "#1c1916";

function qrModules(text: string) {
  const QrCode = qrcodegen.QrCode;
  return QrCode.encodeText(text, QrCode.Ecc.MEDIUM);
}

export function drawNayukiQr(text: string, pixelSize: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const qr = qrModules(text);
  const modules = qr.size;
  const margin = 2;
  const scale = Math.max(2, Math.floor(pixelSize / (modules + margin * 2)));
  const dim = (modules + margin * 2) * scale;
  const canvas = document.createElement("canvas");
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, dim, dim);
  ctx.fillStyle = INK;
  for (let y = 0; y < modules; y += 1) {
    for (let x = 0; x < modules; x += 1) {
      if (qr.getModule(x, y)) {
        ctx.fillRect((x + margin) * scale, (y + margin) * scale, scale, scale);
      }
    }
  }
  return canvas;
}

export function nayukiDataUrl(text: string, pixelSize: number): string {
  const canvas = drawNayukiQr(text, pixelSize);
  return canvas ? canvas.toDataURL("image/png") : "";
}

export function tagQrDataUrl(tagId: string, pixelSize = 320): string {
  return nayukiDataUrl(tagUrl(tagId), pixelSize);
}
