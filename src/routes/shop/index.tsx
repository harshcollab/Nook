import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { lookupTag } from "@/lib/server/inventory";
import { Scanner } from "@/components/scanner";
import { TagPicker } from "@/components/tag-picker";

export const Route = createFileRoute("/shop/")({ component: ShopScan });

function ShopScan() {
  const navigate = useNavigate();

  async function go(tagId: string) {
    const tag = await lookupTag({ data: { id: tagId } });
    if (!tag) {
      toast.error("Unknown tag");
      return;
    }
    if (tag.status === "blank") {
      toast.error("This tag is not registered yet");
      return;
    }
    void navigate({ to: "/p/$tagId", params: { tagId: tag.id } });
  }

  return (
    <div className="mx-auto max-w-md space-y-8">
      <header>
        <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted">Shop</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Scan a product</h1>
        <p className="mt-2 text-sm text-muted">Phone camera or this scanner. Add to cart, then scan the next pack.</p>
      </header>
      <Scanner onCode={(id) => void go(id)} hint="Hold the tag in the frame" />
      <TagPicker
        status="assigned"
        title="In store — tap to demo"
        empty="Nothing in stock yet. Staff needs to print tags."
        onPick={(id) => void go(id)}
      />
    </div>
  );
}
