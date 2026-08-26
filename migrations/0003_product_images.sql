alter table products add column if not exists image_url text not null default '';

update products set image_url = '/products/atta-5kg.jpg' where id = 'prd_atta';
update products set image_url = '/products/atta-10kg.jpg' where id = 'prd_atta_10';
update products set image_url = '/products/atta-green.jpg' where id = 'prd_atta_for';
update products set image_url = '/products/toor-1kg.jpg' where id = 'prd_toor';
update products set image_url = '/products/toor-500g.jpg' where id = 'prd_toor_500';
update products set image_url = '/products/toor-polished.jpg' where id = 'prd_toor_for';
update products set image_url = '/products/oil-1l.jpg' where id = 'prd_oil';
update products set image_url = '/products/oil-5l.jpg' where id = 'prd_oil_5';
update products set image_url = '/products/oil-refined.jpg' where id = 'prd_oil_saf';
update products set image_url = '/products/coffee-tin.jpg' where id = 'prd_coffee';
update products set image_url = '/products/coffee-jar.jpg' where id = 'prd_coffee_n';
