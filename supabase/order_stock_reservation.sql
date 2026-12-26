-- Catchus stock reservation, unpaid order expiry and sold-out products
-- Run after product_size_management.sql, commerce_extensions.sql and
-- new_arrival_management.sql. Safe to re-run.
--
-- Every order item now takes its stock when the order is placed. An order that
-- is not paid within 24 hours is cancelled and gives the stock back.
-- The unused public.place_order() still deducts stock by itself. Do not call it.

-- Orders with a voucher were rejected because the total ignored the discount.
alter table public.orders drop constraint if exists orders_total_valid;
alter table public.orders add constraint orders_total_valid
  check (total = greatest(subtotal + shipping_cost - discount_amount, 0));

comment on column public.order_items.size_stock_reserved is
  'True when placing the order took the stock, for products with and without sizes.';

create or replace function public.reserve_order_item_size_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_size text := nullif(upper(btrim(new.selected_size)), '');
  v_has_sizes boolean;
begin
  if new.product_id is null then return new; end if;

  select exists (
    select 1 from public.product_size_inventory
    where product_id = new.product_id and is_enabled = true
  ) into v_has_sizes;

  if v_has_sizes then
    if v_size is null then
      raise exception using errcode = '22023', message = 'A size must be selected.';
    end if;

    perform 1 from public.product_size_inventory
    where product_id = new.product_id and size = v_size and is_enabled = true
    for update;
    if not found then
      raise exception using errcode = '22023', message = 'Selected size is not available.';
    end if;

    update public.product_size_inventory
    set stock = stock - new.quantity
    where product_id = new.product_id
      and size = v_size
      and is_enabled = true
      and stock >= new.quantity;
    if not found then
      raise exception using errcode = '22023', message = 'Requested quantity exceeds available stock for the selected size.';
    end if;

    new.selected_size := v_size;
    update public.products
    set status = 'out_of_stock'
    where id = new.product_id and stock <= 0 and status = 'active';
  else
    if v_size is not null then
      raise exception using errcode = '22023', message = 'Selected size is not available.';
    end if;

    update public.products
    set stock = stock - new.quantity,
        status = case
          when stock - new.quantity <= 0 and status = 'active' then 'out_of_stock'
          else status
        end
    where id = new.product_id and stock >= new.quantity;
    if not found then
      raise exception using errcode = '22023', message = 'Jumlah produk di keranjang melebihi stok.';
    end if;
  end if;

  new.size_stock_reserved := true;
  return new;
end;
$function$;

-- A sold-out product goes back on sale as soon as it has stock again.
create or replace function public.reactivate_restocked_product()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if old.stock <= 0 and new.stock > 0 and new.status = 'out_of_stock' then
    new.status := 'active';
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_products_reactivate_restocked on public.products;
create trigger trg_products_reactivate_restocked
  before update of stock on public.products
  for each row execute function public.reactivate_restocked_product();

