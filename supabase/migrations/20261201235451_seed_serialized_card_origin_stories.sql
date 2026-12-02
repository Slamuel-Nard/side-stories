begin;

-- Prevent simultaneous reruns from inserting duplicate origins.
select pg_advisory_xact_lock(hashtextextended('seed_serialized_card_origin_stories', 0));

do $$
begin
  if exists (
    select original.id
    from (values ('A-0001'), ('F-0001'), ('R-0001')) as original(id)
    left join public.stories s on s.artifact_id = original.id
      and s.event = 'Origin Story'
      and s.traveler_name = 'The Merchant of Mischief'
    group by original.id
    having count(s.id) <> 1
  ) then
    raise exception 'Expected exactly one Merchant origin story per original card';
  end if;

  if (select count(*) from public.artifacts where id in (
    'A-0002', 'A-0003', 'A-0004',
    'F-0002', 'F-0003', 'F-0004',
    'R-0002', 'R-0003', 'R-0004'
  )) <> 9 then
    raise exception 'All nine serialized cards must exist before copying their origins';
  end if;
end
$$;

-- New story IDs are generated normally. Original dates keep the lore first.
-- Copy public chapter fields only, never keeper codes, echoes, or subscriptions.
insert into public.stories (
  artifact_id, event, traveler_name, instagram_handle, story,
  photo_path, next_destination, message_to_future_holders, created_at
)
select
  cards.id, origin.event, origin.traveler_name, origin.instagram_handle,
  origin.story, origin.photo_path, origin.next_destination,
  origin.message_to_future_holders, origin.created_at
from (values
  ('A-0002', 'A-0001'), ('A-0003', 'A-0001'), ('A-0004', 'A-0001'),
  ('F-0002', 'F-0001'), ('F-0003', 'F-0001'), ('F-0004', 'F-0001'),
  ('R-0002', 'R-0001'), ('R-0003', 'R-0001'), ('R-0004', 'R-0001')
) as cards(id, original_id)
join public.stories origin on origin.artifact_id = cards.original_id
  and origin.event = 'Origin Story'
  and origin.traveler_name = 'The Merchant of Mischief'
where not exists (
  select 1 from public.stories existing
  where existing.artifact_id = cards.id and existing.event = 'Origin Story'
);

commit;
