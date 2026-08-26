import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { placeOrder } from "@/lib/server/inventory";
import { useCart } from "@/lib/cart";
import { formatMoney, productTitle } from "@/lib/format";
import type { Sale } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Recommend } from "@/components/recommend";

export const Route = createFileRoute("/shop/cart")({ component: CartPage });

function CartPage() {
  const items = useCart((s) => s.items);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);
  const qc = useQueryClient();
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const total = items.reduce((s, i) => s + i.price_cents, 0);

  const pay = useMutation({
    mutationFn: () =>
      placeOrder({
        data: {
          tagIds: items.map((i) => i.tagId),
          customerName: name,
          note: note || undefined,
        },
      }),
    onSuccess: (sale) => {
      toast.dismiss();
      clear();
      setReceipt(sale);
      void qc.invalidateQueries();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (receipt) {
    return (
      <div className="mx-auto max-w-md space-y-6 peg-enter">
        <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted">Order placed</p>
        <h1 className="font-display text-4xl font-semibold">Token {receipt.token_no}</h1>
        <p className="font-display text-xl tracking-wide">{receipt.order_id}</p>
        <p className="text-sm text-muted">Show this at the counter. Staff can see the bill under Active.</p>
        <Card className="print-receipt">
          <div className="flex items-baseline justify-between">
            <p className="font-display text-xl tracking-wide">{receipt.order_id}</p>
            <p className="text-sm text-muted">{receipt.customer_name}</p>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {receipt.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block">{item.name}</span>
                  <span className="text-xs tracking-[0.14em] text-muted">{item.tag_id}</span>
                </span>
                <span className="tabular-nums">{formatMoney(item.price_cents)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between font-display text-xl">
            <span>Total</span>
            <span className="tabular-nums">{formatMoney(receipt.total_cents)}</span>
          </div>
        </Card>
        <Button asChild size="lg" className="w-full">
          <Link to="/shop">Scan next product</Link>
        </Button>
      </div>
    );
  }

  const exclude = [...new Set(items.map((i) => i.productId))];

  return (
    <div className="mx-auto max-w-md space-y-5">
      <header>
        <p className="text-[0.7rem] uppercase tracking-[0.18em] text-muted">Till</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Cart</h1>
      </header>

      {items.length === 0 ? (
        <div className="rounded-2xl bg-paper px-5 py-8 text-center">
          <p className="font-display text-xl">Empty</p>
          <p className="mt-2 text-sm text-muted">Scan a tag or pick from the catalog.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <Button asChild>
              <Link to="/shop">Scan</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link to="/shop/catalog">Catalog</Link>
            </Button>
          </div>
        </div>
      ) : (
        <>
          <ul className="grid gap-2">
            {items.map((item) => (
              <li key={item.tagId}>
                <Card className="flex items-center gap-3">
                  {item.image_url ? (
                    <img src={item.image_url} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{productTitle(item)}</p>
                    <p className="text-xs text-muted">
                      {item.category}
                      {item.size_label ? ` · ${item.size_label}` : item.material ? ` · ${item.material}` : ""} ·{" "}
                      <span className="tracking-[0.12em]">{item.tagId}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm tabular-nums">{formatMoney(item.price_cents)}</p>
                    <button type="button" className="text-xs text-muted hover:text-danger" onClick={() => remove(item.tagId)}>
                      Remove
                    </button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between px-1">
            <span className="text-sm text-muted">
              {items.length} item{items.length === 1 ? "" : "s"}
            </span>
            <span className="font-display text-2xl tabular-nums">{formatMoney(total)}</span>
          </div>

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) {
                toast.error("Add a name for the bill");
                return;
              }
              pay.mutate();
            }}
          >
            <div>
              <Label htmlFor="who">Name on the bill</Label>
              <Input
                id="who"
                className="mt-1.5"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                required
                autoComplete="name"
              />
            </div>
            <div>
              <Label htmlFor="note">Note (optional)</Label>
              <Input
                id="note"
                className="mt-1.5"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Pack separately, extra bag…"
              />
            </div>
            <Button size="xl" className="w-full" type="submit" disabled={pay.isPending}>
              {pay.isPending ? "Placing…" : "Place order"}
            </Button>
          </form>
        </>
      )}

      <Recommend excludeProductIds={exclude} title="You might also want" />
    </div>
  );
}
