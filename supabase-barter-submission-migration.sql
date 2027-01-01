-- Applied to Supabase project iisfpfoeunrqmhpzjskv.
-- 20270101090000_fix_barter_submission_atomic_and_value
alter table public.barter_listings
  add column if not exists estimated_value_toman bigint
  check (estimated_value_toman is null or estimated_value_toman >= 0);

create or replace function public.submit_barter_listing(
  p_listing jsonb,
  p_contact jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_id uuid;
begin
  v_id := coalesce(nullif(p_listing->>'id', '')::uuid, gen_random_uuid());

  insert into public.barter_listings (
    id, title, category, description, offered_quantity, offered_unit,
    wanted_items, estimated_value_toman, province, city, country, status
  ) values (
    v_id,
    btrim(p_listing->>'title'),
    btrim(p_listing->>'category'),
    p_listing->>'description',
    nullif(p_listing->>'offered_quantity', '')::numeric,
    nullif(btrim(p_listing->>'offered_unit'), ''),
    p_listing->>'wanted_items',
    nullif(p_listing->>'estimated_value_toman', '')::bigint,
    btrim(p_listing->>'province'),
    btrim(p_listing->>'city'),
    'ایران',
    'pending'
  );

  insert into public.barter_listing_contacts (listing_id, contact_name, phone)
  values (v_id, btrim(p_contact->>'contact_name'), p_contact->>'phone');

  return v_id;
end;
$function$;

revoke all on function public.submit_barter_listing(jsonb, jsonb) from public;
grant execute on function public.submit_barter_listing(jsonb, jsonb) to anon, authenticated;

-- 20270101090100_allow_detailed_industrial_wanted_items
alter table public.barter_listings drop constraint if exists barter_listings_wanted_items_check;
alter table public.barter_listings
  add constraint barter_listings_wanted_items_check
  check (char_length(wanted_items) >= 3 and char_length(wanted_items) <= 1500);
