begin;

alter table private.keeper_codes
  alter column story_id type text using story_id::text;

alter table public.story_echoes
  alter column story_id type text using story_id::text,
  alter column keeper_story_id type text using keeper_story_id::text;

drop function if exists public.submit_keeper_echo(
  text, text, bigint, text, text, text
);

drop function if exists public.submit_keeper_echo(
  text, text, text, text, text, text
);

create or replace function public.submit_story(
  p_artifact_id text,
  p_event text,
  p_fingerprint text,
  p_instagram_handle text,
  p_keeper_code_hash text,
  p_keeper_label text,
  p_message_to_future_holders text,
  p_next_destination text,
  p_photo_path text,
  p_story text,
  p_traveler_name text
)
returns text
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  current_rate private.submission_rate_limits%rowtype;
  new_story_id text;
begin
  if not exists (
    select 1
    from public.artifacts
    where id = p_artifact_id
  ) then
    return 'artifact_not_found';
  end if;

  if p_keeper_code_hash is null or length(p_keeper_code_hash) < 32 then
    raise exception 'Invalid keeper code hash';
  end if;

  if p_photo_path is not null
    and p_photo_path !~ '^standard/[A-Za-z0-9_-]+/[0-9a-f-]{36}\.(jpg|png|webp)$'
  then
    raise exception 'Invalid chapter photo path';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_fingerprint, 0));

  select *
  into current_rate
  from private.submission_rate_limits
  where fingerprint = p_fingerprint
  for update;

  if not found then
    insert into private.submission_rate_limits (
      fingerprint,
      window_started_at,
      accepted_count
    )
    values (p_fingerprint, now(), 1);
  elsif current_rate.window_started_at <= now() - interval '15 minutes' then
    update private.submission_rate_limits
    set
      window_started_at = now(),
      accepted_count = 1
    where fingerprint = p_fingerprint;
  elsif current_rate.accepted_count >= 3 then
    return 'rate_limited';
  else
    update private.submission_rate_limits
    set accepted_count = accepted_count + 1
    where fingerprint = p_fingerprint;
  end if;

  insert into public.stories (
    artifact_id,
    event,
    traveler_name,
    instagram_handle,
    story,
    photo_path,
    next_destination,
    message_to_future_holders
  )
  values (
    p_artifact_id,
    p_event,
    p_traveler_name,
    p_instagram_handle,
    p_story,
    p_photo_path,
    p_next_destination,
    p_message_to_future_holders
  )
  returning id::text into new_story_id;

  insert into private.keeper_codes (
    scope,
    artifact_id,
    story_id,
    code_hash,
    keeper_label
  )
  values (
    'standard',
    p_artifact_id,
    new_story_id,
    p_keeper_code_hash,
    p_keeper_label
  );

  return 'accepted';
end;
$$;

revoke all on function public.submit_story(
  text, text, text, text, text, text, text, text, text, text, text
) from public, anon, authenticated;

grant execute on function public.submit_story(
  text, text, text, text, text, text, text, text, text, text, text
) to service_role;

create or replace function public.submit_keeper_echo(
  p_scope text,
  p_artifact_id text,
  p_story_id text,
  p_code_hash text,
  p_echo text,
  p_fingerprint text
)
returns text
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  current_rate private.echo_rate_limits%rowtype;
  keeper private.keeper_codes%rowtype;
begin
  if p_scope not in ('standard', 'alpha') then
    return 'invalid_code';
  end if;

  if length(trim(coalesce(p_echo, ''))) < 1
    or length(trim(coalesce(p_echo, ''))) > 500
  then
    raise exception 'Invalid echo length';
  end if;

  select *
  into keeper
  from private.keeper_codes
  where scope = p_scope
    and artifact_id = p_artifact_id
    and code_hash = p_code_hash;

  if not found then
    return 'invalid_code';
  end if;

  if p_scope = 'standard' then
    if not exists (
      select 1
      from public.stories
      where id::text = p_story_id
        and artifact_id = p_artifact_id
    ) then
      return 'story_not_found';
    end if;
  else
    if p_story_id !~ '^[0-9]+$' or keeper.story_id !~ '^[0-9]+$' then
      return 'story_not_found';
    end if;

    if not exists (
      select 1
      from public.alpha_stories
      where id = p_story_id::bigint
        and artifact_id = p_artifact_id
    ) then
      return 'story_not_found';
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('echo:' || p_fingerprint, 0));

  select *
  into current_rate
  from private.echo_rate_limits
  where fingerprint = p_fingerprint
  for update;

  if not found then
    insert into private.echo_rate_limits (
      fingerprint,
      window_started_at,
      accepted_count
    )
    values (p_fingerprint, now(), 1);
  elsif current_rate.window_started_at <= now() - interval '15 minutes' then
    update private.echo_rate_limits
    set
      window_started_at = now(),
      accepted_count = 1
    where fingerprint = p_fingerprint;
  elsif current_rate.accepted_count >= 10 then
    return 'rate_limited';
  else
    update private.echo_rate_limits
    set accepted_count = accepted_count + 1
    where fingerprint = p_fingerprint;
  end if;

  if p_scope = 'standard' then
    insert into public.story_echoes (
      artifact_id,
      story_id,
      keeper_story_id,
      keeper_label,
      echo
    )
    values (
      p_artifact_id,
      p_story_id,
      keeper.story_id,
      keeper.keeper_label,
      trim(p_echo)
    );
  else
    insert into public.alpha_story_echoes (
      artifact_id,
      story_id,
      keeper_story_id,
      keeper_label,
      echo
    )
    values (
      p_artifact_id,
      p_story_id::bigint,
      keeper.story_id::bigint,
      keeper.keeper_label,
      trim(p_echo)
    );
  end if;

  return 'accepted';
end;
$$;

revoke all on function public.submit_keeper_echo(
  text, text, text, text, text, text
) from public, anon, authenticated;

grant execute on function public.submit_keeper_echo(
  text, text, text, text, text, text
) to service_role, anon, authenticated;

commit;
