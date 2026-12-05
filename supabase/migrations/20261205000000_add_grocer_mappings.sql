-- How each basket item maps to grocers, moved out of src/libs/grocery (walmartItems.ts and the
-- search terms in itemMappings.ts) so it lives with the price book and travels through
-- save_basket_items and pnpm basket:sync like every other item field.

-- What to search a grocer's catalog for (Kroger, Instacart). Null means the item's name made
-- into a search term reads fine.
alter table public.basket_items add column search_term text;

-- The Walmart item id for the item's own pack: the number at the end of a walmart.com/ip URL.
-- Null means Walmart can't take the item, and Send to cart says so before sending.
alter table public.basket_items
  add column walmart_item_id text check (walmart_item_id ~ '^\d+$');

-- How much of the item's unit one Walmart unit holds, when it differs from the price book's pack:
-- 4 for a 4-count bag of an item priced by the 6-count, 3 for a 3 lb tray of an item in lb. The
-- cart buys enough Walmart units to cover what the recipes use. Null: Walmart's matches the pack.
alter table public.basket_items
  add column walmart_pack_quantity numeric(10, 4) check (walmart_pack_quantity > 0);

-- The Walmart product's name when its item id is a different product from the one priced, like
-- another brand. The member sees it after sending.
alter table public.basket_items add column walmart_substitute text;

-- The Walmart item id for a larger size, when Walmart sells it under its own id
alter table public.basket_item_sizes
  add column walmart_item_id text check (walmart_item_id ~ '^\d+$');

