// Walmart products for the add-to-cart link, by basket item key (PRD 02 phase 4). Found on
// walmart.com 2026-11-30; recheck now and then for discontinued items (docs/grocery-services.md).
// Each comment is the Walmart listing, so a swapped or missing product is easy to spot. Items not
// listed here come back as unmatched lines, so the handoff still sends what it can.
//
// Not on Walmart: marinara (Filippo Berio), mozz_log (Galbani pre-sliced log, case only),
// pollo_asado (Costco), sw_hashbrowns (Simply Potatoes Southwest Style).

export type WalmartItem = {
  // The item id for the price book's base pack (the number at the end of a walmart.com/ip URL)
  id: string
  // For items priced per lb: pounds in one Walmart unit. Trays sold in a weight range use the low
  // end, so the cart covers what the recipes need.
  lbPerUnit?: number
  // Ids for the price book's other pack sizes, keyed by the size's pack label
  sizes?: Record<string, string>
}

export const WALMART_ITEMS: Record<string, WalmartItem> = {
  // Goya Pasta De Achiote (Annatto Paste), 3.5 oz
  achiote: { id: '548926063' },
  // La Costena Chipotle Peppers in Adobo Sauce, 7 oz
  adobo: { id: '13424766' },
  // StarKist Chunk White Albacore Tuna in Water, 5 oz Can
  albacore: { id: '13448859' },
  // Chosen Foods Refined Avocado Oil, 8.4 fl oz
  avo_oil: { id: '474478048' },
  // Fresh Hass Avocados, Each
  avocado: { id: '44390949' },
  // Fresh Yellow Petite (Baby) Potatoes, 1.5 lb Bag
  baby_pot: { id: '44391123' },
  // Bar-S Naturally Hardwood Smoked Thick Cut Bacon, 12 oz
  // 16 oz pack (~14 slices): Great Value Naturally Hickory Smoked Thick Cut Sliced Bacon, 16 oz
  bacon: { id: '31952144', sizes: { '16 oz pack (~14 slices)': '44391087' } },
  // HORMEL BLACK LABEL Bacon, Center Cut, Gluten Free, 12 oz
  bacon_center: { id: '15570886' },
  // Fresh Basil, 1.5 oz Clamshell
  basil: { id: '3362616751' },
  // Fresh Green Bell Pepper, Each
  bell_green: { id: '44390945' },
  // Fresh Red Bell Pepper, 1 Each
  bell_red: { id: '44391581' },
  // Great Value Reduced Sodium Black Beans, 15.25 oz
  black_beans: { id: '22002646' },
  // Hinode Sweet & Nutty Black Rice, 16 oz Bag
  black_rice: { id: '54276117' },
  // Zatarain's New Orleans Style Blackened Seasoning, 3 oz
  blackening: { id: '10293323' },
  // Fresh Broccoli Crowns, Each
  broccoli: { id: '51259378', lbPerUnit: 0.6 },
  // Great Value Chicken Broth, 14.5 oz Can
  // 32 fl oz carton: Great Value Chicken Broth, 32 oz Carton
  broth: { id: '10314956', sizes: { '32 fl oz carton': '10899013' } },
  // Great Value Brown Rice, Whole Grain, 16 oz
  brown_rice: { id: '13045034' },
  // Great Value Light Brown Sugar, 32 oz
  brown_sugar: { id: '10315012' },
  // Great Value Salted Butter Sticks, 8 oz, 2 Sticks
  // 1 lb (32 tbsp): Great Value Salted Butter, 16 oz, 4 Sticks
  butter: { id: '1416786932', sizes: { '1 lb (32 tbsp)': '26954458' } },
  // Jones Dairy Farm Hickory Smoked Canadian Pork Loin Bacon, 6 oz
  canadian: { id: '15680977' },
  // Great Value Cayenne Pepper, 2.25 oz
  cayenne: { id: '444055049' },
  // Fresh Celery Stalk, Each
  celery: { id: '51259411' },
  // Tillamook Extra Sharp White Cheddar Cheese Block, 8 oz
  cheddar: { id: '197994641' },
  // Fresh Grape Tomato, 10 oz Package
  cherry_tom: { id: '10451313' },
  // Great Value All Natural Boneless Skinless Chicken Breasts, 3 lb (Frozen)
  chicken_breast: { id: '10414680', lbPerUnit: 3 },
  // Aidells Italian Style Smoked Chicken Sausage with Mozzarella, 12 oz, 4 Count
  chicken_sausage_italian: { id: '13281973' },
  // Freshness Guaranteed Boneless Skinless Chicken Thighs, 2.75 - 4.0 lb Tray
  chicken_thigh: { id: '778091348', lbPerUnit: 2.75 },
  // Great Value Garbanzos Chick Peas, 15.5 oz
  chickpeas: { id: '10534041' },
  // Great Value Chili Powder, 3 oz
  chili_powder: { id: '157643393' },
  // Chuck Roast, Choice Angus Beef, Fresh, 1.6 - 2.85 lb
  chuck: { id: '8386854802', lbPerUnit: 1.6 },
  // Fresh Whole Green Cilantro Bunch, 1 Bunch
  cilantro: { id: '160597260' },
  // Great Value Golden Sweet Whole Kernel Corn, 15 oz
  corn: { id: '10315427' },
  // Great Value No Salt Added Golden Sweet Whole Kernel Corn, 15.25 oz
  corn_nsa: { id: '589659824' },
  // Mission White Corn Tortillas, 30 Count, 27.5 oz
  corn_tortilla: { id: '15610880' },
  // Great Value Corn Starch, 16 oz
  cornstarch: { id: '54802256' },
  // Cacique Cotija Cheese, 10-12 oz
  cotija: { id: '10451926' },
  // Good Culture Classic Simply Cottage Cheese, 2% Milk Fat, 5.3 oz
  // 2 × 5.3 oz cups: Daisy Low Fat Cottage Cheese, 2% Milkfat, 2-Pack 5.3 oz Cups
  // 16 oz tub: Great Value 2% Lowfat Small Curd Cottage Cheese, 16 oz Tub
  cottage: { id: '498548580', sizes: { '2 × 5.3 oz cups': '572795389', '16 oz tub': '12444446' } },
  // Philadelphia Reduced Fat Cream Cheese Spread, 8 oz Tub
  cream_cheese_lf: { id: '10295323' },
  // Hunt's No Salt Added Crushed Tomatoes, 28 oz Can
  crushed_tomatoes: { id: '40265446' },
  // Fresh Cucumber, Each
  cucumber: { id: '44390954' },
  // Great Value Ground Cumin, 2.5 oz
  cumin: { id: '985501095' },
  // Great Value Dill Weed, 0.75 oz
  dill_dried: { id: '929950821' },
  // Great Value Large White Eggs, 6 Count
  // 12 ct: Great Value Large White Eggs, 12 Count
  // 18 ct: Great Value Large White Eggs, 18 Count
  eggs: { id: '172144435', sizes: { '12 ct': '145051970', '18 ct': '172844767' } },
  // Great Value 100% Liquid Egg Whites, 32 oz
  eggwhites: { id: '13925176' },
  // Beef Choice Angus Eye of Round Steak, 0.7 - 1.3 lb
  eye_of_round: { id: '643955543', lbPerUnit: 0.7 },
  // Frigo Crumbled Feta Cheese, 5 oz Cup
  feta: { id: '34729673' },
  // Flank Steak, Choice Angus Beef, 1 per Tray, Fresh, 0.58 - 1.74 lb
  flank: { id: '178881423', lbPerUnit: 0.58 },
  // Great Value All Purpose Enriched Flour 2LB Bag
  // 5 lb bag: Great Value All-Purpose Enriched Bleached Wheat Flour, 5 lb Bag
  flour: { id: '19802852', sizes: { '5 lb bag': '10403017' } },
  // Fresh Produce, Garlic Bulb Fresh Whole, Each
  garlic: { id: '44391100' },
  // McCormick Kosher Garlic Powder, 3.12 oz Bottle
  garlic_powder: { id: '10535033' },
  // Fresh Ginger Root, Each
  ginger: { id: '44391005', lbPerUnit: 0.2 },
  // DeLallo Italian Mini Potato Gnocchi, 16 oz
  gnocchi: { id: '114543253' },
  // Marketside Grass-Fed Beef Top Sirloin Steak 0.5-1.0 lb
  grass_fed_sirloin: { id: '330655393', lbPerUnit: 0.5 },
  // All Natural 90% Lean/10% Fat Ground Beef Sirloin, 1 lb Tray
  ground_beef: { id: '22218203' },
  // Robinson Fresh Orange Habanero Chili Peppers, 4 oz
  habanero: { id: '51259374' },
  // Oscar Mayer Deli Fresh Honey Uncured Ham, 9 oz Pack
  ham: { id: '10292751' },
  // Ore-Ida Southern Style Diced Hash Brown Potatoes, 32 oz Bag
  hashbrowns: { id: '10794791' },
  // Fresh Dill, 0.5 oz Clamshell
  herbs: { id: '2623469649' },
  // Maier's Premium Italian Plain Hoagie Rolls, 6 count, 18 oz Bag
  hoagie: { id: '10402933' },
  // Great Value Italian Seasoning, 0.95 oz
  italian: { id: '637648335' },
  // Fresh Jalapenos, Each (Approx 10 per lb)
  jalapeno: { id: '44391018', lbPerUnit: 0.1 },
  // Great Value Jasmine Rice, 2 lb
  jasmine_rice: { id: '36874820' },
  // Kerrygold Grass-fed Reserve Irish Cheddar, 7 oz
  kerrygold_reserve: { id: '130192367' },
  // Great Value Dark Red Kidney Beans, 15.5 oz Can
  kidney: { id: '10534045' },
  // Marketside Leg of Lamb, Bone-In, 3.0 - 7.5 lb
  lamb_leg: { id: '138022288', lbPerUnit: 3 },
  // Fresh Lemon, Each
  lemon: { id: '41752773' },
  // Lawry's Lemon Pepper Blend, 2.25 oz Bottle
  lemon_pepper: { id: '10804938' },
  // Fresh Lime, Each
  lime: { id: '44391008' },
  // Fresh Mangoes, Each
  mango: { id: '994998279' },
  // Fairlife Ultra-Filtered Lactose Free Skim Fat Free Milk, 52 fl oz
  milk: { id: '43984342' },
  // Monterey Fresh Whole Baby Bella (Brown) Mushrooms, 8 oz
  mushrooms: { id: '16618670' },
  // New York Bakery Real Garlic Breadsticks, 10.5 oz, 6 Count, Frozen
  ny_garlic_breadsticks: { id: '10805050' },
  // Simply Orange Pulp Free Orange Juice, 11.5 fl oz Bottle
  oj: { id: '35042673' },
  // Great Value Extra Virgin Olive Oil, 17 fl oz
  olive_oil: { id: '10315102' },
  // Fresh Whole Yellow Onion, Each
  onion: { id: '51259212' },
  // McCormick Onion Powder, 2.62 oz Bottle
  onion_powder: { id: '10535034' },
  // Great Value Oregano Leaves, 0.87 oz
  oregano: { id: '631368530' },
  // Lee Kum Kee Panda Brand Oyster Sauce, 9 oz
  oyster_sauce: { id: '30894576' },
  // Great Value Plain Panko Bread Crumbs, 8 oz
  panko: { id: '21656980' },
  // BelGioioso Freshly Grated Parmesan Cheese, 5 oz Cup
  // 8 oz wedge: BelGioioso Parmesan Cheese Wedge, 8 oz
  parm: { id: '187292653', sizes: { '8 oz wedge': '10291406' } },
  // BelGioioso Parmesan Cheese Wedge, 8 oz
  parm_block: { id: '10291406' },
  // Great Value Penne Rigate, 16 oz Box
  pasta: { id: '10534084' },
  // Fresh Asian Pears, Each
  pear: { id: '539860003' },
  // Great Value Ground Black Pepper, 3 oz
  pepper: { id: '44662573' },
  // Great Value Whole Pepperoncini, 12 fl oz
  pepperoncini: { id: '185310896' },
  // Great Value Kosher Dill Spears, 24 fl oz
  pickles: { id: '10533388' },
  // Nature's Eats Raw Pine Nuts, 2 oz
  // 4 oz tub: Great Value Pine Nuts, 4 oz
  pine_nuts: { id: '55019252', sizes: { '4 oz tub': '804851997' } },
  // Pork Center Cut Loin Chops Boneless, 4 count, 1.07 - 1.449 lb Tray
  pork_chops: { id: '37342910', lbPerUnit: 1.07 },
  // StarKist Tuna Creations Lemon Pepper, 2.6 oz Pouch
  pouch: { id: '22027024' },
  // COLUMBUS Sliced Pork Prosciutto, 3 oz Tray
  prosciutto: { id: '762982447' },
  // Great Value Deli Style Sliced Non-Smoked Provolone Cheese, 8 oz, 12 Slices
  provolone: { id: '10451510' },
  // La Morenita Queso Oaxaca Ball, 8 oz
  quesadilla: { id: '102181899' },
  // Fresh Whole Red Onion, Each
  red_onion: { id: '51259215' },
  // Great Value Crushed Red Pepper, 1.75 oz
  red_pepper: { id: '217612954' },
  // Thin Ribeye Shaved Steak, Choice Angus Beef, 7 per Tray, 0.79 - 2.0 lb
  ribeye: { id: '1823515497' },
  // Marukan Genuine Brewed Rice Vinegar, 12 fl oz
  rice_vinegar: { id: '25568349' },
  // King's Hawaiian Original Hawaiian Sweet Rolls, 12 Count
  rolls: { id: '10421729' },
  // Fresh Romaine Lettuce Hearts, 3 Count
  romaine: { id: '10532755' },
  // Great Value Saltine Crackers, 16 oz (4 sleeves)
  saltines: { id: '10315375' },
  // Bob Evans Original Pork Sausage Patties, 12 oz, 8 ct
  sausage_patties: { id: '10533366' },
  // Fresh Green Onions, 1 Bunch
  scallions: { id: '51259361' },
  // Kikkoman 100% Pure Sesame Oil, 5 fl oz
  sesame_oil: { id: '110322105' },
  // Great Value Sesame Seeds, 2.2 oz
  sesame_seeds: { id: '614782809' },
  // Great Value Jumbo Raw Peeled Deveined Tail-Off Shrimp, 16 oz Bag, 21-30 ct, Frozen
  shrimp: { id: '564272494' },
  // Great Value Smoked Paprika, 2 oz
  smoked_paprika: { id: '785841258' },
  // Great Value All Natural Sour Cream, 8 oz Tub
  // 16 oz tub: Great Value Original Sour Cream, 16 oz Tub
  sour_cream: { id: '12335110', sizes: { '16 oz tub': '12335111' } },
  // Kikkoman Less Sodium Soy Sauce, 10 fl oz
  // 15 fl oz: Kikkoman Less Sodium Soy Sauce, 15 fl oz Bottle
  soy: { id: '10535103', sizes: { '15 fl oz': '10452919' } },
  // Marketside Fresh Spinach, 10 oz Bag
  spinach: { id: '13893738' },
  // Great Value Pure Granulated Sugar, 4 lb
  sugar: { id: '10315162' },
  // Great Value Paprika, 2.5 oz
  sweet_paprika: { id: '559839182' },
  // Great Value Thyme Leaves, 0.75 oz
  thyme: { id: '567535646' },
  // Great Value Tomato Paste, 6 oz
  tomato_paste: { id: '10415519' },
  // Great Value No Salt Added Tomato Sauce, 8 oz
  tomato_sauce: { id: '10415493' },
  // Great Value Diced Tomatoes in Tomato Juice, 14.5 oz Can
  tomatoes: { id: '10450990' },
  // Top Sirloin Steak, Choice Angus Beef, 1 per Tray, 0.65 - 1.8 lb
  top_sirloin: { id: '44391338', lbPerUnit: 0.65 },
  // Mission Super Soft Taco Flour Tortillas, 10 Count, 17.5 oz
  tortilla: { id: '10309357' },
  // JENNIE-O Fresh Lean Ground Turkey, 93% Lean/7% Fat, 1 lb Tray
  turkey: { id: '167794433' },
  // Great Value Distilled White Vinegar
  // 32 fl oz bottle: Great Value Distilled White Vinegar, 32 fl oz
  vinegar: { id: '282943102', sizes: { '32 fl oz bottle': '10450997' } },
  // Great Value Worcestershire Sauce, 10 fl oz
  worcest: { id: '12157940' },
  // Fresh Yellow Squash, Each
  yellow_squash: { id: '44391040' },
  // FAGE Total All Natural Nonfat Plain Greek Strained Yogurt, 5.3 oz
  yogurt: { id: '19857829' },
  // FAGE Total All Natural Whole Milk Plain Greek Strained Yogurt, 5.3 oz
  yogurt5: { id: '182429846' },
  // Yukon Gold Potatoes, 3 lb Bag
  yukon: { id: '42700530' },
  // Fresh Zucchini Squash, Each
  zucchini: { id: '44390947' },
}
