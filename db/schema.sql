-- App tables. Better Auth's own tables (user, session, account, verification)
-- are created by `npx auth@latest migrate`. Run this after it: npm run db:migrate

create table if not exists design (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null references "user"(id) on delete cascade,
  product_id  text not null,
  state       jsonb not null,        -- SavedDesign: design, color, texts, photo, zoom, pan
  thumb       text not null,         -- small JPEG data URL for listings
  updated_at  timestamptz not null default now()
);
create index if not exists design_user_idx on design (user_id, updated_at desc);

create table if not exists "order" (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null references "user"(id) on delete cascade,
  items       jsonb not null,        -- [{productId, name, design, color, qty, price, print, thumb}]
  total       integer not null check (total >= 0),
  status      text not null default 'awaiting_payment'
              check (status in ('awaiting_payment', 'paid', 'printing', 'shipped', 'cancelled')),
  full_name   text not null,
  phone       text not null,
  address     text not null,
  created_at  timestamptz not null default now()
);
create index if not exists order_user_idx on "order" (user_id, created_at desc);

-- Admin overrides for the code-defined catalogue (lib/products.ts). No row = defaults.
create table if not exists product_setting (
  id          text primary key,      -- product id
  price       integer check (price >= 0),  -- null = catalogue price
  hidden      boolean not null default false,
  updated_at  timestamptz not null default now()
);

-- Premade inside-page designs for books. Customers pick one; they can't edit it.
-- Seeded by scripts/seed-insides.mjs; spec is drawn by drawInside() in lib/render.ts.
create table if not exists inside_design (
  id          text primary key,
  book        text not null check (book in ('notebook', 'album')),
  name        text not null,
  name_mn     text not null,
  spec        jsonb not null,
  sort        integer not null default 0,
  hidden      boolean not null default false
);

-- Admin-uploaded preview photo (Blob path previews/<uuid>.jpg) shown instead of the drawn preview.
alter table product_setting add column if not exists image text;
