create extension if not exists pgcrypto with schema extensions;
create table public.rooms(id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 1 and 60),
 code text unique not null default encode(extensions.gen_random_bytes(8),'hex'), owner uuid not null references auth.users on delete cascade,
 max_members int not null default 5 check(max_members between 1 and 10), created_at timestamptz not null default now());
create table public.room_members(room_id uuid references public.rooms on delete cascade, user_id uuid references auth.users on delete cascade,
 role text not null check(role in('host','editor','viewer')), primary key(room_id,user_id));
create table public.document_updates(id bigint generated always as identity primary key, room_id uuid not null references public.rooms on delete cascade,
 data text not null check(length(data)<200000), created_at timestamptz not null default now());
create index on public.document_updates(room_id,id);

create function public.my_role(r uuid) returns text language sql stable security definer set search_path='' as
$$ select role from public.room_members where room_id=r and user_id=auth.uid() $$;

create function public.create_room(room_name text) returns json language plpgsql security definer set search_path='' as $$
declare r public.rooms; begin
 if auth.uid() is null then raise 'Sign in first'; end if;
 if (select count(*) from public.rooms where owner=auth.uid())>=10 then raise 'Room limit reached'; end if;
 insert into public.rooms(name,owner) values(room_name,auth.uid()) returning * into r;
 insert into public.room_members values(r.id,auth.uid(),'host');
 return json_build_object('room_id',r.id,'code',r.code,'role','host'); end $$;

create function public.join_room(invite text) returns json language plpgsql security definer set search_path='' as $$
declare r public.rooms; begin
 if auth.uid() is null then raise 'Sign in first'; end if;
 select * into r from public.rooms where code=lower(invite) for update; -- lock makes the size limit atomic
 if not found then raise 'Invalid invitation'; end if;
 if public.my_role(r.id) is null then
  if (select count(*) from public.room_members where room_id=r.id)>=r.max_members then raise 'Room is full'; end if;
  insert into public.room_members values(r.id,auth.uid(),'editor');
 end if;
 return json_build_object('room_id',r.id,'code',r.code,'role',public.my_role(r.id)); end $$;

alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.document_updates enable row level security;
create policy r on public.rooms for select to authenticated using(public.my_role(id) is not null);
create policy m on public.room_members for select to authenticated using(public.my_role(room_id) is not null);
create policy dr on public.document_updates for select to authenticated using(public.my_role(room_id) is not null);
create policy dw on public.document_updates for insert to authenticated with check(public.my_role(room_id) in('host','editor'));
revoke all on public.rooms,public.room_members,public.document_updates from anon,authenticated;
grant select on public.rooms,public.room_members,public.document_updates to authenticated;
grant insert on public.document_updates to authenticated;
revoke execute on function public.create_room,public.join_room,public.my_role from public,anon;
grant execute on function public.create_room,public.join_room,public.my_role to authenticated;

create function public.topic_role(t text) returns text language sql stable security definer set search_path='' as
$$ select role from public.room_members where 'room:'||room_id=t and user_id=auth.uid() $$;
create policy rt_read on realtime.messages for select to authenticated using(public.topic_role(realtime.topic()) is not null);
create policy rt_write on realtime.messages for insert to authenticated with check(public.topic_role(realtime.topic()) in('host','editor'));
