-- Notification counts and "mark all read" run on the server, so they are not
-- limited by the API's row cap. Both are security invoker: row level security
-- on notifications and notification_reads decides what the caller sees and
-- may mark, exactly as for direct table access.

-- Unread notifications visible to the caller.
create function public.unread_notification_count()
returns int
language sql stable security invoker set search_path = ''
as $$
  select count(*)::int
  from public.notifications n
  where not exists (
    select 1 from public.notification_reads r
    where r.notification_id = n.id and r.user_id = (select auth.uid())
  )
$$;

-- Marks every notification visible to the caller as read; returns how many
-- were newly marked. Markers that already exist (e.g. from another tab) are kept.
create function public.mark_all_notifications_read()
returns int
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  marked int;
begin
  with ins as (
    insert into public.notification_reads (notification_id, user_id)
    select n.id, auth.uid()
    from public.notifications n
    where not exists (
      select 1 from public.notification_reads r
      where r.notification_id = n.id and r.user_id = auth.uid()
    )
    on conflict (notification_id, user_id) do nothing
    returning 1
  )
  select count(*)::int into marked from ins;
  return marked;
end
$$;

revoke all on function public.unread_notification_count() from public, anon, service_role;
revoke all on function public.mark_all_notifications_read() from public, anon, service_role;
grant execute on function public.unread_notification_count() to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;
