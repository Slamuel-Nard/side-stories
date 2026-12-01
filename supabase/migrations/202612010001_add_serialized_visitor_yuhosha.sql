begin;

-- Copy only card metadata. Each new serial starts with its own empty history.
-- Fail explicitly if this database is missing either original card.
do $$
begin
  if (select count(*) from public.artifacts where id in ('F-0001', 'R-0001')) <> 2 then
    raise exception 'Original Visitor F-0001 and Yuhosha R-0001 must exist before adding serialized cards';
  end if;
end
$$;

insert into public.artifacts (
  id, type, name, quest, image_url, relic_title, display_order
)
select
  cards.id,
  original.type,
  original.name,
  original.quest,
  original.image_url,
  original.relic_title,
  cards.display_order
from (values
  ('F-0002', 'F-0001', 8),
  ('F-0003', 'F-0001', 9),
  ('R-0002', 'R-0001', 10),
  ('R-0003', 'R-0001', 11)
) as cards(id, original_id, display_order)
join public.artifacts as original on original.id = cards.original_id
on conflict (id) do nothing;

commit;
