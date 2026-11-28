create or replace function public.get_zones_geojson()
returns table (
  id text,
  version integer,
  kind text,
  severity text,
  warn_buffer_m real,
  geometry jsonb,
  valid_from timestamptz,
  valid_to timestamptz,
  status text,
  updated_at timestamptz
)
language sql
stable
security invoker
set search_path = public, extensions, pg_temp
as $$
  select
    z.id,
    z.version,
    z.kind,
    z.severity,
    z.warn_buffer_m,
    public.st_asgeojson(z.geom)::jsonb,
    z.valid_from,
    z.valid_to,
    z.status,
    z.updated_at
  from public.zone as z
  order by z.updated_at desc, z.id;
$$;

create or replace function public.get_current_positions()
returns table (
  device_id text,
  worker_id uuid,
  full_name text,
  role_title text,
  company text,
  shift_start timestamptz,
  shift_end timestamptz,
  battery integer,
  last_seen timestamptz,
  zones_version_synced integer,
  device_state text,
  ts timestamptz,
  geometry jsonb,
  acc real
)
language sql
stable
security invoker
set search_path = public, extensions, pg_temp
as $$
  select distinct on (f.device_id)
    f.device_id,
    w.id,
    w.full_name,
    w.role_title,
    w.company,
    a.shift_start,
    a.shift_end,
    d.battery,
    d.last_seen,
    d.zones_version_synced,
    d.state,
    f.ts,
    public.st_asgeojson(f.geom)::jsonb,
    f.acc
  from public.fix_log as f
  join public.assignment as a
    on a.device_id = f.device_id
   and a.shift_start <= now()
   and (a.shift_end is null or a.shift_end > now())
  join public.worker as w
    on w.id = a.worker_id
   and w.active
  join public.device as d
    on d.id = f.device_id
  where f.ts >= now() - interval '15 minutes'
  order by f.device_id, f.ts desc, a.shift_start desc;
$$;

create or replace function public.get_recent_safety_events()
returns table (
  event_id uuid,
  device_id text,
  seq bigint,
  type text,
  zone_id text,
  zone_version integer,
  ts timestamptz,
  geometry jsonb,
  acc real,
  device_state text,
  battery integer,
  received_at timestamptz
)
language sql
stable
security invoker
set search_path = public, extensions, pg_temp
as $$
  select
    e.event_id,
    e.device_id,
    e.seq,
    e.type,
    e.zone_id,
    e.zone_version,
    e.ts,
    case when e.geom is null then null else public.st_asgeojson(e.geom)::jsonb end,
    e.acc,
    e.device_state,
    e.battery,
    e.received_at
  from public.event as e
  where e.ts >= now() - interval '24 hours'
  order by e.ts desc, e.seq desc
  limit 100;
$$;

create or replace function public.publish_zone(
  p_id text,
  p_kind text,
  p_severity text,
  p_warn_buffer_m real,
  p_geometry jsonb
)
returns void
language plpgsql
security invoker
set search_path = public, extensions, pg_temp
as $$
declare
  current_zone public.zone%rowtype;
  next_geometry public.geometry(MultiPolygon, 4326);
  next_version integer;
