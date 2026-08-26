alter table staff_users add column if not exists title text not null default '';
alter table staff_users add column if not exists permissions text not null default '';
alter table staff_users add column if not exists status text not null default 'active';

update staff_users
set title = 'Owner',
    permissions = 'floor,scan,tags,catalog,bills,users',
    status = 'active'
where username = 'admin' and (title = '' or permissions = '');

update staff_users
set title = 'Team Member',
    permissions = 'catalog,bills',
    status = 'active'
where username = 'staff' and (title = '' or permissions = '');

update staff_users
set permissions = 'floor,scan,tags,catalog,bills,users'
where role = 'admin' and permissions = '';

update staff_users
set permissions = 'catalog,bills'
where role = 'staff' and permissions = '';
