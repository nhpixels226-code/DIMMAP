-- ============================================================
-- DIMMAP — Schema Supabase (Phase 1)
-- PostgreSQL 15+ / Supabase
-- ============================================================

-- ── EXTENSIONS ──────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ── TYPES ───────────────────────────────────────────────────
create type user_role as enum ('technicien', 'fournisseur', 'admin');
create type subscription_tier as enum ('bronze', 'silver', 'gold');
create type subscription_status as enum ('active', 'expired', 'cancelled');
create type project_status as enum ('draft', 'completed', 'archived');
create type sync_status as enum ('local', 'synced', 'conflict');

-- ── 1. PROFILES ─────────────────────────────────────────────
-- Extends auth.users. Created via trigger on signup.
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        user_role not null default 'technicien',
  full_name   text,
  phone       text,
  city        text,
  country     text default 'BF',
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles: lecture propre"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Profiles: mise a jour propre"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Profiles: admin lecture tout"
  on public.profiles for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- Trigger: auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    coalesce(
      (new.raw_user_meta_data->>'role')::user_role,
      'technicien'
    ),
    coalesce(new.raw_user_meta_data->>'full_name', '')
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger: updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ── 2. PROJECTS ─────────────────────────────────────────────
-- Solar sizing projects (synced from client localStorage)
create table public.projects (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  client_id     text not null,
  name          text not null,
  status        project_status not null default 'draft',
  sync_status   sync_status not null default 'synced',
  install_type  text not null default 'offgrid',
  input_data    jsonb not null default '{}',
  results_data  jsonb,
  cost_data     jsonb,
  client_updated_at timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, client_id)
);

alter table public.projects enable row level security;

create policy "Projects: CRUD propre"
  on public.projects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Projects: admin lecture tout"
  on public.projects for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

create index idx_projects_user on public.projects (user_id);
create index idx_projects_client_id on public.projects (user_id, client_id);

create trigger projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- ── 3. SUPPLIERS ────────────────────────────────────────────
-- Business profile for suppliers (linked to profiles)
create table public.suppliers (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null unique references public.profiles(id) on delete cascade,
  business_name text not null,
  description   text,
  phone         text,
  email         text,
  address       text,
  city          text,
  logo_url      text,
  website       text,
  is_verified   boolean not null default false,
  rating_avg    numeric(2,1) not null default 0,
  rating_count  integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.suppliers enable row level security;

create policy "Suppliers: lecture publique"
  on public.suppliers for select
  using (true);

create policy "Suppliers: modification propre"
  on public.suppliers for update
  using (auth.uid() = user_id);

create policy "Suppliers: insertion propre"
  on public.suppliers for insert
  with check (auth.uid() = user_id);

create trigger suppliers_updated_at
  before update on public.suppliers
  for each row execute function public.set_updated_at();

-- ── 4. PRODUCTS ─────────────────────────────────────────────
-- Supplier product catalog
create table public.products (
  id            uuid primary key default uuid_generate_v4(),
  supplier_id   uuid not null references public.suppliers(id) on delete cascade,
  category      text not null,
  brand         text,
  model         text not null,
  description   text,
  specs         jsonb not null default '{}',
  price_fcfa    integer not null,
  currency      text not null default 'XOF',
  in_stock      boolean not null default true,
  image_url     text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.products enable row level security;

create policy "Products: lecture publique"
  on public.products for select
  using (true);

create policy "Products: modification par fournisseur"
  on public.products for all
  using (
    exists (
      select 1 from public.suppliers s
      where s.id = products.supplier_id and s.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.suppliers s
      where s.id = products.supplier_id and s.user_id = auth.uid()
    )
  );

create index idx_products_supplier on public.products (supplier_id);
create index idx_products_category on public.products (category);

create trigger products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- ── 5. REVIEWS ──────────────────────────────────────────────
create table public.reviews (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  supplier_id   uuid not null references public.suppliers(id) on delete cascade,
  product_id    uuid references public.products(id) on delete set null,
  rating        smallint not null check (rating between 1 and 5),
  comment       text,
  created_at    timestamptz not null default now(),
  unique (user_id, supplier_id, product_id)
);

alter table public.reviews enable row level security;

create policy "Reviews: lecture publique"
  on public.reviews for select
  using (true);

create policy "Reviews: creation par technicien"
  on public.reviews for insert
  with check (auth.uid() = user_id);

create policy "Reviews: suppression propre"
  on public.reviews for delete
  using (auth.uid() = user_id);

-- ── 6. SUBSCRIPTIONS ────────────────────────────────────────
create table public.subscriptions (
  id              uuid primary key default uuid_generate_v4(),
  supplier_id     uuid not null references public.suppliers(id) on delete cascade,
  tier            subscription_tier not null default 'bronze',
  status          subscription_status not null default 'active',
  started_at      timestamptz not null default now(),
  expires_at      timestamptz,
  payment_ref     text,
  amount_fcfa     integer not null default 0,
  created_at      timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

create policy "Subscriptions: lecture propre"
  on public.subscriptions for select
  using (
    exists (
      select 1 from public.suppliers s
      where s.id = subscriptions.supplier_id and s.user_id = auth.uid()
    )
  );

create policy "Subscriptions: admin lecture tout"
  on public.subscriptions for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- ── 7. AD PLACEMENTS ────────────────────────────────────────
create table public.ad_placements (
  id              uuid primary key default uuid_generate_v4(),
  supplier_id     uuid not null references public.suppliers(id) on delete cascade,
  slot            text not null,
  image_url       text,
  link_url        text,
  is_active       boolean not null default true,
  impressions     integer not null default 0,
  clicks          integer not null default 0,
  starts_at       timestamptz not null default now(),
  ends_at         timestamptz,
  created_at      timestamptz not null default now()
);

alter table public.ad_placements enable row level security;

create policy "Ads: lecture publique actives"
  on public.ad_placements for select
  using (is_active = true);

create policy "Ads: gestion par fournisseur"
  on public.ad_placements for all
  using (
    exists (
      select 1 from public.suppliers s
      where s.id = ad_placements.supplier_id and s.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.suppliers s
      where s.id = ad_placements.supplier_id and s.user_id = auth.uid()
    )
  );

-- ── FONCTIONS UTILITAIRES ───────────────────────────────────

-- Rafraichir la note moyenne du fournisseur
create or replace function public.refresh_supplier_rating()
returns trigger as $$
begin
  update public.suppliers
  set
    rating_avg = coalesce((
      select avg(rating)::numeric(2,1)
      from public.reviews
      where supplier_id = coalesce(new.supplier_id, old.supplier_id)
    ), 0),
    rating_count = (
      select count(*)
      from public.reviews
      where supplier_id = coalesce(new.supplier_id, old.supplier_id)
    )
  where id = coalesce(new.supplier_id, old.supplier_id);
  return null;
end;
$$ language plpgsql security definer;

create trigger refresh_rating_on_review
  after insert or update or delete on public.reviews
  for each row execute function public.refresh_supplier_rating();