begin
  if p_id is null or btrim(p_id) = '' then
    raise exception 'Zone ID is required.';
  end if;

  if p_kind not in (
    'BLAST',
    'HEAVY_EQUIPMENT',
    'GEOTECH',
    'RESTRICTED',
    'SITE',
    'MUSTER',
    'REST',
    'WORKSHOP',
    'CABIN'
  ) then
    raise exception 'Unsupported zone kind.';
  end if;

  if p_warn_buffer_m is null or p_warn_buffer_m < 0 then
    raise exception 'Warning buffer must be zero or greater.';
  end if;

  if p_geometry is null then
    raise exception 'Zone geometry is required.';
  end if;

  next_geometry := public.st_multi(
    public.st_setsrid(public.st_geomfromgeojson(p_geometry::text), 4326)
  );

  if public.st_geometrytype(next_geometry) <> 'ST_MultiPolygon'
    or public.st_srid(next_geometry) <> 4326
    or not public.st_isvalid(next_geometry) then
    raise exception 'Zone geometry must be a valid MultiPolygon in SRID 4326.';
  end if;

  select z.*
    into current_zone
    from public.zone as z
   where z.id = p_id
   for update;

  if found and current_zone.status = 'ARCHIVED' then
    raise exception 'Archived zones cannot be republished.';
  end if;

  if not found then
    insert into public.zone (
      id, version, kind, severity, warn_buffer_m, geom, valid_from, valid_to, status
    )
    values (
      p_id, 1, p_kind, p_severity, p_warn_buffer_m, next_geometry, now(), null, 'ACTIVE'
    );
    next_version := 1;
  else
    if current_zone.status = 'ACTIVE' then
      insert into public.zone_history as history (
        zone_id, version, kind, severity, warn_buffer_m, geom,
        valid_from, valid_to, status
      )
      values (
        current_zone.id,
        current_zone.version,
        current_zone.kind,
        current_zone.severity,
        current_zone.warn_buffer_m,
        current_zone.geom,
        current_zone.valid_from,
        coalesce(current_zone.valid_to, now()),
        current_zone.status
      )
      on conflict (zone_id, version) do update
        set valid_to = coalesce(history.valid_to, excluded.valid_to);
      next_version := current_zone.version + 1;
    else
      next_version := current_zone.version;
    end if;

    while exists (
      select 1
        from public.zone_history as history
       where history.zone_id = p_id
         and history.version = next_version
    ) loop
      next_version := next_version + 1;
    end loop;

    update public.zone
       set version = next_version,
           kind = p_kind,
           severity = p_severity,
           warn_buffer_m = p_warn_buffer_m,
           geom = next_geometry,
           valid_from = now(),
           valid_to = null,
           status = 'ACTIVE',
           updated_at = now()
     where id = p_id;
  end if;

  insert into public.zone_history as history (
    zone_id, version, kind, severity, warn_buffer_m, geom,
    valid_from, valid_to, status
  )
  values (
    p_id, next_version, p_kind, p_severity, p_warn_buffer_m, next_geometry,
    now(), null, 'ACTIVE'
  );
end;
$$;

create or replace function public.archive_zone(p_id text)
returns void
language plpgsql
security invoker
set search_path = public, extensions, pg_temp
as $$
declare
  current_zone public.zone%rowtype;
begin
  select z.*
    into current_zone
    from public.zone as z
   where z.id = p_id
   for update;

  if not found then
    raise exception 'Zone % does not exist.', p_id;
  end if;

  if current_zone.status = 'ARCHIVED' then
    return;
  end if;

  if current_zone.status = 'ACTIVE' then
    insert into public.zone_history (
      zone_id, version, kind, severity, warn_buffer_m, geom,
      valid_from, valid_to, status
    )
    values (
      current_zone.id,
      current_zone.version,
      current_zone.kind,
      current_zone.severity,
      current_zone.warn_buffer_m,
      current_zone.geom,
      current_zone.valid_from,
      coalesce(current_zone.valid_to, now()),
      current_zone.status
    )
    on conflict (zone_id, version) do update
      set valid_to = coalesce(history.valid_to, excluded.valid_to);
  end if;

  update public.zone
     set status = 'ARCHIVED',
         updated_at = now()
   where id = p_id;
end;
$$;

revoke all on function public.get_zones_geojson() from public, anon;
revoke all on function public.get_current_positions() from public, anon;
revoke all on function public.get_recent_safety_events() from public, anon;
revoke all on function public.publish_zone(text, text, text, real, jsonb) from public, anon;
revoke all on function public.archive_zone(text) from public, anon;

grant execute on function public.get_zones_geojson() to authenticated;
grant execute on function public.get_current_positions() to authenticated;
grant execute on function public.get_recent_safety_events() to authenticated;
grant execute on function public.publish_zone(text, text, text, real, jsonb) to authenticated;
grant execute on function public.archive_zone(text) to authenticated;

do $$
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    for table_name in
      select unnest(array['event', 'fix_log', 'assignment', 'device', 'zone', 'worker']::text[])
    loop
      if not exists (
        select 1
          from pg_publication_tables
         where pubname = 'supabase_realtime'
           and schemaname = 'public'
           and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end
$$;
