-- How each basket item maps to grocers, moved out of src/libs/grocery (walmartItems.ts and the
-- search terms in itemMappings.ts) so it lives with the price book and travels through
-- save_basket_items and pnpm basket:sync like every other item field.

-- What to search a grocer's catalog for when the item's name, made into a term, reads badly.
-- Grocers that match by search (Kroger, Instacart) use it unless their own mapping overrides it.
alter table public.basket_items add column search_term text;

-- One item at one grocer. A grocer that needs product ids (Walmart) can only take items with a
-- row here, and Send to cart says so before sending. Grocers that search take any item, and a
-- row pins their product, overrides the search, or records a substitute.
create table public.basket_item_grocer_products (
  item_key text not null references public.basket_items (key) on update cascade on delete cascade,
  grocer text not null check (grocer in ('kroger', 'walmart', 'instacart')),
  -- The grocer's product id for the item's own pack (Walmart: the number at the end of a
  -- walmart.com/ip URL; Kroger: the 13 digit UPC)
  product_id text check (product_id ~ '^\d+$'),
  -- Product ids for larger sizes, by the size's pack label, like {"12 ct": "145051970"}
  size_product_ids jsonb check (jsonb_typeof(size_product_ids) = 'object'),
  -- How much of the item's unit one of the grocer's units holds, when it differs from the price
  -- book's pack: 4 for a 4-count bag of an item priced by the 6-count, 3 for a 3 lb tray of an
  -- item in lb. The cart buys enough units to cover what the recipes use.
  pack_quantity numeric(10, 4) check (pack_quantity > 0),
  -- The grocer's product name when it isn't the product the price book priced, like another
  -- brand. The member sees it after sending.
  substitute text,
  -- What to search this grocer for, over the item's own search term
  search_term text,
  updated_at timestamp with time zone not null default now(),
  primary key (item_key, grocer)
);

create trigger basket_item_grocer_products_set_updated_at
  before update on public.basket_item_grocer_products
  for each row execute function public.set_updated_at();

-- The same access as the price book
alter table public.basket_item_grocer_products enable row level security;
create policy "Anyone can read basket item grocer products"
  on public.basket_item_grocer_products for select to anon, authenticated using (true);
create policy "Owners can write basket item grocer products"
  on public.basket_item_grocer_products for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

