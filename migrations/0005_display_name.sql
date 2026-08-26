alter table staff_users add column if not exists display_name text not null default '';

update staff_users
set display_name = 'Admin'
where username = 'admin' and display_name = '';

update staff_users
set display_name = 'Staff'
where username = 'staff' and display_name = '';
