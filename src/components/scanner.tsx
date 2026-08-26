import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, ImagePlus, Keyboard } from "lucide-react";
import jsQR from "jsqr";
import { parseTagPayload } from "@/lib/qr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Detector = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
};

export function Scanner({
  onCode,
  hint = "Hold a printed tag in the frame",
}: {
  onCode: (tagId: string) => void;
  hint?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [typed, setTyped] = useState(false);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const lastRef = useRef<string>("");

  function emit(text: string) {
    const id = parseTagPayload(text);
    if (!id || id === lastRef.current) return;
    lastRef.current = id;
    onCodeRef.current(id);
    window.setTimeout(() => {
      if (lastRef.current === id) lastRef.current = "";
    }, 1800);
  }

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const video = videoRef.current;
    if (!video) return;

    async function loop(detector: Detector | null) {
      const v = videoRef.current;
      const canvas = canvasRef.current;
      if (!v || v.readyState < 2) {
        raf = requestAnimationFrame(() => loop(detector));
        return;
      }
      try {
        if (detector) {
          const codes = await detector.detect(v);
          if (codes[0]?.rawValue) emit(codes[0].rawValue);
        } else if (canvas) {
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (ctx) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(image.data, image.width, image.height, { inversionAttempts: "dontInvert" });
            if (code?.data) emit(code.data);
          }
        }
      } catch {
        /* frame skip */
      }
      if (!stopped) raf = requestAnimationFrame(() => loop(detector));
    }

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
          audio: false,
        });
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setLive(true);
        setError(null);
        const DetectorCtor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector })
          .BarcodeDetector;
        const detector = DetectorCtor ? new DetectorCtor({ formats: ["qr_code"] }) : null;
        loop(detector);
      } catch {
        setError("Camera blocked. Type the code or pick a photo.");
        setLive(false);
      }
    }

    void start();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function onFile(file: File | undefined) {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(image.data, image.width, image.height);
      if (code?.data) emit(code.data);
      else setError("No QR in that photo.");
    };
    img.src = URL.createObjectURL(file);
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-[24px] bg-ink">
        <video
          ref={videoRef}
          className={cn("aspect-[4/3] w-full object-cover", live ? "opacity-100" : "opacity-40")}
          playsInline
          muted
        />
        <canvas ref={canvasRef} className="hidden" />
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="size-40 rounded-2xl border-2 border-accent-fg/80 shadow-[0_0_0_999px_rgba(28,25,22,0.28)]" />
        </div>
        <p className="absolute inset-x-0 bottom-3 text-center text-xs text-accent-fg/80">{hint}</p>
      </div>
      {error ? (
        <p className="flex items-center gap-2 text-sm text-muted">
          <CameraOff className="size-4" />
          {error}
        </p>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Camera className="size-4" />
          Camera live
        </p>
      )}
      <div className="flex gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        <Button type="button" variant="secondary" className="flex-1" onClick={() => fileRef.current?.click()}>
          <ImagePlus className="size-4" />
          Photo
        </Button>
        <Button type="button" variant="secondary" className="flex-1" onClick={() => setTyped((v) => !v)}>
          <Keyboard className="size-4" />
          Type code
        </Button>
      </div>
      {typed && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            emit(manual);
          }}
        >
          <Input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="NOK-A1T1" />
          <Button type="submit">Go</Button>
        </form>
      )}
    </div>
  );
}
