-- Apply immediately after setup.sql on a fresh project.
-- Move privileged helper routines to a non-API schema and remove overlapping RLS policies.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

drop policy if exists profiles_select_self_or_admin on public.profiles;
drop policy if exists profiles_update_self_or_admin on public.profiles;
drop policy if exists roles_select_self_or_admin on public.user_roles;
drop policy if exists domains_read_public on public.internship_domains;
drop policy if exists domains_admin_all on public.internship_domains;
drop policy if exists packages_read_public on public.internship_packages;
drop policy if exists packages_admin_all on public.internship_packages;
drop policy if exists enrollments_select_self_admin on public.enrollments;
drop policy if exists enrollments_admin_update on public.enrollments;
drop policy if exists payments_select_self_admin on public.payments;
drop policy if exists task_templates_read_assigned_or_admin on public.task_templates;
drop policy if exists task_templates_admin_all on public.task_templates;
drop policy if exists assigned_tasks_select_owner_admin on public.assigned_tasks;
drop policy if exists assigned_tasks_student_submit on public.assigned_tasks;
drop policy if exists assigned_tasks_admin_update on public.assigned_tasks;
drop policy if exists documents_select_owner_admin on public.documents;
drop policy if exists documents_admin_all on public.documents;
drop policy if exists training_read_active on public.training_resources;
drop policy if exists training_admin_all on public.training_resources;
drop policy if exists inskillo_storage_admin_all on storage.objects;
drop policy if exists inskillo_storage_student_read_tasks on storage.objects;
drop policy if exists inskillo_storage_student_read_documents on storage.objects;
drop policy if exists inskillo_storage_student_read_training on storage.objects;
drop policy if exists inskillo_storage_student_insert_submission on storage.objects;
drop policy if exists inskillo_storage_student_read_submission on storage.objects;

drop function if exists public.admin_backfill_domain_tasks(uuid);
drop function if exists public.is_admin(uuid);
drop function if exists public.is_admin();

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin');
$$;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- Public invoker wrapper is used by the existing frontend RPC check.
create or replace function public.is_admin()
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_admin(); $$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create policy profiles_select_self_or_admin on public.profiles for select to authenticated
using (id = (select auth.uid()) or private.is_admin());
create policy profiles_update_self_or_admin on public.profiles for update to authenticated
using (id = (select auth.uid()) or private.is_admin()) with check (id = (select auth.uid()) or private.is_admin());
create policy roles_select_self_or_admin on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or private.is_admin());

create policy domains_read_public on public.internship_domains for select to anon, authenticated
using (active or private.is_admin());
create policy domains_admin_insert on public.internship_domains for insert to authenticated with check (private.is_admin());
create policy domains_admin_update on public.internship_domains for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy domains_admin_delete on public.internship_domains for delete to authenticated using (private.is_admin());

create policy packages_read_public on public.internship_packages for select to anon, authenticated
using (active or private.is_admin());
create policy packages_admin_insert on public.internship_packages for insert to authenticated with check (private.is_admin());
create policy packages_admin_update on public.internship_packages for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy packages_admin_delete on public.internship_packages for delete to authenticated using (private.is_admin());

create policy enrollments_select_self_admin on public.enrollments for select to authenticated
using (user_id = (select auth.uid()) or private.is_admin());
create policy enrollments_admin_update on public.enrollments for update to authenticated
using (private.is_admin()) with check (private.is_admin());
create policy payments_select_self_admin on public.payments for select to authenticated
using (user_id = (select auth.uid()) or private.is_admin());

create policy task_templates_read_assigned_or_admin on public.task_templates for select to authenticated using (
  private.is_admin() or exists (
    select 1 from public.assigned_tasks at join public.enrollments e on e.id = at.enrollment_id
    where at.task_template_id = task_templates.id and e.user_id = (select auth.uid()) and e.status in ('active','completed')
  )
);
create policy task_templates_admin_insert on public.task_templates for insert to authenticated with check (private.is_admin());
create policy task_templates_admin_update on public.task_templates for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy task_templates_admin_delete on public.task_templates for delete to authenticated using (private.is_admin());

create policy assigned_tasks_select_owner_admin on public.assigned_tasks for select to authenticated using (
  private.is_admin() or exists (select 1 from public.enrollments e where e.id = enrollment_id and e.user_id = (select auth.uid()))
);
create policy assigned_tasks_update_owner_or_admin on public.assigned_tasks for update to authenticated
using (private.is_admin() or exists (
  select 1 from public.enrollments e where e.id = enrollment_id and e.user_id = (select auth.uid()) and e.status = 'active'
))
with check (private.is_admin() or exists (
  select 1 from public.enrollments e where e.id = enrollment_id and e.user_id = (select auth.uid()) and e.status = 'active'
));

create policy documents_select_owner_admin on public.documents for select to authenticated using (
  private.is_admin() or exists (select 1 from public.enrollments e where e.id = enrollment_id and e.user_id = (select auth.uid()))
);
create policy documents_admin_insert on public.documents for insert to authenticated with check (private.is_admin());
create policy documents_admin_update on public.documents for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy documents_admin_delete on public.documents for delete to authenticated using (private.is_admin());

