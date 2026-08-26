-- Nook: grocery inventory, unique QR tags, staff, orders.

create table if not exists categories (
  id text primary key,
  name text not null,
  sort_order integer not null default 0
);

create table if not exists products (
  id text primary key,
  category_id text not null references categories(id),
  name text not null,
  brand text not null default '',
  size_label text not null default '',
  sku text not null default '',
  price_cents integer not null,
  description text not null default '',
  material text not null default '',
  color_label text not null default '',
  low_stock_at integer not null default 2,
  created_at timestamptz not null default now()
);
create index if not exists products_category_idx on products (category_id);

create table if not exists tags (
  id text primary key,
  status text not null default 'blank',
  product_id text references products(id),
  batch_id text not null,
  assigned_at timestamptz,
  sold_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists tags_status_idx on tags (status);
create index if not exists tags_product_id_idx on tags (product_id);
create index if not exists tags_batch_id_idx on tags (batch_id);

create table if not exists sales (
  id text primary key,
  receipt_no text not null unique,
  order_id text not null unique,
  total_cents integer not null,
  item_count integer not null,
  status text not null default 'placed',
  customer_name text not null default '',
  note text not null default '',
  token_no integer not null default 0,
  completed_at timestamptz,
  acted_by text not null default '',
  acted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists sales_status_idx on sales (status);

create table if not exists sale_items (
  id text primary key,
  sale_id text not null references sales(id),
  product_id text not null,
  tag_id text not null,
  name text not null,
  price_cents integer not null
);
create index if not exists sale_items_sale_id_idx on sale_items (sale_id);

create table if not exists staff_users (
  id text primary key,
  username text not null unique,
  password_hash text not null,
  role text not null,
  created_at timestamptz not null default now(),
  created_by text not null default 'system'
);

insert into staff_users (id, username, password_hash, role, created_by) values
  (
    'usr_admin',
    'admin',
    '6eaf9a69d06760efe80af51c00b80f448e193569332123c74c61054928b8567b',
    'admin',
    'system'
  ),
  (
    'usr_staff',
    'staff',
    '6eaf9a69d06760efe80af51c00b80f448e193569332123c74c61054928b8567b',
    'staff',
    'system'
  )
on conflict (username) do nothing;

insert into categories (id, name, sort_order) values
  ('cat_grains', 'Grains', 1),
  ('cat_pulses', 'Pulses', 2),
  ('cat_oils',   'Oils',   3),
  ('cat_drinks', 'Drinks', 4)
on conflict (id) do nothing;

insert into products (
  id, category_id, name, brand, size_label, sku, price_cents, description, material, color_label, low_stock_at
) values
  (
    'prd_atta', 'cat_grains', 'Atta', 'Aashirvaad', '5 kg', 'ATT-AASH-5',
    24800,
    'Stone-ground whole wheat. Soft rotis. Keep the sack sealed and dry.',
    '5 kg sack', 'Whole wheat', 3
  ),
  (
    'prd_atta_10', 'cat_grains', 'Atta', 'Aashirvaad', '10 kg', 'ATT-AASH-10',
    46500,
    'Same stone-ground atta in a 10 kg sack. Better value if you bake or cook daily.',
    '10 kg sack', 'Whole wheat', 2
  ),
  (
    'prd_atta_for', 'cat_grains', 'Atta', 'Fortune', '5 kg', 'ATT-FORT-5',
    22900,
    'Fortune chakki atta, 5 kg. Light rotis, sealed sack.',
    '5 kg sack', 'Chakki', 3
  ),
  (
    'prd_toor', 'cat_pulses', 'Toor dal', 'Tata', '1 kg', 'TOR-TATA-1',
    18600,
    'Unpolished pigeon peas for everyday dal. Rinse twice before cooking.',
    '1 kg pack', 'Unpolished', 3
  ),
  (
    'prd_toor_500', 'cat_pulses', 'Toor dal', 'Tata', '500 g', 'TOR-TATA-500',
    9800,
    'Tata unpolished toor in a 500 g pack — smaller household size.',
    '500 g pack', 'Unpolished', 3
  ),
  (
    'prd_toor_for', 'cat_pulses', 'Toor dal', 'Fortune', '1 kg', 'TOR-FORT-1',
    17200,
    'Fortune toor dal, 1 kg. Everyday cooker dal.',
    '1 kg pack', 'Polished', 3
  ),
  (
    'prd_oil', 'cat_oils', 'Groundnut oil', 'Fortune', '1 L', 'OIL-FORT-1',
    32000,
    'Cold-pressed groundnut oil. Clean fry, 1 litre bottle.',
    '1 L bottle', 'Cold-pressed', 2
  ),
  (
    'prd_oil_5', 'cat_oils', 'Groundnut oil', 'Fortune', '5 L', 'OIL-FORT-5',
    149000,
    'Fortune groundnut oil, 5 litre jar for the kitchen.',
    '5 L jar', 'Cold-pressed', 2
  ),
  (
    'prd_oil_saf', 'cat_oils', 'Groundnut oil', 'Saffola', '1 L', 'OIL-SAFF-1',
    35500,
    'Saffola refined groundnut oil, 1 litre.',
    '1 L bottle', 'Refined', 2
  ),
  (
    'prd_coffee', 'cat_drinks', 'Filter coffee', 'Bru', '500 g', 'CFF-BRU-500',
    27500,
    'Peaberry blend, dark roast. Meant for a South-Indian decoction.',
    '500 g tin', 'Dark roast', 2
  ),
  (
    'prd_coffee_n', 'cat_drinks', 'Filter coffee', 'Nescafe', '200 g', 'CFF-NES-200',
    18500,
    'Nescafe classic, 200 g — smaller tin, stronger cup.',
    '200 g tin', 'Classic', 2
  )
on conflict (id) do nothing;

insert into tags (id, status, product_id, batch_id) values
  ('NOK-K7M2', 'blank', null, 'B-DEMO-01'),
  ('NOK-N4Q8', 'blank', null, 'B-DEMO-01'),
  ('NOK-R3T6', 'blank', null, 'B-DEMO-01'),
  ('NOK-W9H1', 'blank', null, 'B-DEMO-01')
on conflict (id) do nothing;

insert into tags (id, status, product_id, batch_id, assigned_at) values
  ('NOK-A1T1', 'assigned', 'prd_atta',    'B-FLOOR-01', now()),
  ('NOK-A1T2', 'assigned', 'prd_atta',    'B-FLOOR-01', now()),
  ('NOK-A1T3', 'assigned', 'prd_atta',    'B-FLOOR-01', now()),
  ('NOK-A2T1', 'assigned', 'prd_atta_10', 'B-FLOOR-02', now()),
  ('NOK-A2T2', 'assigned', 'prd_atta_10', 'B-FLOOR-02', now()),
  ('NOK-A3T1', 'assigned', 'prd_atta_for','B-FLOOR-02', now()),
  ('NOK-A3T2', 'assigned', 'prd_atta_for','B-FLOOR-02', now()),
  ('NOK-D1T1', 'assigned', 'prd_toor',    'B-FLOOR-01', now()),
  ('NOK-D1T2', 'assigned', 'prd_toor',    'B-FLOOR-01', now()),
  ('NOK-D2T1', 'assigned', 'prd_toor_500','B-FLOOR-02', now()),
  ('NOK-D2T2', 'assigned', 'prd_toor_500','B-FLOOR-02', now()),
  ('NOK-D3T1', 'assigned', 'prd_toor_for','B-FLOOR-02', now()),
  ('NOK-O1T1', 'assigned', 'prd_oil',     'B-FLOOR-01', now()),
  ('NOK-O1T2', 'assigned', 'prd_oil',     'B-FLOOR-01', now()),
  ('NOK-O2T1', 'assigned', 'prd_oil_5',   'B-FLOOR-02', now()),
  ('NOK-O3T1', 'assigned', 'prd_oil_saf', 'B-FLOOR-02', now()),
  ('NOK-C1T1', 'assigned', 'prd_coffee',  'B-FLOOR-01', now()),
  ('NOK-C1T2', 'assigned', 'prd_coffee',  'B-FLOOR-01', now()),
  ('NOK-C2T1', 'assigned', 'prd_coffee_n','B-FLOOR-02', now()),
  ('NOK-C2T2', 'assigned', 'prd_coffee_n','B-FLOOR-02', now())
on conflict (id) do nothing;
