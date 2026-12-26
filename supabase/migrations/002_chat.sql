-- CodeSync V3.3. Run once after 001_init.sql in the same Supabase project.
begin;
create table public.room_chat (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  sender uuid not null default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 1 and 30),
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index chat_recent on public.room_chat(room_id,id desc);
create index chat_rate on public.room_chat(sender,created_at desc);
alter table public.room_chat enable row level security;
revoke all on public.room_chat from public,anon,authenticated;
grant select,delete on public.room_chat to authenticated;
grant insert(room_id,display_name,body) on public.room_chat to authenticated;
create policy chat_read on public.room_chat for select to authenticated
  using (public.my_role(room_id) is not null);
create policy chat_send on public.room_chat for insert to authenticated
  with check (sender=auth.uid() and public.my_role(room_id) in ('host','editor'));
create policy chat_remove on public.room_chat for delete to authenticated
  using (public.my_role(room_id)='host' or
         (sender=auth.uid() and public.my_role(room_id) is not null));

create function public.limit_room_chat() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.sender::text, 7));
  if (select count(*) from public.room_chat
      where sender=new.sender and created_at>now()-interval '10 seconds')>=8 then
    raise exception 'Slow down and try again in a few seconds.';
  end if;
  return new;
end $$;
revoke execute on function public.limit_room_chat() from public,anon,authenticated;
create trigger chat_throttle before insert on public.room_chat
for each row execute function public.limit_room_chat();
commit;