-- The mappings as they stood in code. Pounds per tray become the tray's amount in the item's unit.
insert into public.basket_item_grocer_products (item_key, grocer, product_id, size_product_ids, pack_quantity)
select v.item_key, 'walmart', v.product_id, v.size_product_ids, v.lb_per_unit * i.pack_quantity
from (values
  ('achiote', '548926063', null, null),
  ('adobo', '13424766', null, null),
  ('albacore', '13448859', null, null),
  ('avo_oil', '474478048', null, null),
  ('avocado', '44390949', null, null),
  ('baby_pot', '44391123', null, null),
  ('bacon', '31952144', '{"16 oz pack (~14 slices)":"44391087"}'::jsonb, null),
  ('bacon_center', '15570886', null, null),
  ('basil', '3362616751', null, null),
  ('bell_green', '44390945', null, null),
  ('bell_red', '44391581', null, null),
  ('black_beans', '22002646', null, null),
  ('black_rice', '54276117', null, null),
  ('blackening', '10293323', null, null),
  ('broccoli', '51259378', null, 0.6),
  ('broth', '10314956', '{"32 fl oz carton":"10899013"}'::jsonb, null),
  ('brown_rice', '13045034', null, null),
  ('brown_sugar', '10315012', null, null),
  ('butter', '1416786932', '{"1 lb (32 tbsp)":"26954458"}'::jsonb, null),
  ('canadian', '15680977', null, null),
  ('cayenne', '444055049', null, null),
  ('celery', '51259411', null, null),
  ('cheddar', '197994641', null, null),
  ('cherry_tom', '10451313', null, null),
  ('chicken_breast', '10414680', null, 3),
  ('chicken_sausage_italian', '13281973', null, null),
  ('chicken_thigh', '778091348', null, 2.75),
  ('chickpeas', '10534041', null, null),
  ('chili_powder', '157643393', null, null),
  ('chuck', '8386854802', null, 1.6),
  ('cilantro', '160597260', null, null),
  ('corn', '10315427', null, null),
  ('corn_nsa', '589659824', null, null),
  ('corn_tortilla', '15610880', null, null),
  ('cornstarch', '54802256', null, null),
  ('cotija', '10451926', null, null),
  ('cottage', '498548580', '{"2 × 5.3 oz cups":"572795389","16 oz tub":"12444446"}'::jsonb, null),
  ('cream_cheese_lf', '10295323', null, null),
  ('crushed_tomatoes', '40265446', null, null),
  ('cucumber', '44390954', null, null),
  ('cumin', '985501095', null, null),
  ('dill_dried', '929950821', null, null),
  ('eggs', '172144435', '{"12 ct":"145051970","18 ct":"172844767"}'::jsonb, null),
  ('eggwhites', '13925176', null, null),
  ('eye_of_round', '643955543', null, 0.7),
  ('feta', '34729673', null, null),
  ('flank', '178881423', null, 0.58),
  ('flour', '19802852', '{"5 lb bag":"10403017"}'::jsonb, null),
  ('garlic', '44391100', null, null),
  ('garlic_powder', '10535033', null, null),
  ('ginger', '44391005', null, 0.2),
  ('gnocchi', '114543253', null, null),
  ('grass_fed_sirloin', '330655393', null, 0.5),
  ('ground_beef', '22218203', null, null),
  ('habanero', '51259374', null, null),
  ('ham', '10292751', null, null),
  ('hashbrowns', '10794791', null, null),
  ('herbs', '2623469649', null, null),
  ('hoagie', '10402933', null, null),
  ('italian', '637648335', null, null),
  ('jalapeno', '44391018', null, 0.1),
  ('jasmine_rice', '36874820', null, null),
  ('kerrygold_reserve', '130192367', null, null),
  ('kidney', '10534045', null, null),
  ('lamb_leg', '138022288', null, 3),
  ('lemon', '41752773', null, null),
  ('lemon_pepper', '10804938', null, null),
  ('lime', '44391008', null, null),
  ('mango', '994998279', null, null),
  ('milk', '43984342', null, null),
  ('mushrooms', '16618670', null, null),
  ('ny_garlic_breadsticks', '10805050', null, null),
  ('oj', '35042673', null, null),
  ('olive_oil', '10315102', null, null),
  ('onion', '51259212', null, null),
  ('onion_powder', '10535034', null, null),
  ('oregano', '631368530', null, null),
  ('oyster_sauce', '30894576', null, null),
  ('panko', '21656980', null, null),
  ('parm', '187292653', '{"8 oz wedge":"10291406"}'::jsonb, null),
  ('parm_block', '10291406', null, null),
  ('pasta', '10534084', null, null),
  ('pear', '539860003', null, null),
  ('pepper', '44662573', null, null),
  ('pepperoncini', '185310896', null, null),
  ('pickles', '10533388', null, null),
  ('pine_nuts', '55019252', '{"4 oz tub":"804851997"}'::jsonb, null),
  ('pork_chops', '37342910', null, 1.07),
  ('pouch', '22027024', null, null),
  ('prosciutto', '762982447', null, null),
  ('provolone', '10451510', null, null),
  ('quesadilla', '102181899', null, null),
  ('red_onion', '51259215', null, null),
  ('red_pepper', '217612954', null, null),
  ('ribeye', '1823515497', null, null),
  ('rice_vinegar', '25568349', null, null),
  ('rolls', '10421729', null, null),
  ('romaine', '10532755', null, null),
  ('saltines', '10315375', null, null),
  ('sausage_patties', '10533366', null, null),
  ('scallions', '51259361', null, null),
  ('sesame_oil', '110322105', null, null),
  ('sesame_seeds', '614782809', null, null),
  ('shrimp', '564272494', null, null),
  ('smoked_paprika', '785841258', null, null),
  ('sour_cream', '12335110', '{"16 oz tub":"12335111"}'::jsonb, null),
  ('soy', '10535103', '{"15 fl oz":"10452919"}'::jsonb, null),
  ('spinach', '13893738', null, null),
  ('sugar', '10315162', null, null),
  ('sweet_paprika', '559839182', null, null),
  ('thyme', '567535646', null, null),
  ('tomato_paste', '10415519', null, null),
  ('tomato_sauce', '10415493', null, null),
  ('tomatoes', '10450990', null, null),
  ('top_sirloin', '44391338', null, 0.65),
  ('tortilla', '10309357', null, null),
  ('turkey', '167794433', null, null),
  ('vinegar', '282943102', '{"32 fl oz bottle":"10450997"}'::jsonb, null),
  ('worcest', '12157940', null, null),
  ('yellow_squash', '44391040', null, null),
  ('yogurt', '19857829', null, null),
  ('yogurt5', '182429846', null, null),
  ('yukon', '42700530', null, null),
  ('zucchini', '44390947', null, null)
) as v (item_key, product_id, size_product_ids, lb_per_unit)
join public.basket_items i on i.key = v.item_key;

