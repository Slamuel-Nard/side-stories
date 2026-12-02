begin;

-- Add independent serials without copying any chapters or changing existing cards.
do $$
begin
  if (select count(*) from public.artifacts where id in ('R-0001', 'F-0001', 'A-0001')) <> 3 then
    raise exception 'Original Yuhosha, Visitor, and Intergalactic Guide cards must exist';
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
  ('R-0004', 'R-0001', 12),
  ('F-0004', 'F-0001', 13),
  ('A-0002', 'A-0001', 14),
  ('A-0003', 'A-0001', 15),
  ('A-0004', 'A-0001', 16)
) as cards(id, original_id, display_order)
join public.artifacts as original on original.id = cards.original_id
on conflict (id) do nothing;

commit;
