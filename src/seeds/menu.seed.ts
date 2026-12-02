import 'tsconfig-paths/register';
import { connect, disconnect } from 'mongoose';
import { dbConnection } from '@databases';
import menuItemModel, { DietType, MenuItem, MenuVariant } from '@models/menuItem.model';

type SeedEntry = Omit<MenuItem, 'popularity' | 'isAvailable'>;

const single = (price: number, label = 'Regular'): MenuVariant[] => [{ label, aliases: [label.toLowerCase(), 'single'], price, isDefault: true }];

const halfFull = (halfPrice: number, fullPrice: number): MenuVariant[] => [
  { label: 'Half', aliases: ['half', 'aadha', 'half plate'], price: halfPrice },
  { label: 'Full', aliases: ['full', 'full plate'], price: fullPrice },
];

const chickenHandi = (platePrice: number, halfHandiPrice: number, fullHandiPrice: number): MenuVariant[] => [
  { label: 'Plate (4 pcs)', aliases: ['plate', 'single', 'portion', '4 pcs'], price: platePrice },
  { label: 'Half Handi (8 pcs)', aliases: ['half handi', 'half', 'aadha handi', '8 pcs'], price: halfHandiPrice },
  { label: 'Full Handi (16 pcs)', aliases: ['full handi', 'full', '16 pcs'], price: fullHandiPrice },
];

const muttonHandi = (portionPrice: number, halfHandiPrice: number, fullHandiPrice: number): MenuVariant[] => [
  { label: 'Portion', aliases: ['portion', 'plate', 'single'], price: portionPrice },
  { label: 'Half Handi', aliases: ['half handi', 'half', 'aadha handi'], price: halfHandiPrice },
  { label: 'Full Handi', aliases: ['full handi', 'full'], price: fullHandiPrice },
];

const item = (name: string, category: string, dietType: DietType, variants: MenuVariant[], aliases: string[] = []): SeedEntry => ({
  name,
  category,
  dietType,
  variants,
  aliases: Array.from(new Set([name.toLowerCase(), ...aliases.map(a => a.toLowerCase())])),
});

