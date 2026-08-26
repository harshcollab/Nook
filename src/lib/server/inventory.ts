import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { makeBatchId, makeOrderId, makeTagId } from "@/lib/qr";
import { num, productTitle, toIso } from "@/lib/format";
import type { Category, Dashboard, Product, Sale, SaleItem, SaleStatus, Tag, TagStatus } from "@/lib/types";

type TagRow = {
  id: string;
  status: string;
  product_id: string | null;
  batch_id: string;
  assigned_at: unknown;
  sold_at: unknown;
  created_at: unknown;
  product_name?: string | null;
  brand?: string | null;
  size_label?: string | null;
  price_cents?: number | string | null;
  category_name?: string | null;
  material?: string | null;
  color_label?: string | null;
  description?: string | null;
  image_url?: string | null;
};

type ProductRow = {
  id: string;
  category_id: string;
  category_name: string;
  name: string;
  brand: string;
  size_label: string;
  sku: string;
  price_cents: number | string;
  description: string;
  material: string;
  color_label: string;
  low_stock_at: number | string;
  created_at: unknown;
  stock: number | string;
  image_url?: string | null;
  sold?: number | string;
};

type SaleRow = {
  id: string;
  receipt_no: string;
  order_id: string | null;
  total_cents: number | string;
  item_count: number | string;
  status: string;
  customer_name: string;
  note: string;
  token_no: number | string;
  completed_at: unknown;
  created_at: unknown;
  acted_by: string | null;
  acted_at: unknown;
};

function mapTag(row: TagRow): Tag {
  return {
    id: row.id,
    status: row.status as TagStatus,
    product_id: row.product_id,
    batch_id: row.batch_id,
    assigned_at: row.assigned_at ? toIso(row.assigned_at) : null,
    sold_at: row.sold_at ? toIso(row.sold_at) : null,
    created_at: toIso(row.created_at),
    product_name: row.product_name ?? null,
    brand: row.brand ?? null,
    size_label: row.size_label ?? null,
    price_cents: row.price_cents == null ? null : num(row.price_cents),
    category_name: row.category_name ?? null,
    material: row.material ?? null,
    color_label: row.color_label ?? null,
    description: row.description ?? null,
    image_url: row.image_url ?? null,
  };
}

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    category_id: row.category_id,
    category_name: row.category_name,
    name: row.name,
    brand: row.brand ?? "",
    size_label: row.size_label ?? "",
    sku: row.sku,
    price_cents: num(row.price_cents),
    description: row.description,
    material: row.material,
    color_label: row.color_label,
    low_stock_at: num(row.low_stock_at),
    created_at: toIso(row.created_at),
    stock: num(row.stock),
    image_url: row.image_url ?? "",
    sold: num(row.sold),
  };
}

function mapSale(row: SaleRow, items: SaleItem[] = []): Sale {
  const orderId = row.order_id || row.receipt_no;
  return {
    id: row.id,
    receipt_no: row.receipt_no,
    order_id: orderId,
    token_no: num(row.token_no),
    status: (row.status as SaleStatus) || "placed",
    customer_name: row.customer_name ?? "",
    note: row.note ?? "",
    total_cents: num(row.total_cents),
    item_count: num(row.item_count),
    created_at: toIso(row.created_at),
    completed_at: row.completed_at ? toIso(row.completed_at) : null,
    acted_by: row.acted_by ?? "",
    acted_at: row.acted_at ? toIso(row.acted_at) : null,
    items,
  };
}

const TAG_SELECT = `
  select
    t.id, t.status, t.product_id, t.batch_id, t.assigned_at, t.sold_at, t.created_at,
    p.name as product_name, p.brand, p.size_label, p.price_cents, p.material, p.color_label, p.description,
    p.image_url, c.name as category_name
  from tags t
  left join products p on p.id = t.product_id
  left join categories c on c.id = p.category_id
`;

