-- public.log_action: original, effective and reason become optional (default
-- null), so callers no longer pass "" for "not applicable". The browser calls
-- it with named arguments, so the new parameter order (optional ones last) is
-- invisible to it. Existing audit rows are not changed.

drop function public.log_action(text, text, text, text, text, text, text);

create function public.log_action(
  feature text,
  object text,
  action text,
  view text,
  original text default null,
  effective text default null,
  reason text default null
)
returns bigint
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  new_id bigint;
begin
  select * into me from public.profiles p where p.id = auth.uid() and not p.disabled;
  if not found then
    raise exception 'not allowed: no active profile' using errcode = '42501';
  end if;

  insert into public.audit_log (
    workspace, actor_id, actor_name, actor_role,
    feature, object, action, original, effective, reason, view
  ) values (
    me.workspace, me.id, me.display_name, me.role,
    log_action.feature, log_action.object, log_action.action, log_action.original,
    log_action.effective, log_action.reason, log_action.view
  )
  returning id into new_id;

  return new_id;
end
$$;

revoke all on function public.log_action(text, text, text, text, text, text, text) from public, anon, service_role;
grant execute on function public.log_action(text, text, text, text, text, text, text) to authenticated;