create policy training_read_active on public.training_resources for select to authenticated using (
  private.is_admin() or (active and exists (select 1 from public.enrollments e where e.user_id = (select auth.uid()) and e.status in ('active','completed')))
);
create policy training_admin_insert on public.training_resources for insert to authenticated with check (private.is_admin());
create policy training_admin_update on public.training_resources for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy training_admin_delete on public.training_resources for delete to authenticated using (private.is_admin());

create or replace function public.guard_assigned_task_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.is_admin() then return new; end if;
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if new.enrollment_id <> old.enrollment_id or new.task_template_id <> old.task_template_id then raise exception 'Task assignment fields cannot be changed'; end if;
  if new.status <> 'submitted' or old.status in ('approved','under_review') then raise exception 'Students may only submit or resubmit a task'; end if;
  if new.submission_path is null or new.submission_path not like ('submissions/' || auth.uid()::text || '/%') then raise exception 'Submission file must belong to the signed-in student'; end if;
  new.submitted_at := now();
  return new;
end;
$$;
revoke all on function public.guard_assigned_task_update() from public, anon, authenticated;

create or replace function private.admin_backfill_domain_tasks(_domain_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  enrollment_row record; template_row record; required_count integer; current_count integer; added_count integer := 0;
begin
  if not private.is_admin() then raise exception 'Administrator access required'; end if;
  for enrollment_row in select * from public.enrollments where domain_id = _domain_id and status in ('active','completed') loop
    required_count := case enrollment_row.duration_months when 1 then 2 when 2 then 3 else 4 end;
    select count(*) into current_count from public.assigned_tasks where enrollment_id = enrollment_row.id;
    for template_row in
      select tt.id from public.task_templates tt where tt.domain_id = _domain_id and tt.active = true
      and not exists (select 1 from public.assigned_tasks at where at.enrollment_id = enrollment_row.id and at.task_template_id = tt.id)
      order by tt.sort_order, tt.created_at
    loop
      exit when current_count >= required_count;
      insert into public.assigned_tasks (enrollment_id, task_template_id, status) values (enrollment_row.id, template_row.id, 'pending') on conflict (enrollment_id, task_template_id) do nothing;
      if found then current_count := current_count + 1; added_count := added_count + 1; end if;
    end loop;
    update public.enrollments set tasks_required_count = required_count, tasks_assigned_count = current_count,
      task_assignment_complete = (current_count >= required_count),
      task_assignment_note = case when current_count < required_count then format('Only %s of %s required unique task PDFs are configured. Admin must upload %s more task(s).', current_count, required_count, required_count - current_count) else null end
    where id = enrollment_row.id;
  end loop;
  return added_count;
end;
$$;
revoke all on function private.admin_backfill_domain_tasks(uuid) from public, anon;
grant execute on function private.admin_backfill_domain_tasks(uuid) to authenticated;
create or replace function public.admin_backfill_domain_tasks(_domain_id uuid)
returns integer language sql security invoker set search_path = '' as $$ select private.admin_backfill_domain_tasks(_domain_id); $$;
revoke all on function public.admin_backfill_domain_tasks(uuid) from public, anon;
grant execute on function public.admin_backfill_domain_tasks(uuid) to authenticated;

create policy inskillo_storage_admin_all on storage.objects for all to authenticated
using (bucket_id = 'internship-files' and private.is_admin()) with check (bucket_id = 'internship-files' and private.is_admin());
create policy inskillo_storage_student_read_tasks on storage.objects for select to authenticated using (
  bucket_id = 'internship-files' and exists (
    select 1 from public.task_templates tt join public.assigned_tasks at on at.task_template_id = tt.id join public.enrollments e on e.id = at.enrollment_id
    where tt.storage_path = name and e.user_id = (select auth.uid()) and e.status in ('active','completed')
  )
);
create policy inskillo_storage_student_read_documents on storage.objects for select to authenticated using (
  bucket_id = 'internship-files' and exists (
    select 1 from public.documents d join public.enrollments e on e.id = d.enrollment_id
    where d.storage_path = name and d.status = 'issued' and e.user_id = (select auth.uid())
  )
);
create policy inskillo_storage_student_read_training on storage.objects for select to authenticated using (
  bucket_id = 'internship-files' and exists (
    select 1 from public.training_resources tr where tr.storage_path = name and tr.active = true
    and exists (select 1 from public.enrollments e where e.user_id = (select auth.uid()) and e.status in ('active','completed'))
  )
);
create policy inskillo_storage_student_insert_submission on storage.objects for insert to authenticated with check (
  bucket_id = 'internship-files' and (storage.foldername(name))[1] = 'submissions'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (select 1 from public.enrollments e where e.user_id = (select auth.uid()) and e.status = 'active')
);
create policy inskillo_storage_student_read_submission on storage.objects for select to authenticated using (
  bucket_id = 'internship-files' and (storage.foldername(name))[1] = 'submissions'
  and ((storage.foldername(name))[2] = (select auth.uid())::text or private.is_admin())
);