const PRODUCT_SELECT = `
  select
    p.id, p.category_id, c.name as category_name, p.name, p.brand, p.size_label, p.sku, p.price_cents,
    p.description, p.material, p.color_label, p.low_stock_at, p.created_at, p.image_url,
    (select count(*)::int from tags t where t.product_id = p.id and t.status = 'assigned') as stock,
    (select count(*)::int from tags t where t.product_id = p.id and t.status = 'sold') as sold
  from products p
  join categories c on c.id = p.category_id
`;

const SALE_SELECT = `
  select id, receipt_no, order_id, total_cents, item_count, status, customer_name, note, token_no,
    completed_at, created_at, acted_by, acted_at
  from sales
`;

async function uniqueTagId(sql: Awaited<ReturnType<typeof getSql>>): Promise<string> {
  for (let attempt = 0; attempt < 64; attempt += 1) {
    const id = makeTagId();
    const existing = await sql<{ id: string }>`select id from tags where id = ${id}`;
    if (existing.length === 0) return id;
  }
  throw new Error("Could not mint a unique 6-character tag. Try again.");
}

async function uniqueOrderId(sql: Awaited<ReturnType<typeof getSql>>): Promise<string> {
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const id = makeOrderId();
    const existing = await sql<{ id: string }>`
      select id from sales where order_id = ${id} or receipt_no = ${id}
    `;
    if (existing.length === 0) return id;
  }
  return `ORD-${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

async function itemsForSales(sql: Awaited<ReturnType<typeof getSql>>, saleIds: string[]): Promise<Map<string, SaleItem[]>> {
  const bySale = new Map<string, SaleItem[]>();
  if (saleIds.length === 0) return bySale;
  const items = await sql<SaleItem>`
    select id, sale_id, product_id, tag_id, name, price_cents from sale_items
  `;
  for (const item of items) {
    const list = bySale.get(item.sale_id) ?? [];
    list.push({ ...item, price_cents: num(item.price_cents) });
    bySale.set(item.sale_id, list);
  }
  return bySale;
}

export const getDashboard = createServerFn({ method: "GET" }).handler(async (): Promise<Dashboard> => {
  const sql = await getSql();
  const [counts] = await sql<{
    products: number;
    blank_tags: number;
    in_stock: number;
    sold: number;
    open_orders: number;
    revenue_cents: number;
    today_cents: number;
  }>`
    select
      (select count(*)::int from products) as products,
      (select count(*)::int from tags where status = 'blank') as blank_tags,
      (select count(*)::int from tags where status = 'assigned') as in_stock,
      (select count(*)::int from tags where status = 'sold') as sold,
      (select count(*)::int from sales where status = 'placed') as open_orders,
      (select coalesce(sum(total_cents), 0)::int from sales where status = 'completed') as revenue_cents,
      (select coalesce(sum(total_cents), 0)::int from sales where status = 'completed' and created_at::date = current_date) as today_cents
  `;
  const productRows = await sql.query<ProductRow>(PRODUCT_SELECT + " order by c.sort_order, p.name");
  const products = productRows.map(mapProduct);
  const low_stock = products.filter((p) => p.stock <= p.low_stock_at).slice(0, 5);
  const salesRows = await sql.query<SaleRow>(
    SALE_SELECT + " order by case when status = 'placed' then 0 else 1 end, created_at desc limit 5",
  );
  const bySale = await itemsForSales(
    sql,
    salesRows.map((s) => s.id),
  );
  return {
    products: num(counts?.products),
    blank_tags: num(counts?.blank_tags),
    in_stock: num(counts?.in_stock),
    sold: num(counts?.sold),
    open_orders: num(counts?.open_orders),
    revenue_cents: num(counts?.revenue_cents),
    today_cents: num(counts?.today_cents),
    low_stock,
    recent_sales: salesRows.map((row) => mapSale(row, bySale.get(row.id) ?? [])),
  };
});

export const listCategories = createServerFn({ method: "GET" }).handler(async (): Promise<Category[]> => {
  const sql = await getSql();
  return sql<Category>`select id, name, sort_order from categories order by sort_order, name`;
});

export const createCategory = createServerFn({ method: "POST" })
  .validator(z.object({ name: z.string().trim().min(1).max(40) }))
  .handler(async ({ data }): Promise<Category> => {
    const sql = await getSql();
    const id = `cat_${data.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 24)}_${Math.random().toString(36).slice(2, 6)}`;
    const [max] = await sql<{ n: number }>`select coalesce(max(sort_order), 0)::int as n from categories`;
    const [row] = await sql<Category>`
      insert into categories (id, name, sort_order)
      values (${id}, ${data.name}, ${num(max?.n) + 1})
      returning id, name, sort_order
    `;
    return row;
  });

export const listProducts = createServerFn({ method: "GET" })
  .validator(z.object({ categoryId: z.string().optional(), q: z.string().optional() }))
  .handler(async ({ data }): Promise<Product[]> => {
    const sql = await getSql();
    const needle = data.q?.trim().toLowerCase();
    let rows: ProductRow[];
    if (data.categoryId && needle) {
      rows = await sql.query<ProductRow>(
        PRODUCT_SELECT +
          " where p.category_id = $1 and (lower(p.name) like $2 or lower(p.brand) like $2 or lower(p.sku) like $2 or lower(p.size_label) like $2) order by p.name",
        [data.categoryId, `%${needle}%`],
      );
    } else if (data.categoryId) {
      rows = await sql.query<ProductRow>(PRODUCT_SELECT + " where p.category_id = $1 order by p.name", [data.categoryId]);
    } else if (needle) {
      rows = await sql.query<ProductRow>(
        PRODUCT_SELECT +
          " where lower(p.name) like $1 or lower(p.brand) like $1 or lower(p.sku) like $1 or lower(p.size_label) like $1 or lower(c.name) like $1 order by c.sort_order, p.name",
        [`%${needle}%`],
      );
    } else {
      rows = await sql.query<ProductRow>(PRODUCT_SELECT + " order by c.sort_order, p.name");
    }
    return rows.map(mapProduct);
  });

export const createProduct = createServerFn({ method: "POST" })
  .validator(
    z.object({
      category_id: z.string().min(1),
      name: z.string().trim().min(1).max(80),
      brand: z.string().trim().max(40).optional(),
      size_label: z.string().trim().max(40).optional(),
      sku: z.string().trim().max(40).optional(),
      price_rupees: z.number().int().min(1).max(10_000_000),
      description: z.string().trim().max(600).optional(),
      material: z.string().trim().max(80).optional(),
      color_label: z.string().trim().max(40).optional(),
      low_stock_at: z.number().int().min(0).max(99).optional(),
      image_url: z.string().max(900_000).optional(),
    }),
  )
  .handler(async ({ data }): Promise<Product> => {
    const sql = await getSql();
    const id = `prd_${crypto.randomUUID().slice(0, 8)}`;
    const brand = data.brand ?? "";
    const size = data.size_label ?? "";
    await sql`
      insert into products (
        id, category_id, name, brand, size_label, sku, price_cents, description, material, color_label, low_stock_at, image_url
      ) values (
        ${id}, ${data.category_id}, ${data.name}, ${brand}, ${size}, ${data.sku ?? ""}, ${data.price_rupees * 100},
        ${data.description ?? ""}, ${data.material || size}, ${data.color_label ?? ""},
        ${data.low_stock_at ?? 2}, ${data.image_url ?? ""}
      )
    `;
    const rows = await sql.query<ProductRow>(PRODUCT_SELECT + " where p.id = $1", [id]);
    return mapProduct(rows[0]);
  });

export const updateProduct = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().min(1),
      category_id: z.string().min(1).optional(),
      name: z.string().trim().min(1).max(80).optional(),
      brand: z.string().trim().max(40).optional(),
      size_label: z.string().trim().max(40).optional(),
      sku: z.string().trim().max(40).optional(),
      price_rupees: z.number().int().min(1).max(10_000_000).optional(),
      description: z.string().trim().max(600).optional(),
      material: z.string().trim().max(80).optional(),
      low_stock_at: z.number().int().min(0).max(99).optional(),
      image_url: z.string().max(900_000).optional(),
    }),
  )
  .handler(async ({ data }): Promise<Product> => {
    const sql = await getSql();
    const existing = await sql.query<ProductRow>(PRODUCT_SELECT + " where p.id = $1", [data.id]);
    if (!existing[0]) throw new Error("Product not found");
    const cur = mapProduct(existing[0]);
    const name = data.name ?? cur.name;
    const brand = data.brand ?? cur.brand;
    const size = data.size_label ?? cur.size_label;
    const sku = data.sku ?? cur.sku;
    const price = data.price_rupees != null ? data.price_rupees * 100 : cur.price_cents;
    const description = data.description ?? cur.description;
    const material = data.material ?? cur.material;
    const low = data.low_stock_at ?? cur.low_stock_at;
    const categoryId = data.category_id ?? cur.category_id;
    const image = data.image_url ?? cur.image_url;
    await sql`
      update products set
        category_id = ${categoryId},
        name = ${name},
        brand = ${brand},
        size_label = ${size},
        sku = ${sku},
        price_cents = ${price},
        description = ${description},
        material = ${material || size},
        low_stock_at = ${low},
        image_url = ${image}
      where id = ${data.id}
    `;
    const rows = await sql.query<ProductRow>(PRODUCT_SELECT + " where p.id = $1", [data.id]);
    return mapProduct(rows[0]);
  });

export const listTags = createServerFn({ method: "GET" })
  .validator(
    z.object({
      status: z.enum(["blank", "assigned", "sold"]).optional(),
      productId: z.string().optional(),
      limit: z.number().int().min(1).max(2000).optional(),
      q: z.string().optional(),
    }),
  )
  .handler(async ({ data }): Promise<Tag[]> => {
    const sql = await getSql();
    const limit = data.limit ?? 80;
    const needle = data.q?.trim().toLowerCase();
    let rows: TagRow[];
    if (needle) {
      const like = `%${needle}%`;
      if (data.status) {
        rows = await sql.query<TagRow>(
          TAG_SELECT +
            " where t.status = $1 and (lower(t.id) like $2 or lower(coalesce(p.name,'')) like $2 or lower(coalesce(p.brand,'')) like $2) order by t.created_at desc limit $3",
          [data.status, like, limit],
        );
      } else {
        rows = await sql.query<TagRow>(
          TAG_SELECT +
            " where lower(t.id) like $1 or lower(coalesce(p.name,'')) like $1 or lower(coalesce(p.brand,'')) like $1 order by t.created_at desc limit $2",
          [like, limit],
        );
      }
    } else if (data.productId && data.status) {
      rows = await sql.query<TagRow>(
        TAG_SELECT + " where t.product_id = $1 and t.status = $2 order by t.created_at desc limit $3",
        [data.productId, data.status, limit],
      );
    } else if (data.productId) {
      rows = await sql.query<TagRow>(
        TAG_SELECT + " where t.product_id = $1 order by t.created_at desc limit $2",
        [data.productId, limit],
      );
    } else if (data.status) {
      rows = await sql.query<TagRow>(
        TAG_SELECT + " where t.status = $1 order by t.created_at desc limit $2",
        [data.status, limit],
      );
    } else {
      rows = await sql.query<TagRow>(TAG_SELECT + " order by t.created_at desc limit $1", [limit]);
    }
    return rows.map(mapTag);
  });

export const lookupTag = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<Tag | null> => {
    const sql = await getSql();
    const id = data.id.trim().toUpperCase();
    const rows = await sql.query<TagRow>(TAG_SELECT + " where t.id = $1", [id]);
    return rows[0] ? mapTag(rows[0]) : null;
  });

export const generateTags = createServerFn({ method: "POST" })
  .validator(z.object({ count: z.number().int().min(1).max(100) }))
  .handler(async ({ data }): Promise<{ batchId: string; tags: Tag[] }> => {
    const sql = await getSql();
    const batchId = makeBatchId();
    const created: Tag[] = [];
    for (let i = 0; i < data.count; i += 1) {
      const id = await uniqueTagId(sql);
      const [row] = await sql<TagRow>`
        insert into tags (id, status, product_id, batch_id)
        values (${id}, 'blank', null, ${batchId})
        returning id, status, product_id, batch_id, assigned_at, sold_at, created_at
      `;
      created.push(mapTag(row));
    }
    return { batchId, tags: created };
  });

export const generateProductTags = createServerFn({ method: "POST" })
  .validator(z.object({ productId: z.string().min(1), count: z.number().int().min(1).max(100) }))
  .handler(async ({ data }): Promise<{ batchId: string; tags: Tag[] }> => {
    const sql = await getSql();
    const productRows = await sql.query<ProductRow>(PRODUCT_SELECT + " where p.id = $1", [data.productId]);
    if (!productRows[0]) throw new Error("Product not found");
    const batchId = makeBatchId();
    const created: Tag[] = [];
    for (let i = 0; i < data.count; i += 1) {
      const id = await uniqueTagId(sql);
      await sql`
        insert into tags (id, status, product_id, batch_id, assigned_at)
        values (${id}, 'assigned', ${data.productId}, ${batchId}, now())
      `;
      const rows = await sql.query<TagRow>(TAG_SELECT + " where t.id = $1", [id]);
      created.push(mapTag(rows[0]));
    }
    return { batchId, tags: created };
  });

export const assignTag = createServerFn({ method: "POST" })
  .validator(z.object({ tagId: z.string().min(1), productId: z.string().min(1) }))
  .handler(async ({ data }): Promise<Tag> => {
    const sql = await getSql();
    const tagId = data.tagId.trim().toUpperCase();
    const [updated] = await sql<TagRow>`
      update tags
      set status = 'assigned', product_id = ${data.productId}, assigned_at = now(), sold_at = null
      where id = ${tagId} and status in ('blank', 'assigned')
      returning id, status, product_id, batch_id, assigned_at, sold_at, created_at
    `;
    if (!updated) {
      const [existing] = await sql<{ status: string }>`select status from tags where id = ${tagId}`;
      if (!existing) throw new Error("Tag not found. Print it first.");
      if (existing.status === "sold") throw new Error("This tag was already sold.");
      throw new Error("Could not assign that tag.");
    }
    const rows = await sql.query<TagRow>(TAG_SELECT + " where t.id = $1", [tagId]);
    return mapTag(rows[0]);
  });

export const assignNextBlank = createServerFn({ method: "POST" })
  .validator(z.object({ productId: z.string().min(1) }))
  .handler(async ({ data }): Promise<Tag> => {
    const sql = await getSql();
    const [blank] = await sql<{ id: string }>`
      select id from tags where status = 'blank' order by created_at asc limit 1
    `;
    if (!blank) throw new Error("No blank tags left. Print a new batch first.");
    const tagId = blank.id;
    const [updated] = await sql<TagRow>`
      update tags
      set status = 'assigned', product_id = ${data.productId}, assigned_at = now(), sold_at = null
      where id = ${tagId} and status = 'blank'
      returning id, status, product_id, batch_id, assigned_at, sold_at, created_at
    `;
    if (!updated) throw new Error("Could not assign that tag.");
    const rows = await sql.query<TagRow>(TAG_SELECT + " where t.id = $1", [tagId]);
    return mapTag(rows[0]);
  });

export const unassignTag = createServerFn({ method: "POST" })
  .validator(z.object({ tagId: z.string().min(1) }))
  .handler(async ({ data }): Promise<Tag> => {
    const sql = await getSql();
    const tagId = data.tagId.trim().toUpperCase();
    const [updated] = await sql<TagRow>`
      update tags
      set status = 'blank', product_id = null, assigned_at = null, sold_at = null
      where id = ${tagId} and status = 'assigned'
      returning id, status, product_id, batch_id, assigned_at, sold_at, created_at
    `;
    if (!updated) throw new Error("Only in-stock tags can be unassigned.");
    return mapTag(updated);
  });

export const deleteTag = createServerFn({ method: "POST" })
  .validator(z.object({ tagId: z.string().min(1) }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const tagId = data.tagId.trim().toUpperCase();
    const [row] = await sql<{ status: string }>`select status from tags where id = ${tagId}`;
    if (!row) throw new Error("Tag not found.");
    if (row.status === "sold") throw new Error("Sold tags stay on bills. Cancel the bill first.");
    await sql`delete from tags where id = ${tagId}`;
    return { ok: true };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const sql = await getSql();
    const [product] = await sql<{ id: string }>`select id from products where id = ${data.id}`;
    if (!product) throw new Error("Product not found.");
    const [sold] = await sql<{ n: number }>`
      select count(*)::int as n from tags where product_id = ${data.id} and status = 'sold'
    `;
    if (Number(sold?.n) > 0) {
      throw new Error("This product is on sold tags. Cancel those bills first.");
    }
    await sql`
      update tags
      set status = 'blank', product_id = null, assigned_at = null, sold_at = null
      where product_id = ${data.id} and status = 'assigned'
    `;
    await sql`delete from products where id = ${data.id}`;
    return { ok: true };
  });

export const searchDesk = createServerFn({ method: "GET" })
  .validator(z.object({ q: z.string().trim().min(1).max(40) }))
  .handler(async ({ data }): Promise<{ products: Product[]; tags: Tag[] }> => {
    const sql = await getSql();
    const like = `%${data.q.trim().toLowerCase()}%`;
    const products = await sql.query<ProductRow>(
      PRODUCT_SELECT +
        " where lower(p.name) like $1 or lower(p.brand) like $1 or lower(p.sku) like $1 or lower(p.size_label) like $1 or lower(c.name) like $1 order by p.name limit 8",
      [like],
    );
    const tags = await sql.query<TagRow>(
      TAG_SELECT +
        " where lower(t.id) like $1 or lower(coalesce(p.name,'')) like $1 or lower(coalesce(p.brand,'')) like $1 order by t.created_at desc limit 8",
      [like],
    );
    return { products: products.map(mapProduct), tags: tags.map(mapTag) };
  });

export const pickStockTag = createServerFn({ method: "POST" })
  .validator(z.object({ productId: z.string().min(1), excludeTagIds: z.array(z.string()).optional() }))
  .handler(async ({ data }): Promise<Tag> => {
    const sql = await getSql();
    const rows = await sql.query<TagRow>(
      TAG_SELECT + " where t.product_id = $1 and t.status = 'assigned' order by t.assigned_at asc",
      [data.productId],
    );
    const exclude = new Set((data.excludeTagIds ?? []).map((id) => id.toUpperCase()));
    const tag = rows.map(mapTag).find((row) => !exclude.has(row.id));
    if (!tag) throw new Error("Out of stock");
    return tag;
  });

export const placeOrder = createServerFn({ method: "POST" })
  .validator(
    z.object({
      tagIds: z.array(z.string().min(1)).min(1).max(40),
      customerName: z.string().trim().min(1).max(40),
      note: z.string().trim().max(160).optional(),
    }),
  )
  .handler(async ({ data }): Promise<Sale> => {
    const sql = await getSql();
    const ids = [...new Set(data.tagIds.map((id) => id.trim().toUpperCase()))];
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(", ");
    const tags = await sql.query<TagRow>(TAG_SELECT + ` where t.id in (${placeholders})`, ids);
    if (tags.length !== ids.length) throw new Error("One of the tags could not be found.");
    for (const tag of tags) {
      if (tag.status !== "assigned") {
        throw new Error(
          tag.status === "sold" ? `${tag.id} was already billed.` : `${tag.id} is not assigned to a product yet.`,
        );
      }
    }
    const [tokenRow] = await sql<{ n: number }>`select coalesce(max(token_no), 0)::int as n from sales`;
    const orderId = await uniqueOrderId(sql);
    const token = num(tokenRow?.n) + 1;
    const saleId = `sale_${crypto.randomUUID().slice(0, 10)}`;
    const total = tags.reduce((sum, t) => sum + num(t.price_cents), 0);
    await sql`
      insert into sales (id, receipt_no, order_id, total_cents, item_count, status, customer_name, note, token_no)
      values (${saleId}, ${orderId}, ${orderId}, ${total}, ${tags.length}, 'placed', ${data.customerName}, ${data.note ?? ""}, ${token})
    `;
    const items: SaleItem[] = [];
    for (const tag of tags) {
      const itemId = `si_${crypto.randomUUID().slice(0, 10)}`;
      const label =
        productTitle({ name: tag.product_name ?? "Item", brand: tag.brand }) +
        (tag.size_label ? ` · ${tag.size_label}` : "");
      await sql`
        insert into sale_items (id, sale_id, product_id, tag_id, name, price_cents)
        values (${itemId}, ${saleId}, ${tag.product_id}, ${tag.id}, ${label}, ${num(tag.price_cents)})
      `;
      await sql`update tags set status = 'sold', sold_at = now() where id = ${tag.id} and status = 'assigned'`;
      items.push({
        id: itemId,
        sale_id: saleId,
        product_id: tag.product_id ?? "",
        tag_id: tag.id,
        name: label,
        price_cents: num(tag.price_cents),
      });
    }
    const [sale] = await sql.query<SaleRow>(SALE_SELECT + " where id = $1", [saleId]);
    return mapSale(sale, items);
  });

export const listSales = createServerFn({ method: "GET" })
  .validator(z.object({ status: z.enum(["placed", "completed", "cancelled"]).optional() }))
  .handler(async ({ data }): Promise<Sale[]> => {
    const sql = await getSql();
    const sales = data.status
      ? await sql.query<SaleRow>(SALE_SELECT + " where status = $1 order by created_at desc limit 80", [data.status])
      : await sql.query<SaleRow>(SALE_SELECT + " order by created_at desc limit 500");
    const bySale = await itemsForSales(
      sql,
      sales.map((s) => s.id),
    );
    return sales.map((row) => mapSale(row, bySale.get(row.id) ?? []));
  });

export const completeSale = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1), actor: z.string().trim().min(1) }))
  .handler(async ({ data }): Promise<Sale> => {
    const sql = await getSql();
    const actor = data.actor.trim().toLowerCase();
    const [updated] = await sql<{ id: string }>`
      update sales set status = 'completed', completed_at = now(), acted_by = ${actor}, acted_at = now()
      where id = ${data.id} and status = 'placed'
      returning id
    `;
    if (!updated) throw new Error("Only open bills can be approved.");
    const rows = await sql.query<SaleRow>(SALE_SELECT + " where id = $1", [data.id]);
    if (!rows[0]) throw new Error("Bill not found");
    const bySale = await itemsForSales(sql, [rows[0].id]);
    return mapSale(rows[0], bySale.get(rows[0].id) ?? []);
  });

export const cancelSale = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1), actor: z.string().trim().min(1) }))
  .handler(async ({ data }): Promise<Sale> => {
    const sql = await getSql();
    const actor = data.actor.trim().toLowerCase();
    const rows = await sql.query<SaleRow>(SALE_SELECT + " where id = $1", [data.id]);
    if (!rows[0]) throw new Error("Bill not found");
    if (rows[0].status !== "placed") throw new Error("Only open bills can be cancelled.");
    const items = await sql<{ tag_id: string }>`select tag_id from sale_items where sale_id = ${data.id}`;
    for (const item of items) {
      await sql`
        update tags set status = 'assigned', sold_at = null
        where id = ${item.tag_id} and status = 'sold'
      `;
    }
    await sql`
      update sales set status = 'cancelled', acted_by = ${actor}, acted_at = now()
      where id = ${data.id}
    `;
    const next = await sql.query<SaleRow>(SALE_SELECT + " where id = $1", [data.id]);
    const bySale = await itemsForSales(sql, [data.id]);
    return mapSale(next[0], bySale.get(data.id) ?? []);
  });
