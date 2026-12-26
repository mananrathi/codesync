-- CodeSync 3.6. Run once after 001 and 002.
begin;
alter table public.rooms add column channel_epoch uuid;
alter table public.room_members add column display_name text, add column last_opened_at timestamptz;
-- Keep personal preferences separate from the shared roster.
create table public.room_stars(
  room_id uuid, user_id uuid default auth.uid(),
  primary key(room_id,user_id),
  foreign key(room_id,user_id) references public.room_members(room_id,user_id) on delete cascade
);
alter table public.room_stars enable row level security;
revoke all on public.room_stars from public,anon,authenticated;
grant select,delete on public.room_stars to authenticated;
grant insert(room_id) on public.room_stars to authenticated;
create policy personal on public.room_stars for all to authenticated
using(user_id=auth.uid()) with check(user_id=auth.uid());

create or replace function public.topic_role(t text) returns text language sql stable security definer set search_path='' as
$$ select m.role from public.room_members m join public.rooms r on r.id=m.room_id
 where m.user_id=auth.uid() and t='room:'||r.id||coalesce(':'||r.channel_epoch,'') $$;

create function public.manage_room(p_room uuid,p_action text,p_target uuid default null,p_value text default null)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); proprietor uuid; mine text;
begin
 select owner into proprietor from public.rooms where id=p_room for update;
 mine:=public.my_role(p_room);
 if who is null or mine is null then raise 'Room no longer available'; end if;
 if p_action='visit' then
  update public.room_members set display_name=left(btrim(p_value),30),last_opened_at=now()
  where room_id=p_room and user_id=who;
  return;
 elsif p_action='leave' then
  if mine='host' or who=proprietor then raise 'Hosts cannot leave'; end if;
  p_target:=who;
 elsif who<>proprietor or mine<>'host' then raise 'Host only';
 elsif p_action='rename' then
  update public.rooms set name=btrim(p_value) where id=p_room;
  return;
 elsif p_action='delete' then
  delete from public.rooms where id=p_room;
  return;
 elsif p_action='rotate' then
  update public.rooms set code=encode(extensions.gen_random_bytes(8),'hex') where id=p_room;
  return;
 elsif p_target is null or p_target=proprietor then raise 'Choose another member';
 end if;
 if p_action in ('editor','viewer') then
  update public.room_members set role=p_action where room_id=p_room and user_id=p_target and role<>'host';
 elsif p_action in ('remove','leave') then
  delete from public.room_members where room_id=p_room and user_id=p_target and role<>'host';
 else raise 'Unknown action';
 end if;
 if not found then raise 'Member unavailable'; end if;
 update public.rooms set channel_epoch=gen_random_uuid(),
 code=case when p_action in ('remove','leave') then encode(extensions.gen_random_bytes(8),'hex') else code end where id=p_room;
end $$;
revoke execute on function public.manage_room(uuid,text,uuid,text) from public,anon;
grant execute on function public.manage_room(uuid,text,uuid,text) to authenticated;
commit;
