import { useEffect, useState } from "react";
import { tagQrDataUrl } from "@/lib/nayuki-qr";

export function QrMark({ tagId, size = 160 }: { tagId: string; size?: number }) {
  const [src, setSrc] = useState<string>("");

  useEffect(() => {
    setSrc(tagQrDataUrl(tagId, size * 2));
  }, [tagId, size]);

  if (!src) return <div className="peg-shimmer rounded-lg" style={{ width: size, height: size }} />;
  return <img src={src} alt={tagId} width={size} height={size} className="rounded-lg" />;
}
