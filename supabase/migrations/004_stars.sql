-- Safe to skip if already applied by hand.
do $$
begin
 if not exists(select 1 from pg_constraint where conrelid='public.room_stars'::regclass and confrelid='public.rooms'::regclass and contype='f') then
 alter table public.room_stars add constraint room_stars_room_id_fkey foreign key(room_id) references public.rooms(id) on delete cascade;
 end if;
end $$;
notify pgrst, 'reload schema';
