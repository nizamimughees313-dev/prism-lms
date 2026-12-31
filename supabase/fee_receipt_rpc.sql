-- Prism LMS — Manual fee receipt submission (JazzCash / EasyPaisa / Raast / bank / cash)
-- Idempotent migration: safe to paste into the Supabase SQL Editor and run once
-- (running again is harmless). Students submit a receipt for their OWN pending
-- fee via a SECURITY DEFINER RPC, so the fee_records RLS write policy stays
-- admin-only and students still cannot mark themselves paid.

alter table public.fee_records
  add column if not exists receipt_reference text;
alter table public.fee_records
  add column if not exists receipt_submitted_at timestamptz;

create or replace function public.submit_fee_receipt(
  p_fee_id uuid,
  p_method text,
  p_receipt_url text,
  p_reference text
)
returns public.fee_records
language plpgsql
security definer
set search_path = public
as $$
declare
  v_method text := lower(trim(coalesce(p_method, '')));
  v_url text := nullif(trim(coalesce(p_receipt_url, '')), '');
  v_ref text := nullif(trim(coalesce(p_reference, '')), '');
  v_row public.fee_records;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if v_method not in ('jazzcash', 'easypaisa', 'raast', 'bank_transfer', 'cash', 'manual') then
    raise exception 'invalid payment method: %', v_method using errcode = '22023';
  end if;

  if v_url is not null and v_url !~* '^https://' then
    raise exception 'receipt_url must start with https://' using errcode = '22023';
  end if;

  if v_ref is not null and length(v_ref) > 120 then
    raise exception 'receipt reference too long (max 120 characters)' using errcode = '22023';
  end if;

  if v_ref is null and v_url is null then
    raise exception 'provide a transaction reference or a receipt link' using errcode = '22023';
  end if;

  update public.fee_records
     set method = v_method,
         provider = v_method,
         receipt_url = v_url,
         receipt_reference = v_ref,
         receipt_submitted_at = timezone('utc', now()),
         verified_by = null,
         verified_at = null
   where id = p_fee_id
     and user_id = auth.uid()
     and status = 'pending'
  returning * into v_row;

  if not found then
    raise exception 'fee record not found, not yours, or not pending' using errcode = '42501';
  end if;

  return v_row;
end;
$$;

revoke all on function public.submit_fee_receipt(uuid, text, text, text) from public;
revoke all on function public.submit_fee_receipt(uuid, text, text, text) from anon;
grant execute on function public.submit_fee_receipt(uuid, text, text, text) to authenticated;
