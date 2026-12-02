begin;

-- Share the origin-seeding lock with the earlier seed migration.
select pg_advisory_xact_lock(hashtextextended('seed_serialized_card_origin_stories', 0));

do $$
begin
  if (select count(*) from public.artifacts where id in (
    'M-0001', 'A-0001', 'R-0001', 'F-0001', 'H-0001', 'S-0001', 'D-0001'
  )) <> 7 then
    raise exception 'All seven original card designs must exist';
  end if;

  if exists (
    select original.id
    from (values
      ('M-0001'), ('A-0001'), ('R-0001'), ('F-0001'),
      ('H-0001'), ('S-0001'), ('D-0001')
    ) as original(id)
    left join public.stories s on s.artifact_id = original.id
      and s.event = 'Origin Story'
      and s.traveler_name = 'The Merchant of Mischief'
    group by original.id
    having count(s.id) <> 1
  ) then
    raise exception 'Expected exactly one Merchant origin per original design';
  end if;
end
$$;

-- Append only missing cards. Existing metadata and display positions stay intact.
with candidates as (
  select
    left(original.id, 1) || '-' || lpad(serial.n::text, 4, '0') as id,
    original.type, original.name, original.quest, original.image_url,
    original.relic_title, original.display_order as family_order, serial.n
  from public.artifacts original
  cross join generate_series(2, 15) as serial(n)
  where original.id in (
    'M-0001', 'A-0001', 'R-0001', 'F-0001', 'H-0001', 'S-0001', 'D-0001'
  )
), missing as (
  select c.* from candidates c
  where not exists (select 1 from public.artifacts a where a.id = c.id)
)
insert into public.artifacts (
  id, type, name, quest, image_url, relic_title, display_order
)
select
  id, type, name, quest, image_url, relic_title,
  (coalesce((select max(display_order) from public.artifacts), 0)
    + row_number() over (order by family_order, n))::integer
from missing
on conflict (id) do nothing;

-- Seed only the origin, with its original date so it stays Chapter 1.
-- No traveler chapters, keeper credentials, echoes, or subscriptions are copied.
insert into public.stories (
  artifact_id, event, traveler_name, instagram_handle, story,
  photo_path, next_destination, message_to_future_holders, created_at
)
select
  target.id, origin.event, origin.traveler_name, origin.instagram_handle,
  origin.story, origin.photo_path, origin.next_destination,
  origin.message_to_future_holders, origin.created_at
from public.stories origin
cross join generate_series(2, 15) as serial(n)
join public.artifacts target
  on target.id = left(origin.artifact_id, 1) || '-' || lpad(serial.n::text, 4, '0')
where origin.artifact_id in (
  'M-0001', 'A-0001', 'R-0001', 'F-0001', 'H-0001', 'S-0001', 'D-0001'
)
  and origin.event = 'Origin Story'
  and origin.traveler_name = 'The Merchant of Mischief'
  and not exists (
    select 1 from public.stories existing
    where existing.artifact_id = target.id and existing.event = 'Origin Story'
  );

commit;
