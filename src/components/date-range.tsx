import { useState } from "react";
import { Download } from "lucide-react";
import { RANGE_PRESETS } from "@/lib/range";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function ExcelReport({
  onDownload,
  disabled,
  label = "Excel report",
}: {
  onDownload: (range: { from: string; to: string }) => void;
  disabled?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const activePreset = RANGE_PRESETS.find((p) => p.from() === from && p.to() === to)?.id;

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} disabled={disabled}>
        <Download className="size-4" />
        {label}
      </Button>
      {open ? (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-ink/40 p-4 sm:place-items-center"
          onClick={() => setOpen(false)}
        >
          <form
            className="w-full max-w-sm space-y-4 rounded-2xl bg-surface p-5 shadow-[var(--shadow-float)]"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              onDownload({ from, to });
              setOpen(false);
            }}
          >
            <div>
              <h2 className="font-display text-2xl font-semibold">Excel report</h2>
              <p className="mt-1 text-sm text-muted">Pick a period, then download.</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {RANGE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setFrom(p.from());
                    setTo(p.to());
                  }}
                  className={`h-9 rounded-full px-3 text-xs font-medium ${
                    activePreset === p.id ? "bg-accent text-accent-fg" : "bg-paper text-ink"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="report-from">From</Label>
                <Input
                  id="report-from"
                  type="date"
                  className="mt-1.5"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="report-to">To</Label>
                <Input
                  id="report-to"
                  type="date"
                  className="mt-1.5"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1">
                <Download className="size-4" />
                Download
              </Button>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