-- The mappings as they stood in code. Pounds per tray become the tray's amount in the item's unit.
update public.basket_items set walmart_item_id = '548926063' where key = 'achiote';
update public.basket_items set walmart_item_id = '13424766' where key = 'adobo';
update public.basket_items set walmart_item_id = '13448859' where key = 'albacore';
update public.basket_items set walmart_item_id = '474478048' where key = 'avo_oil';
update public.basket_items set walmart_item_id = '44390949' where key = 'avocado';
update public.basket_items set walmart_item_id = '44391123' where key = 'baby_pot';
update public.basket_items set walmart_item_id = '31952144' where key = 'bacon';
update public.basket_item_sizes set walmart_item_id = '44391087' where item_key = 'bacon' and pack = '16 oz pack (~14 slices)';
update public.basket_items set walmart_item_id = '15570886' where key = 'bacon_center';
update public.basket_items set walmart_item_id = '3362616751' where key = 'basil';
update public.basket_items set walmart_item_id = '44390945' where key = 'bell_green';
update public.basket_items set walmart_item_id = '44391581' where key = 'bell_red';
update public.basket_items set walmart_item_id = '22002646' where key = 'black_beans';
update public.basket_items set walmart_item_id = '54276117' where key = 'black_rice';
update public.basket_items set walmart_item_id = '10293323' where key = 'blackening';
update public.basket_items set walmart_item_id = '51259378', walmart_pack_quantity = 0.6 * pack_quantity where key = 'broccoli';
update public.basket_items set walmart_item_id = '10314956' where key = 'broth';
update public.basket_item_sizes set walmart_item_id = '10899013' where item_key = 'broth' and pack = '32 fl oz carton';
update public.basket_items set walmart_item_id = '13045034' where key = 'brown_rice';
update public.basket_items set walmart_item_id = '10315012' where key = 'brown_sugar';
update public.basket_items set walmart_item_id = '1416786932' where key = 'butter';
update public.basket_item_sizes set walmart_item_id = '26954458' where item_key = 'butter' and pack = '1 lb (32 tbsp)';
update public.basket_items set walmart_item_id = '15680977' where key = 'canadian';
update public.basket_items set walmart_item_id = '444055049' where key = 'cayenne';
update public.basket_items set walmart_item_id = '51259411' where key = 'celery';
update public.basket_items set walmart_item_id = '197994641' where key = 'cheddar';
update public.basket_items set walmart_item_id = '10451313' where key = 'cherry_tom';
update public.basket_items set walmart_item_id = '10414680', walmart_pack_quantity = 3 * pack_quantity where key = 'chicken_breast';
update public.basket_items set walmart_item_id = '13281973' where key = 'chicken_sausage_italian';
update public.basket_items set walmart_item_id = '778091348', walmart_pack_quantity = 2.75 * pack_quantity where key = 'chicken_thigh';
update public.basket_items set walmart_item_id = '10534041' where key = 'chickpeas';
update public.basket_items set walmart_item_id = '157643393' where key = 'chili_powder';
update public.basket_items set walmart_item_id = '8386854802', walmart_pack_quantity = 1.6 * pack_quantity where key = 'chuck';
update public.basket_items set walmart_item_id = '160597260' where key = 'cilantro';
update public.basket_items set walmart_item_id = '10315427' where key = 'corn';
update public.basket_items set walmart_item_id = '589659824' where key = 'corn_nsa';
update public.basket_items set walmart_item_id = '15610880' where key = 'corn_tortilla';
update public.basket_items set walmart_item_id = '54802256' where key = 'cornstarch';
update public.basket_items set walmart_item_id = '10451926' where key = 'cotija';
update public.basket_items set walmart_item_id = '498548580' where key = 'cottage';
update public.basket_item_sizes set walmart_item_id = '572795389' where item_key = 'cottage' and pack = '2 × 5.3 oz cups';
update public.basket_item_sizes set walmart_item_id = '12444446' where item_key = 'cottage' and pack = '16 oz tub';
update public.basket_items set walmart_item_id = '10295323' where key = 'cream_cheese_lf';
update public.basket_items set walmart_item_id = '40265446' where key = 'crushed_tomatoes';
update public.basket_items set walmart_item_id = '44390954' where key = 'cucumber';
update public.basket_items set walmart_item_id = '985501095' where key = 'cumin';
update public.basket_items set walmart_item_id = '929950821' where key = 'dill_dried';
update public.basket_items set walmart_item_id = '172144435' where key = 'eggs';
update public.basket_item_sizes set walmart_item_id = '145051970' where item_key = 'eggs' and pack = '12 ct';
update public.basket_item_sizes set walmart_item_id = '172844767' where item_key = 'eggs' and pack = '18 ct';
update public.basket_items set walmart_item_id = '13925176' where key = 'eggwhites';
update public.basket_items set walmart_item_id = '643955543', walmart_pack_quantity = 0.7 * pack_quantity where key = 'eye_of_round';
update public.basket_items set walmart_item_id = '34729673' where key = 'feta';
update public.basket_items set walmart_item_id = '178881423', walmart_pack_quantity = 0.58 * pack_quantity where key = 'flank';
update public.basket_items set walmart_item_id = '19802852' where key = 'flour';
update public.basket_item_sizes set walmart_item_id = '10403017' where item_key = 'flour' and pack = '5 lb bag';
update public.basket_items set walmart_item_id = '44391100' where key = 'garlic';
update public.basket_items set walmart_item_id = '10535033' where key = 'garlic_powder';
update public.basket_items set walmart_item_id = '44391005', walmart_pack_quantity = 0.2 * pack_quantity where key = 'ginger';
update public.basket_items set walmart_item_id = '114543253' where key = 'gnocchi';
update public.basket_items set walmart_item_id = '330655393', walmart_pack_quantity = 0.5 * pack_quantity where key = 'grass_fed_sirloin';
update public.basket_items set walmart_item_id = '22218203' where key = 'ground_beef';
update public.basket_items set walmart_item_id = '51259374' where key = 'habanero';
update public.basket_items set walmart_item_id = '10292751' where key = 'ham';
update public.basket_items set walmart_item_id = '10794791' where key = 'hashbrowns';
update public.basket_items set walmart_item_id = '2623469649' where key = 'herbs';
update public.basket_items set walmart_item_id = '10402933' where key = 'hoagie';
update public.basket_items set walmart_item_id = '637648335' where key = 'italian';
update public.basket_items set walmart_item_id = '44391018', walmart_pack_quantity = 0.1 * pack_quantity where key = 'jalapeno';
update public.basket_items set walmart_item_id = '36874820' where key = 'jasmine_rice';
update public.basket_items set walmart_item_id = '130192367' where key = 'kerrygold_reserve';
update public.basket_items set walmart_item_id = '10534045' where key = 'kidney';
update public.basket_items set walmart_item_id = '138022288', walmart_pack_quantity = 3 * pack_quantity where key = 'lamb_leg';
update public.basket_items set walmart_item_id = '41752773' where key = 'lemon';
update public.basket_items set walmart_item_id = '10804938' where key = 'lemon_pepper';
update public.basket_items set walmart_item_id = '44391008' where key = 'lime';
update public.basket_items set walmart_item_id = '994998279' where key = 'mango';
update public.basket_items set walmart_item_id = '43984342' where key = 'milk';
update public.basket_items set walmart_item_id = '16618670' where key = 'mushrooms';
update public.basket_items set walmart_item_id = '10805050' where key = 'ny_garlic_breadsticks';
update public.basket_items set walmart_item_id = '35042673' where key = 'oj';
update public.basket_items set walmart_item_id = '10315102' where key = 'olive_oil';
update public.basket_items set walmart_item_id = '51259212' where key = 'onion';
update public.basket_items set walmart_item_id = '10535034' where key = 'onion_powder';
update public.basket_items set walmart_item_id = '631368530' where key = 'oregano';
update public.basket_items set walmart_item_id = '30894576' where key = 'oyster_sauce';
update public.basket_items set walmart_item_id = '21656980' where key = 'panko';
update public.basket_items set walmart_item_id = '187292653' where key = 'parm';
update public.basket_item_sizes set walmart_item_id = '10291406' where item_key = 'parm' and pack = '8 oz wedge';
update public.basket_items set walmart_item_id = '10291406' where key = 'parm_block';
update public.basket_items set walmart_item_id = '10534084' where key = 'pasta';
update public.basket_items set walmart_item_id = '539860003' where key = 'pear';
update public.basket_items set walmart_item_id = '44662573' where key = 'pepper';
update public.basket_items set walmart_item_id = '185310896' where key = 'pepperoncini';
update public.basket_items set walmart_item_id = '10533388' where key = 'pickles';
update public.basket_items set walmart_item_id = '55019252' where key = 'pine_nuts';
update public.basket_item_sizes set walmart_item_id = '804851997' where item_key = 'pine_nuts' and pack = '4 oz tub';
update public.basket_items set walmart_item_id = '37342910', walmart_pack_quantity = 1.07 * pack_quantity where key = 'pork_chops';
update public.basket_items set walmart_item_id = '22027024' where key = 'pouch';
update public.basket_items set walmart_item_id = '762982447' where key = 'prosciutto';
update public.basket_items set walmart_item_id = '10451510' where key = 'provolone';
update public.basket_items set walmart_item_id = '102181899' where key = 'quesadilla';
update public.basket_items set walmart_item_id = '51259215' where key = 'red_onion';
update public.basket_items set walmart_item_id = '217612954' where key = 'red_pepper';
update public.basket_items set walmart_item_id = '1823515497' where key = 'ribeye';
update public.basket_items set walmart_item_id = '25568349' where key = 'rice_vinegar';
update public.basket_items set walmart_item_id = '10421729' where key = 'rolls';
update public.basket_items set walmart_item_id = '10532755' where key = 'romaine';
update public.basket_items set walmart_item_id = '10315375' where key = 'saltines';
update public.basket_items set walmart_item_id = '10533366' where key = 'sausage_patties';
update public.basket_items set walmart_item_id = '51259361' where key = 'scallions';
update public.basket_items set walmart_item_id = '110322105' where key = 'sesame_oil';
update public.basket_items set walmart_item_id = '614782809' where key = 'sesame_seeds';
update public.basket_items set walmart_item_id = '564272494' where key = 'shrimp';
update public.basket_items set walmart_item_id = '785841258' where key = 'smoked_paprika';
update public.basket_items set walmart_item_id = '12335110' where key = 'sour_cream';
update public.basket_item_sizes set walmart_item_id = '12335111' where item_key = 'sour_cream' and pack = '16 oz tub';
update public.basket_items set walmart_item_id = '10535103' where key = 'soy';
update public.basket_item_sizes set walmart_item_id = '10452919' where item_key = 'soy' and pack = '15 fl oz';
update public.basket_items set walmart_item_id = '13893738' where key = 'spinach';
update public.basket_items set walmart_item_id = '10315162' where key = 'sugar';
update public.basket_items set walmart_item_id = '559839182' where key = 'sweet_paprika';
update public.basket_items set walmart_item_id = '567535646' where key = 'thyme';
update public.basket_items set walmart_item_id = '10415519' where key = 'tomato_paste';
update public.basket_items set walmart_item_id = '10415493' where key = 'tomato_sauce';
update public.basket_items set walmart_item_id = '10450990' where key = 'tomatoes';
update public.basket_items set walmart_item_id = '44391338', walmart_pack_quantity = 0.65 * pack_quantity where key = 'top_sirloin';
update public.basket_items set walmart_item_id = '10309357' where key = 'tortilla';
update public.basket_items set walmart_item_id = '167794433' where key = 'turkey';
update public.basket_items set walmart_item_id = '282943102' where key = 'vinegar';
update public.basket_item_sizes set walmart_item_id = '10450997' where item_key = 'vinegar' and pack = '32 fl oz bottle';
update public.basket_items set walmart_item_id = '12157940' where key = 'worcest';
update public.basket_items set walmart_item_id = '44391040' where key = 'yellow_squash';
update public.basket_items set walmart_item_id = '19857829' where key = 'yogurt';
update public.basket_items set walmart_item_id = '182429846' where key = 'yogurt5';
update public.basket_items set walmart_item_id = '42700530' where key = 'yukon';
update public.basket_items set walmart_item_id = '44390947' where key = 'zucchini';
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