-- Items Walmart doesn't carry, filled with the closest product it does, named so the member sees
-- the swap after sending
insert into public.basket_item_grocer_products (item_key, grocer, product_id, substitute)
select v.item_key, 'walmart', v.product_id, v.substitute
from (values
  ('marinara', '658913073', 'Bertolli Organic Marinara Sauce, 24 oz'),
  ('mozz_log', '15860346', 'BelGioioso Fresh Mozzarella Log, Pre-Sliced, 16 oz'),
  ('sw_hashbrowns', '10295798', 'Simply Potatoes Shredded Hash Browns (original), 20 oz')
) as v (item_key, product_id, substitute)
join public.basket_items i on i.key = v.item_key;

update public.basket_items set search_term = 'precooked pollo asado chicken' where key = 'pollo_asado';
update public.basket_items set search_term = 'ribeye steak' where key = 'ribeye';
update public.basket_items set search_term = 'flank steak' where key = 'flank';
update public.basket_items set search_term = 'beef eye of round roast' where key = 'eye_of_round';
update public.basket_items set search_term = 'boneless beef chuck roast' where key = 'chuck';
update public.basket_items set search_term = 'honey ham lunch meat' where key = 'ham';
update public.basket_items set search_term = 'prosciutto' where key = 'prosciutto';
update public.basket_items set search_term = 'canadian bacon' where key = 'canadian';
update public.basket_items set search_term = 'tuna pouch' where key = 'pouch';
update public.basket_items set search_term = 'chunk white albacore tuna' where key = 'albacore';
update public.basket_items set search_term = 'salted butter sticks' where key = 'butter';
update public.basket_items set search_term = 'fairlife fat free milk' where key = 'milk';
update public.basket_items set search_term = 'large eggs' where key = 'eggs';
update public.basket_items set search_term = 'extra sharp white cheddar cheese block' where key = 'cheddar';
update public.basket_items set search_term = 'grated parmesan cheese' where key = 'parm';
update public.basket_items set search_term = 'sliced provolone cheese' where key = 'provolone';
update public.basket_items set search_term = 'king''s hawaiian rolls' where key = 'rolls';
update public.basket_items set search_term = 'hoagie rolls' where key = 'hoagie';
update public.basket_items set search_term = '8 inch flour tortillas' where key = 'tortilla';
update public.basket_items set search_term = 'panko bread crumbs' where key = 'panko';
update public.basket_items set search_term = 'penne pasta' where key = 'pasta';
update public.basket_items set search_term = 'diced hash browns frozen' where key = 'hashbrowns';
update public.basket_items set search_term = 'saltine crackers' where key = 'saltines';
update public.basket_items set search_term = 'garlic bulb' where key = 'garlic';
update public.basket_items set search_term = 'jalapeno peppers' where key = 'jalapeno';
update public.basket_items set search_term = 'habanero peppers' where key = 'habanero';
update public.basket_items set search_term = 'hass avocado' where key = 'avocado';
update public.basket_items set search_term = 'fresh dill' where key = 'herbs';
update public.basket_items set search_term = 'asian pear' where key = 'pear';
update public.basket_items set search_term = 'orange juice pulp free' where key = 'oj';
update public.basket_items set search_term = 'chipotle peppers in adobo sauce' where key = 'adobo';
update public.basket_items set search_term = 'raw peeled deveined shrimp' where key = 'shrimp';
update public.basket_items set search_term = 'nonfat plain greek yogurt cup' where key = 'yogurt';
update public.basket_items set search_term = 'whole milk plain greek yogurt cup' where key = 'yogurt5';
update public.basket_items set search_term = 'white corn tortillas' where key = 'corn_tortilla';
update public.basket_items set search_term = 'oaxaca cheese' where key = 'quesadilla';
update public.basket_items set search_term = 'distilled white vinegar' where key = 'vinegar';
update public.basket_items set search_term = 'ground black pepper' where key = 'pepper';
update public.basket_items set search_term = 'ground cayenne pepper' where key = 'cayenne';
update public.basket_items set search_term = 'dried oregano' where key = 'oregano';
update public.basket_items set search_term = 'blackening seasoning' where key = 'blackening';
update public.basket_items set search_term = 'lemon pepper seasoning' where key = 'lemon_pepper';
update public.basket_items set search_term = 'dried dill weed' where key = 'dill_dried';
update public.basket_items set search_term = 'crushed red pepper flakes' where key = 'red_pepper';