-- Cancels one order, gives back its stock and frees its voucher. The callers
-- check access and lock the order first.
create or replace function public.release_and_cancel_order(p_order_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders;
  v_item record;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.order_status in ('completed', 'cancelled') then
    raise exception using errcode = '22023', message = 'Invalid order status transition.';
  end if;

  for v_item in
    select product_id, selected_size, quantity, size_stock_reserved
    from public.order_items
    where order_id = p_order_id and product_id is not null
    order by product_id, selected_size
  loop
    if v_item.size_stock_reserved and v_item.selected_size is not null then
      update public.product_size_inventory
      set stock = stock + v_item.quantity
      where product_id = v_item.product_id and size = v_item.selected_size;
    elsif v_item.size_stock_reserved or v_order.payment_status = 'paid' then
      update public.products
      set stock = stock + v_item.quantity
      where id = v_item.product_id;
    end if;
  end loop;

  if v_order.voucher_id is not null then
    delete from public.voucher_usages where order_id = p_order_id;
    update public.vouchers
    set used_count = greatest(used_count - 1, 0)
    where id = v_order.voucher_id;
  end if;

  update public.orders set order_status = 'cancelled'
  where id = p_order_id returning * into v_order;
  return v_order;
end;
$function$;

create or replace function public.admin_update_order(
  p_order_id uuid,
  p_action text,
  p_rejection_reason text default null
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $function$
declare v_order public.orders;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Admin access required.';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Order not found.';
  end if;

  if p_action = 'approve_payment' and v_order.payment_status = 'waiting_verification' and v_order.order_status = 'waiting_verification' then
    update public.orders set payment_status = 'paid', order_status = 'paid', payment_rejection_reason = null
      where id = p_order_id returning * into v_order;
  elsif p_action = 'reject_payment' and v_order.payment_status = 'waiting_verification' and v_order.order_status = 'waiting_verification' then
    if nullif(btrim(p_rejection_reason), '') is null then
      raise exception using errcode = '22023', message = 'Alasan penolakan wajib diisi.';
    end if;
    update public.orders set payment_status = 'rejected', order_status = 'pending_payment',
      payment_rejection_reason = btrim(p_rejection_reason)
      where id = p_order_id returning * into v_order;
  elsif p_action = 'mark_processing' and v_order.order_status = 'paid' then
    update public.orders set order_status = 'processing' where id = p_order_id returning * into v_order;
  elsif p_action = 'mark_shipped' and v_order.order_status = 'processing' then
    update public.orders set order_status = 'shipped' where id = p_order_id returning * into v_order;
  elsif p_action = 'mark_completed' and v_order.order_status = 'shipped' then
    update public.orders set order_status = 'completed' where id = p_order_id returning * into v_order;
  elsif p_action = 'cancel_order' and v_order.order_status not in ('completed', 'cancelled') then
    v_order := public.release_and_cancel_order(p_order_id);
  else
    raise exception using errcode = '22023', message = 'Invalid order status transition.';
  end if;
  return v_order;
end;
$function$;

-- The 24 hours start at the last change, so a customer whose payment proof was
-- rejected gets a full day to send a new one.
create or replace function public.cancel_unpaid_orders()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order record;
  v_cancelled integer := 0;
begin
  for v_order in
    select id, order_number
    from public.orders
    where order_status = 'pending_payment'
      and payment_status in ('pending', 'rejected')
      and updated_at <= pg_catalog.now() - interval '24 hours'
    order by updated_at
    for update skip locked
  loop
    begin
      perform public.release_and_cancel_order(v_order.id);
      v_cancelled := v_cancelled + 1;
    exception when others then
      raise warning 'Unpaid order % was not cancelled: %', v_order.order_number, sqlerrm;
    end;
  end loop;
  return v_cancelled;
end;
$function$;

revoke all on function public.release_and_cancel_order(uuid) from public, anon, authenticated;
revoke all on function public.cancel_unpaid_orders() from public, anon, authenticated;
revoke all on function public.reactivate_restocked_product() from public, anon, authenticated;

select cron.schedule(
  'catchus-cancel-unpaid-orders',
  '*/10 * * * *',
  $cron$select public.cancel_unpaid_orders();$cron$
);

-- A New Arrival may sell out. Before, its last items could not be ordered.
create or replace function public.enforce_new_arrival_selection()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.featured then
    if new.status not in ('active', 'out_of_stock') then
      raise exception using errcode = '23514', message = 'new_arrival_active_required';
    end if;

    if nullif(btrim(new.new_arrival_image_url), '') is null then
      raise exception using errcode = '23514', message = 'new_arrival_thumbnail_required';
    end if;

    if tg_op = 'INSERT' or (tg_op = 'UPDATE' and old.featured is distinct from true) then
      -- Serialize competing selections so two admin sessions cannot both claim
      -- the final available slot at the same time.
      perform pg_advisory_xact_lock(hashtextextended('catchus-new-arrival-limit', 0));

      if (
        select count(*)
        from public.products
        where featured = true
          and id is distinct from new.id
      ) >= 2 then
        raise exception using errcode = '23514', message = 'new_arrival_limit_reached';
      end if;
    end if;
  end if;

  return new;
end;
$function$;

-- Sold-out products stay visible, so customers can still ask for a restock.
alter policy "Public read active products" on public.products
  using (status in ('active', 'out_of_stock'));
alter policy "Public read product images" on public.product_images
  using (exists (
    select 1 from public.products p
    where p.id = product_images.product_id and p.status in ('active', 'out_of_stock')
  ));
alter policy "Public read active product sizes" on public.product_size_inventory
  using (is_enabled = true and exists (
    select 1 from public.products
    where products.id = product_size_inventory.product_id
      and products.status in ('active', 'out_of_stock')
  ));
