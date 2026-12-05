-- Run this manually in Supabase SQL Editor only after the owner has registered
-- and verified the intended email address. Replace the address below.
insert into public.user_roles (user_id, role)
select id, 'admin'
from auth.users
where lower(email) = lower('your-admin-email@example.com')
on conflict (user_id)
do update set role = 'admin';

-- Confirm that exactly one intended account was promoted:
select u.email, r.role
from public.user_roles r
join auth.users u on u.id = r.user_id
where lower(u.email) = lower('your-admin-email@example.com');