export const MENU_SEED_ITEMS: SeedEntry[] = [
  // VEG SOUPS
  item('Tomato Soup', 'VEG SOUPS', 'veg', single(149), ['tamatar soup']),
  item('Veg Manchow Soup', 'VEG SOUPS', 'veg', single(149), ['veg manchao soup', 'manchow soup veg']),
  item('Veg Hot N Sour Soup', 'VEG SOUPS', 'veg', single(149), ['veg hot and sour soup', 'hot n sour soup veg']),

  // NON-VEG SOUPS
  item('Chicken Manchow Soup', 'NON-VEG SOUPS', 'non-veg', single(159), ['chicken manchao soup', 'manchow soup chicken']),
  item('Chicken Hot N Sour Soup', 'NON-VEG SOUPS', 'non-veg', single(159), ['chicken hot and sour soup']),
  item('Chicken Lemon Coriander Soup', 'NON-VEG SOUPS', 'non-veg', single(159), ['lemon coriander chicken soup']),

  // EGG SNACKS
  item('Boiled Eggs (2 pcs)', 'EGG SNACKS', 'egg', single(49, '2 pcs'), ['boiled egg', 'boiled eggs', 'ubla anda']),
  item('Boiled Fry Eggs (2 pcs)', 'EGG SNACKS', 'egg', single(59, '2 pcs'), ['boiled fry egg', 'boiled fry eggs']),
  item('Egg Bhurji', 'EGG SNACKS', 'egg', single(109), ['anda bhurji', 'egg burji']),
  item('Boiled Egg Bhurji', 'EGG SNACKS', 'egg', single(149), ['boiled anda bhurji']),
  item('Omelette', 'EGG SNACKS', 'egg', single(99), ['omlet', 'egg omelette', 'plain omelette']),
  item('Masala Omelette', 'EGG SNACKS', 'egg', single(109), ['masala omlet']),
  item('Egg Pakoda', 'EGG SNACKS', 'egg', single(179), ['anda pakoda', 'egg pakora']),
  item('Half Fry', 'EGG SNACKS', 'egg', single(89), ['half fry egg', 'egg half fry']),

  // VEG SNACKS
  item('Chips N Nuts', 'VEG SNACKS', 'veg', single(119), ['chips and nuts']),
  item('Peanut Masala', 'VEG SNACKS', 'veg', single(149), ['masala peanut', 'singdana masala']),
  item('Peanut Fry', 'VEG SNACKS', 'veg', single(139), ['fried peanut']),
  item('Boiled Peanut', 'VEG SNACKS', 'veg', single(119), ['boiled peanuts']),
  item('Green Peas Fry', 'VEG SNACKS', 'veg', single(149), ['matar fry']),
  item('Green Peas Garlic Fry', 'VEG SNACKS', 'veg', single(179), ['matar garlic fry']),
  item('Onion Pakoda', 'VEG SNACKS', 'veg', single(169), ['kanda bhaji', 'pyaz pakoda', 'onion pakora']),
  item('Paneer Pakoda', 'VEG SNACKS', 'veg', single(189), ['panir pakoda', 'paneer pakora']),
  item('Snacks Dal', 'VEG SNACKS', 'veg', single(219), ['dal snacks']),
  item('Biscuit Roti', 'VEG SNACKS', 'veg', single(49), ['bhakri biscuit']),
  item('Cheese Biscuit Roti', 'VEG SNACKS', 'veg', single(69)),
  item('Garlic Fry', 'VEG SNACKS', 'veg', single(149), ['lasun fry']),

  // FRIES
  item('French Fries', 'FRIES', 'veg', single(149), ['fries', 'salted fries', 'finger chips']),
  item('Cheesy Fries', 'FRIES', 'veg', single(169), ['cheese fries']),
  item('Peri-Peri Fries', 'FRIES', 'veg', single(159), ['peri peri fries', 'periperi fries']),

  // PAPAD
  item('Roast Papad', 'PAPAD', 'veg', single(29), ['roasted papad']),
  item('Fry Papad', 'PAPAD', 'veg', single(39), ['fried papad']),
  item('Roasted Masala Papad', 'PAPAD', 'veg', single(49), ['masala papad']),

  // VEG STARTERS
  item('Veg Manchurian', 'VEG STARTERS', 'veg', single(189), ['manchurian', 'veg manchurian dry']),
  item('Gobhi Manchurian', 'VEG STARTERS', 'veg', single(189), ['gobi manchurian']),
  item('Chilly Gobhi', 'VEG STARTERS', 'veg', single(189), ['chilli gobi', 'chilly gobi']),
  item('Crispy Veg', 'VEG STARTERS', 'veg', single(219), ['veg crispy']),
  item('Crispy Corn', 'VEG STARTERS', 'veg', single(239), ['corn crispy']),
  item('Chilly Paneer', 'VEG STARTERS', 'veg', single(249), ['chilli paneer', 'paneer chilly', 'paneer chilli']),
  item('Paneer 65', 'VEG STARTERS', 'veg', single(249), ['panir 65']),
  item('Honey Chilly Potato', 'VEG STARTERS', 'veg', single(219), ['honey chilli potato']),
  item('Chilly Channa', 'VEG STARTERS', 'veg', single(179), ['chilli chana', 'chana chilly']),
  item('Chilly Mushroom', 'VEG STARTERS', 'veg', single(259), ['chilli mushroom', 'mushroom chilly']),
  item('Crispy Paneer', 'VEG STARTERS', 'veg', single(249), ['paneer crispy']),
  item('Cheese Ball', 'VEG STARTERS', 'veg', single(269), ['cheese balls']),

  // NON-VEG STARTERS
  item('Chilly Chicken', 'NON-VEG STARTERS', 'non-veg', single(259), ['chilli chicken', 'chicken chilly', 'chicken chilli']),
  item('Chicken 65', 'NON-VEG STARTERS', 'non-veg', single(259)),
  item('Crispy Chicken', 'NON-VEG STARTERS', 'non-veg', single(259), ['chicken crispy']),
  item('Jungli Chicken', 'NON-VEG STARTERS', 'non-veg', single(279), ['jangli chicken']),
  item(
    'Chicken Lollipop',
    'NON-VEG STARTERS',
    'non-veg',
    [
      { label: 'Dry', aliases: ['dry', 'chicken lollipop dry'], price: 349, isDefault: true },
      { label: 'Sauce', aliases: ['sauce', 'gravy', 'masala', 'chicken lollipop sauce'], price: 349 },
    ],
    ['chicken lolipop', 'chicken lollypop', 'lollipop'],
  ),
  item('Chilly Prawns', 'NON-VEG STARTERS', 'non-veg', single(349), ['chilli prawns', 'prawns chilly']),
  item('Chicken Pakoda', 'NON-VEG STARTERS', 'non-veg', single(269), ['chicken pakora']),

  // VEG CHINESE
  item('Veg Noodles', 'VEG CHINESE', 'veg', single(189), ['noodles']),
  item('Veg Manchurian Noodles', 'VEG CHINESE', 'veg', single(209), ['manchurian noodles']),
  item('Veg Hakka Noodles', 'VEG CHINESE', 'veg', single(209), ['hakka noodles']),
  item('Veg Schezwan Noodles', 'VEG CHINESE', 'veg', single(199), ['schezwan noodles', 'sezwan noodles']),
  item('Fried Rice', 'VEG CHINESE', 'veg', single(239), ['veg fried rice']),
  item('Manchurian Rice', 'VEG CHINESE', 'veg', single(259), ['veg manchurian rice']),
  item('Schezwan Rice', 'VEG CHINESE', 'veg', single(249), ['veg schezwan rice', 'schezwan fried rice']),
  item('Paneer Rice', 'VEG CHINESE', 'veg', single(239), ['paneer fried rice']),

  // NON-VEG CHINESE
  item('Chicken Noodles', 'NON-VEG CHINESE', 'non-veg', single(249)),
  item('Chicken Hakka Noodles', 'NON-VEG CHINESE', 'non-veg', single(269)),
  item('Chicken Schezwan Noodles', 'NON-VEG CHINESE', 'non-veg', single(259)),
  item('Chicken Fried Rice', 'NON-VEG CHINESE', 'non-veg', single(259)),
  item('Chicken Schezwan Rice', 'NON-VEG CHINESE', 'non-veg', single(269)),
  item('Egg Fried Rice', 'NON-VEG CHINESE', 'egg', single(249), ['anda fried rice']),

  // VEG TANDOOR
  item('Paneer Tikka', 'VEG TANDOOR', 'veg', single(269), ['panir tika', 'paneer tika']),
  item('Paneer Garlic Tikka', 'VEG TANDOOR', 'veg', single(289), ['garlic paneer tikka']),
  item('Paneer Malai Tikka', 'VEG TANDOOR', 'veg', single(319), ['malai paneer tikka']),
  item('Paneer Pahadi Tikka', 'VEG TANDOOR', 'veg', single(279), ['pahadi paneer tikka']),
  item('Mushroom Tikka', 'VEG TANDOOR', 'veg', single(269)),
  item('Mushroom Malai Tikka', 'VEG TANDOOR', 'veg', single(319)),

  // NON-VEG TANDOOR
  item('Chicken Tandoori', 'NON-VEG TANDOOR', 'non-veg', halfFull(319, 559), ['tandoori chicken', 'tanduri chicken']),
  item('Chicken Tikka', 'NON-VEG TANDOOR', 'non-veg', single(319), ['chicken tika']),
  item('Chicken Garlic Tikka', 'NON-VEG TANDOOR', 'non-veg', single(349)),
  item('Chicken Malai Tikka', 'NON-VEG TANDOOR', 'non-veg', single(349)),
  item('Chicken Pahadi Tikka', 'NON-VEG TANDOOR', 'non-veg', single(349)),

  // VEG KEBABS
  item('Hara Bhara Kebab', 'VEG KEBABS', 'veg', single(239), ['hara bhara kabab']),
  item('Veg Sikh Kebab', 'VEG KEBABS', 'veg', single(249), ['veg seekh kebab', 'veg seekh kabab']),
  item('Paneer Sikh Kebab', 'VEG KEBABS', 'veg', single(299), ['paneer seekh kebab']),
  item('Cheese Paneer Sikh Kebab', 'VEG KEBABS', 'veg', single(319), ['cheese paneer seekh kebab']),

  // NON-VEG KEBABS
  item('Chicken Sikh Kebab', 'NON-VEG KEBABS', 'non-veg', single(349), ['chicken seekh kebab', 'chicken seekh kabab']),
  item('Chicken Palu Kebab', 'NON-VEG KEBABS', 'non-veg', single(379), ['chicken palu kabab']),

  // VEG MAIN COURSE
  item('Sev Bhaji', 'VEG MAIN COURSE', 'veg', single(219), ['shev bhaji']),
  item('Sev Tamatar', 'VEG MAIN COURSE', 'veg', single(229), ['sev tomato']),
  item('Mix Veg', 'VEG MAIN COURSE', 'veg', single(239), ['mixed veg']),
  item('Veg Kolhapuri', 'VEG MAIN COURSE', 'veg', single(249), ['veg kolapuri']),
  item('Veg Diwani Handi', 'VEG MAIN COURSE', 'veg', single(259), ['diwani handi']),
  item('Veg Takatak', 'VEG MAIN COURSE', 'veg', single(259), ['takatak veg']),
  item('Veg Kofta', 'VEG MAIN COURSE', 'veg', single(249)),
  item('Veg Kadai', 'VEG MAIN COURSE', 'veg', single(239), ['kadai veg']),
  item('Baingan Bharta', 'VEG MAIN COURSE', 'veg', single(209), ['baigan bharta', 'vangi bharit']),
  item('Veg Keema Kasturi', 'VEG MAIN COURSE', 'veg', single(259), ['veg kheema kasturi']),
  item('Veg Patiala', 'VEG MAIN COURSE', 'veg', single(299)),
  item('Mushroom Curry', 'VEG MAIN COURSE', 'veg', single(289)),
  item('Mushroom Masala', 'VEG MAIN COURSE', 'veg', single(299)),
  item('Jeera Aloo', 'VEG MAIN COURSE', 'veg', single(179), ['jira aloo', 'jeera alu']),
  item('Aloo Tomato Chutney', 'VEG MAIN COURSE', 'veg', single(229)),
  item('Kaju Curry', 'VEG MAIN COURSE', 'veg', single(349), ['cashew curry', 'kaju masala']),
  item('Zunka', 'VEG MAIN COURSE', 'veg', single(189), ['zhunka', 'pithla']),
  item('Aloo Gobhi Mutter', 'VEG MAIN COURSE', 'veg', single(239), ['aloo gobi matar']),
  item('Veg Anda Curry', 'VEG MAIN COURSE', 'veg', single(299)),

  // PANEER SPECIALS
  item('Paneer Masala', 'PANEER SPECIALS', 'veg', single(289), ['panir masala']),
  item('Paneer Mutter', 'PANEER SPECIALS', 'veg', single(289), ['matar paneer', 'mutter paneer']),
  item('Paneer Butter Masala', 'PANEER SPECIALS', 'veg', single(319), ['butter paneer', 'pbm']),
  item('Paneer Tikka Masala', 'PANEER SPECIALS', 'veg', single(319)),
  item('Paneer Kadhai', 'PANEER SPECIALS', 'veg', single(289), ['kadhai paneer', 'kadai paneer']),
  item('Paneer Bhurji', 'PANEER SPECIALS', 'veg', single(309), ['paneer burji']),
  item('Palak Paneer', 'PANEER SPECIALS', 'veg', single(289)),
  item('Paneer Lababdar', 'PANEER SPECIALS', 'veg', single(309)),

  // DAL
  item('Jeera Dal', 'DAL', 'veg', single(119), ['jira dal', 'plain dal']),
  item('Dal Tadka', 'DAL', 'veg', single(159), ['tadka dal']),
  item('Dal Fry', 'DAL', 'veg', single(149), ['fry dal']),
  item('Dal Kolhapuri', 'DAL', 'veg', single(179), ['kolhapuri dal']),

  // CHICKEN MAIN COURSE
  item('Chicken Bhuna', 'CHICKEN MAIN COURSE', 'non-veg', chickenHandi(299, 579, 1149), ['bhuna chicken', 'chicken bhoona']),
  item('Chicken Masala', 'CHICKEN MAIN COURSE', 'non-veg', chickenHandi(319, 599, 1179)),
  item('Chicken Saoji', 'CHICKEN MAIN COURSE', 'non-veg', chickenHandi(309, 599, 1149), ['chicken sauji', 'saoji chicken', 'chicken savji']),
  item('Chicken Rara', 'CHICKEN MAIN COURSE', 'non-veg', single(379)),
  item('Chicken Varadi', 'CHICKEN MAIN COURSE', 'non-veg', chickenHandi(309, 599, 1149), ['chicken varhadi', 'varadi chicken']),
  item('Chicken Rogan Josh', 'CHICKEN MAIN COURSE', 'non-veg', chickenHandi(309, 599, 1149)),
  item('Chicken Mughlai', 'CHICKEN MAIN COURSE', 'non-veg', chickenHandi(329, 619, 1199), ['chicken moghlai']),
  item('Chicken Afgani', 'CHICKEN MAIN COURSE', 'non-veg', chickenHandi(339, 629, 1249), ['chicken afghani']),
  item('Chicken Kolhapuri', 'CHICKEN MAIN COURSE', 'non-veg', chickenHandi(309, 599, 1149), ['chicken kolapuri']),
  item('Chicken Tikka Masala', 'CHICKEN MAIN COURSE', 'non-veg', single(379, '6 pcs'), ['chicken tika masala']),
  item('Chicken Kadai', 'CHICKEN MAIN COURSE', 'non-veg', chickenHandi(319, 599, 1179), ['kadai chicken', 'chicken kadhai']),
  item('Chicken Do Pyaja', 'CHICKEN MAIN COURSE', 'non-veg', chickenHandi(319, 599, 1179), ['chicken do pyaza']),
  item('Butter Chicken', 'CHICKEN MAIN COURSE', 'non-veg', single(399), ['murgh makhani']),

  // MUTTON MAIN COURSE
  item('Bhuna Mutton', 'MUTTON MAIN COURSE', 'non-veg', muttonHandi(379, 749, 1499), ['mutton bhuna']),
  item('Mutton Masala', 'MUTTON MAIN COURSE', 'non-veg', muttonHandi(389, 789, 1579)),
  item('Mutton Saoji', 'MUTTON MAIN COURSE', 'non-veg', muttonHandi(389, 779, 1569), ['mutton sauji', 'saoji mutton', 'mutton savji']),
  item('Mutton Varadi', 'MUTTON MAIN COURSE', 'non-veg', muttonHandi(389, 779, 1569), ['mutton varhadi']),
  item('Mutton Kolhapuri', 'MUTTON MAIN COURSE', 'non-veg', muttonHandi(389, 779, 1569), ['mutton kolapuri']),
  item('Mutton Mughlai', 'MUTTON MAIN COURSE', 'non-veg', muttonHandi(399, 789, 1579), ['mutton moghlai']),
  item('Kheema Kaleji', 'MUTTON MAIN COURSE', 'non-veg', single(389), ['keema kaleji', 'kima kaleji']),
  item('Khoor', 'MUTTON MAIN COURSE', 'non-veg', muttonHandi(389, 779, 1569), ['mutton khoor', 'paya']),

  // EGG CURRIES
  item('Egg Curry', 'EGG CURRIES', 'egg', single(179), ['anda curry']),
  item('Egg Masala', 'EGG CURRIES', 'egg', single(189), ['anda masala']),

  // VEG RICE & BIRYANI
  item('Plain Rice', 'VEG RICE & BIRYANI', 'veg', halfFull(79, 139), ['steamed rice', 'white rice', 'chawal']),
  item('Jeera Rice', 'VEG RICE & BIRYANI', 'veg', halfFull(99, 149), ['jira rice', 'zeera rice']),
  item('Garlic Rice', 'VEG RICE & BIRYANI', 'veg', halfFull(109, 159), ['burnt garlic rice']),
  item('Veg Pulao', 'VEG RICE & BIRYANI', 'veg', single(239), ['veg pulav']),
  item('Paneer Pulao', 'VEG RICE & BIRYANI', 'veg', single(259), ['paneer pulav']),
  item('Vegetable Biryani', 'VEG RICE & BIRYANI', 'veg', single(259), ['veg biryani']),
  item('Dal Khichdi', 'VEG RICE & BIRYANI', 'veg', single(239), ['dal khichadi', 'khichdi']),
  item('Namdeo Rice', 'VEG RICE & BIRYANI', 'veg', single(259), ['namdev rice']),

  // NON-VEG BIRYANI
  item('Anda Biryani', 'NON-VEG BIRYANI', 'egg', single(249), ['egg biryani']),
  item('Chicken Biryani', 'NON-VEG BIRYANI', 'non-veg', single(349)),
  item('Mutton Biryani', 'NON-VEG BIRYANI', 'non-veg', single(399)),

  // ROTI & BREAD
  item('Chapati', 'ROTI & BREAD', 'veg', single(19), ['chappati', 'phulka', 'fulka']),
  item('Tandoori Roti', 'ROTI & BREAD', 'veg', single(19), ['tanduri roti', 'roti']),
  item('Butter Roti', 'ROTI & BREAD', 'veg', single(25), ['tandoori butter roti']),
  item('Plain Naan', 'ROTI & BREAD', 'veg', single(49), ['naan']),
  item('Butter Naan', 'ROTI & BREAD', 'veg', single(59)),
  item('Garlic Naan', 'ROTI & BREAD', 'veg', single(69)),
  item('Butter Chapati', 'ROTI & BREAD', 'veg', single(25), ['butter chappati']),
  item('Laccha Paratha', 'ROTI & BREAD', 'veg', single(45), ['lacha paratha', 'lachha paratha', 'lacha parata']),

  // COLD BEVERAGES
  item('Water Bottle', 'COLD BEVERAGES', 'beverage', single(25), ['mineral water', 'bisleri', 'pani bottle']),
  item(
    'Cold Drink',
    'COLD BEVERAGES',
    'beverage',
    [
      { label: 'Small', aliases: ['small', '250ml', 'mini'], price: 30 },
      { label: 'Large', aliases: ['large', '600ml', 'big'], price: 60 },
    ],
    ['soft drink', 'coke', 'pepsi', 'sprite', 'thums up'],
  ),
  item('Soda', 'COLD BEVERAGES', 'beverage', single(40)),
  item('Tonic Water', 'COLD BEVERAGES', 'beverage', single(70)),
  item('Ginger Ale', 'COLD BEVERAGES', 'beverage', single(80)),
  item('Red Bull', 'COLD BEVERAGES', 'beverage', single(150), ['redbull']),
];

export async function seedMenuItems(): Promise<number> {
  const operations = MENU_SEED_ITEMS.map(entry => ({
    updateOne: {
      filter: { name: entry.name },
      update: {
        $set: {
          category: entry.category,
          dietType: entry.dietType,
          variants: entry.variants,
          isAvailable: true,
        },
        $addToSet: {
          aliases: { $each: entry.aliases },
        },
      },
      upsert: true,
    },
  }));

  const result = await menuItemModel.bulkWrite(operations);
  return result.upsertedCount + result.modifiedCount + result.matchedCount;
}

if (require.main === module) {
  (async () => {
    try {
      await connect(dbConnection.url, dbConnection.options);
      const count = await seedMenuItems();
      console.log(`Seeded/updated ${count} menu items successfully.`);
      await disconnect();
      process.exit(0);
    } catch (error) {
      console.error('Menu seed failed:', error);
      process.exit(1);
    }
  })();
}
