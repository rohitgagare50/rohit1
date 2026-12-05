-- Inskillo Technologies: initial Supabase schema and security policies.
-- Run this file once in Supabase Dashboard > SQL Editor.
-- Do not expose SUPABASE_SERVICE_ROLE_KEY in browser code.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  age integer,
  mobile text not null default '',
  email text not null default '',
  college_name text not null default '',
  course text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz not null default now(),
  unique(user_id)
);

create or replace function public.is_admin(_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = 'admin'
  );
$$;

grant execute on function public.is_admin(uuid) to anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, age, mobile, email, college_name, course)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'age', '')::integer,
    coalesce(new.raw_user_meta_data->>'mobile', ''),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'college_name', ''),
    coalesce(new.raw_user_meta_data->>'course', '')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    age = excluded.age,
    mobile = excluded.mobile,
    email = excluded.email,
    college_name = excluded.college_name,
    course = excluded.course,
    updated_at = now();

  insert into public.user_roles (user_id, role)
  values (new.id, 'student')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_inskillo on auth.users;
create trigger on_auth_user_created_inskillo
after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.internship_domains (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.internship_packages (
  id uuid primary key default gen_random_uuid(),
  months integer not null unique check (months in (1,2,3)),
  price_inr integer not null check (price_inr > 0),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  domain_id uuid not null references public.internship_domains(id),
  duration_months integer not null check (duration_months in (1,2,3)),
  amount_inr integer not null check (amount_inr > 0),
  status text not null default 'pending_payment' check (status in ('pending_payment','active','completed','cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  activated_at timestamptz,
  completed_at timestamptz,
  tasks_required_count integer not null default 0,
  tasks_assigned_count integer not null default 0,
  task_assignment_complete boolean not null default false,
  task_assignment_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'enrollments_user_profile_id_fkey'
      and conrelid = 'public.enrollments'::regclass
  ) then
    alter table public.enrollments
      add constraint enrollments_user_profile_id_fkey
      foreign key (user_id) references public.profiles(id) on delete cascade;
  end if;
end $$;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id text not null unique,
  cf_payment_id text,
  amount_inr integer not null,
  currency text not null default 'INR',
  status text not null default 'created' check (status in ('created','pending','paid','failed')),
  payment_session_id text,
  paid_at timestamptz,
  webhook_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.task_templates (
  id uuid primary key default gen_random_uuid(),
  domain_id uuid not null references public.internship_domains(id) on delete cascade,
  title text not null,
  description text not null default '',
  storage_path text not null,
  sort_order integer not null default 1,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(domain_id, title)
);

create table if not exists public.assigned_tasks (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  task_template_id uuid not null references public.task_templates(id),
  status text not null default 'pending' check (status in ('pending','submitted','under_review','approved','rejected')),
  submission_path text,
  submission_note text,
  assigned_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  unique(enrollment_id, task_template_id)
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  doc_type text not null check (doc_type in ('offer_letter','lor','internship_certificate')),
  status text not null default 'pending' check (status in ('pending','issued','not_applicable')),
  storage_path text,
  certificate_id text unique,
  issued_at timestamptz,
  issued_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(enrollment_id, doc_type)
);

create table if not exists public.training_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  domain_id uuid references public.internship_domains(id) on delete set null,
  video_url text,
  storage_path text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_enrollments_user_id on public.enrollments(user_id);
create index if not exists idx_enrollments_domain_id on public.enrollments(domain_id);
create index if not exists idx_payments_order_id on public.payments(order_id);
create index if not exists idx_assigned_tasks_enrollment_id on public.assigned_tasks(enrollment_id);
create index if not exists idx_documents_enrollment_id on public.documents(enrollment_id);

insert into public.internship_domains (name, slug) values
 ('Web Development','web-development'),('Java Development','java'),('Python Development','python'),
 ('Data Science','data-science'),('Machine Learning','machine-learning'),('Artificial Intelligence','artificial-intelligence'),
 ('Cyber Security','cyber-security'),('Cloud Computing','cloud-computing'),('Full Stack Development','full-stack-development'),
 ('Digital Marketing','digital-marketing'),('UI/UX Design','ui-ux-design'),('Graphic Design','graphic-design'),
 ('Android Development','android-development'),('Business Development','business-development'),('Content Writing','content-writing'),('Data Analytics','data-analytics')
on conflict (slug) do update set name = excluded.name;

insert into public.internship_packages (months, price_inr) values (1,199),(2,299),(3,499)
on conflict (months) do nothing;

-- RLS: all exposed tables are protected. Admin writes require the server-verified role row.
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.internship_domains enable row level security;
alter table public.internship_packages enable row level security;
alter table public.enrollments enable row level security;
alter table public.payments enable row level security;
alter table public.task_templates enable row level security;
alter table public.assigned_tasks enable row level security;
alter table public.documents enable row level security;
alter table public.training_resources enable row level security;

-- Clear broad default access, then grant only operations used by the application.
revoke all on public.profiles, public.user_roles, public.internship_domains, public.internship_packages,
  public.enrollments, public.payments, public.task_templates, public.assigned_tasks,
  public.documents, public.training_resources from anon, authenticated;

grant select on public.internship_domains, public.internship_packages to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant select on public.enrollments, public.payments, public.task_templates, public.assigned_tasks,
  public.documents, public.training_resources to authenticated;
grant update on public.assigned_tasks to authenticated;
grant insert, update, delete on public.internship_domains, public.internship_packages,
  public.task_templates, public.documents, public.training_resources to authenticated;
grant update on public.enrollments to authenticated;

-- Profiles and roles
 drop policy if exists profiles_select_self_or_admin on public.profiles;
create policy profiles_select_self_or_admin on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update_self_or_admin on public.profiles;
create policy profiles_update_self_or_admin on public.profiles for update to authenticated
using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
drop policy if exists roles_select_self_or_admin on public.user_roles;
create policy roles_select_self_or_admin on public.user_roles for select to authenticated
using (user_id = auth.uid() or public.is_admin());

-- Public catalogue read; admin CRUD
 drop policy if exists domains_read_public on public.internship_domains;
create policy domains_read_public on public.internship_domains for select to anon, authenticated using (active or public.is_admin());
drop policy if exists domains_admin_all on public.internship_domains;
create policy domains_admin_all on public.internship_domains for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists packages_read_public on public.internship_packages;
create policy packages_read_public on public.internship_packages for select to anon, authenticated using (active or public.is_admin());
drop policy if exists packages_admin_all on public.internship_packages;
create policy packages_admin_all on public.internship_packages for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Student-owned records can only be read by the owner; server service role creates and activates records.
drop policy if exists enrollments_select_self_admin on public.enrollments;
create policy enrollments_select_self_admin on public.enrollments for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists enrollments_admin_update on public.enrollments;
create policy enrollments_admin_update on public.enrollments for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists payments_select_self_admin on public.payments;
create policy payments_select_self_admin on public.payments for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists task_templates_read_assigned_or_admin on public.task_templates;
create policy task_templates_read_assigned_or_admin on public.task_templates for select to authenticated using (
  public.is_admin() or exists (
    select 1 from public.assigned_tasks at join public.enrollments e on e.id = at.enrollment_id
    where at.task_template_id = task_templates.id and e.user_id = auth.uid() and e.status in ('active','completed')
  )
);
drop policy if exists task_templates_admin_all on public.task_templates;
create policy task_templates_admin_all on public.task_templates for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists assigned_tasks_select_owner_admin on public.assigned_tasks;
create policy assigned_tasks_select_owner_admin on public.assigned_tasks for select to authenticated using (
  public.is_admin() or exists (select 1 from public.enrollments e where e.id = enrollment_id and e.user_id = auth.uid())
);
drop policy if exists assigned_tasks_student_submit on public.assigned_tasks;
create policy assigned_tasks_student_submit on public.assigned_tasks for update to authenticated using (
  exists (select 1 from public.enrollments e where e.id = enrollment_id and e.user_id = auth.uid() and e.status = 'active')
) with check (
  exists (select 1 from public.enrollments e where e.id = enrollment_id and e.user_id = auth.uid() and e.status = 'active')
);
drop policy if exists assigned_tasks_admin_update on public.assigned_tasks;
create policy assigned_tasks_admin_update on public.assigned_tasks for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists documents_select_owner_admin on public.documents;
create policy documents_select_owner_admin on public.documents for select to authenticated using (
  public.is_admin() or exists (select 1 from public.enrollments e where e.id = enrollment_id and e.user_id = auth.uid())
);
drop policy if exists documents_admin_all on public.documents;
create policy documents_admin_all on public.documents for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists training_read_active on public.training_resources;
create policy training_read_active on public.training_resources for select to authenticated using (
  public.is_admin() or (active and exists (select 1 from public.enrollments e where e.user_id = auth.uid() and e.status in ('active','completed')))
);
drop policy if exists training_admin_all on public.training_resources;
create policy training_admin_all on public.training_resources for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Prevent a student from approving or changing another student's task. Students may only submit a file.
create or replace function public.guard_assigned_task_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if new.enrollment_id <> old.enrollment_id or new.task_template_id <> old.task_template_id then
    raise exception 'Task assignment fields cannot be changed';
  end if;
  if new.status <> 'submitted' or old.status in ('approved','under_review') then
    raise exception 'Students may only submit or resubmit a task';
  end if;
  if new.submission_path is null or new.submission_path not like ('submissions/' || auth.uid()::text || '/%') then
    raise exception 'Submission file must belong to the signed-in student';
  end if;
  new.submitted_at := now();
  return new;
end;
$$;
drop trigger if exists assigned_task_update_guard on public.assigned_tasks;
create trigger assigned_task_update_guard before update on public.assigned_tasks for each row execute function public.guard_assigned_task_update();


-- Admin-triggered backfill: when new task PDFs are uploaded, assign missing unique tasks
-- to already-active enrollments for that domain, up to the duration target.
create or replace function public.admin_backfill_domain_tasks(_domain_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  enrollment_row record;
  template_row record;
  required_count integer;
  current_count integer;
  added_count integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  for enrollment_row in
    select * from public.enrollments
    where domain_id = _domain_id and status in ('active','completed')
  loop
    required_count := case enrollment_row.duration_months when 1 then 2 when 2 then 3 else 4 end;
    select count(*) into current_count from public.assigned_tasks where enrollment_id = enrollment_row.id;

    for template_row in
      select tt.id from public.task_templates tt
      where tt.domain_id = _domain_id and tt.active = true
        and not exists (
          select 1 from public.assigned_tasks at
          where at.enrollment_id = enrollment_row.id and at.task_template_id = tt.id
        )
      order by tt.sort_order, tt.created_at
    loop
      exit when current_count >= required_count;
      insert into public.assigned_tasks (enrollment_id, task_template_id, status)
      values (enrollment_row.id, template_row.id, 'pending')
      on conflict (enrollment_id, task_template_id) do nothing;
      if found then
        current_count := current_count + 1;
        added_count := added_count + 1;
      end if;
    end loop;

    update public.enrollments
    set tasks_required_count = required_count,
        tasks_assigned_count = current_count,
        task_assignment_complete = (current_count >= required_count),
        task_assignment_note = case
          when current_count < required_count then format('Only %s of %s required unique task PDFs are configured. Admin must upload %s more task(s).', current_count, required_count, required_count - current_count)
          else null
        end
    where id = enrollment_row.id;
  end loop;
  return added_count;
end;
$$;
grant execute on function public.admin_backfill_domain_tasks(uuid) to authenticated;

-- Private file bucket. Student reads are restricted to files assigned to them or issued to them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('internship-files','internship-files',false,15728640,array['application/pdf','application/zip','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/png','image/jpeg','video/mp4','video/webm'])
on conflict (id) do update set public = false, file_size_limit = 15728640;

drop policy if exists inskillo_storage_admin_all on storage.objects;
create policy inskillo_storage_admin_all on storage.objects for all to authenticated using (bucket_id = 'internship-files' and public.is_admin()) with check (bucket_id = 'internship-files' and public.is_admin());
drop policy if exists inskillo_storage_student_read_tasks on storage.objects;
create policy inskillo_storage_student_read_tasks on storage.objects for select to authenticated using (
  bucket_id = 'internship-files' and exists (
    select 1 from public.task_templates tt
    join public.assigned_tasks at on at.task_template_id = tt.id
    join public.enrollments e on e.id = at.enrollment_id
    where tt.storage_path = name and e.user_id = auth.uid() and e.status in ('active','completed')
  )
);
drop policy if exists inskillo_storage_student_read_documents on storage.objects;
create policy inskillo_storage_student_read_documents on storage.objects for select to authenticated using (
  bucket_id = 'internship-files' and exists (
    select 1 from public.documents d join public.enrollments e on e.id = d.enrollment_id
    where d.storage_path = name and d.status = 'issued' and e.user_id = auth.uid()
  )
);
drop policy if exists inskillo_storage_student_read_training on storage.objects;
create policy inskillo_storage_student_read_training on storage.objects for select to authenticated using (
  bucket_id = 'internship-files' and exists (
    select 1 from public.training_resources tr
    where tr.storage_path = name and tr.active = true and exists (
      select 1 from public.enrollments e where e.user_id = auth.uid() and e.status in ('active','completed')
    )
  )
);
drop policy if exists inskillo_storage_student_insert_submission on storage.objects;
create policy inskillo_storage_student_insert_submission on storage.objects for insert to authenticated with check (
  bucket_id = 'internship-files' and (storage.foldername(name))[1] = 'submissions'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (select 1 from public.enrollments e where e.user_id = auth.uid() and e.status = 'active')
);
drop policy if exists inskillo_storage_student_read_submission on storage.objects;
create policy inskillo_storage_student_read_submission on storage.objects for select to authenticated using (
  bucket_id = 'internship-files' and (storage.foldername(name))[1] = 'submissions'
  and ((storage.foldername(name))[2] = auth.uid()::text or public.is_admin())
);

-- IMPORTANT: After the first owner account is registered, promote that exact account manually:
-- update public.user_roles
-- set role = 'admin'
-- where user_id = (select id from auth.users where email = 'YOUR_ADMIN_EMAIL');
-- Never make a public registration capable of assigning itself the admin role.
