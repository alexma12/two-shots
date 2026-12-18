// Built-in words for Speed round (the app picks the word) and for bots.
// Common, dictionary-valid single words, 4–7 letters.

export const WORD_LISTS = {
  '🍕 Food': [
    'APPLE', 'BACON', 'BAGEL', 'BREAD', 'BURGER', 'BUTTER', 'CANDY', 'CARROT', 'CHEESE', 'CHERRY',
    'COOKIE', 'DONUT', 'GRAPE', 'HONEY', 'LEMON', 'MANGO', 'MELON', 'NOODLE', 'OLIVE', 'ONION',
    'PASTA', 'PEACH', 'PEPPER', 'PICKLE', 'PIZZA', 'POTATO', 'RAMEN', 'SALAD', 'SUSHI', 'TACO',
    'TOAST', 'WAFFLE', 'YOGURT', 'BANANA', 'CELERY', 'GARLIC', 'MUFFIN', 'PANCAKE', 'SPINACH', 'TOMATO',
  ],
  '🐾 Animals': [
    'BEAR', 'CAMEL', 'CHEETAH', 'DOLPHIN', 'DONKEY', 'EAGLE', 'FALCON', 'FERRET', 'GIRAFFE', 'GOOSE',
    'HAMSTER', 'HORSE', 'KOALA', 'LEMUR', 'LIZARD', 'LLAMA', 'MONKEY', 'MOOSE', 'OTTER', 'PANDA',
    'PARROT', 'PENGUIN', 'PIGEON', 'RABBIT', 'SHARK', 'SKUNK', 'SLOTH', 'SNAKE', 'SPIDER', 'SQUID',
    'TIGER', 'TURTLE', 'WALRUS', 'WHALE', 'ZEBRA', 'BADGER', 'BEAVER', 'JAGUAR', 'OCTOPUS', 'RACCOON',
  ],
  '⚽ Sports': [
    'BOXING', 'CHESS', 'CRICKET', 'CYCLING', 'DARTS', 'DIVING', 'FENCING', 'GOLF', 'HOCKEY', 'JUDO',
    'KARATE', 'POLO', 'ROWING', 'RUGBY', 'SAILING', 'SKIING', 'SOCCER', 'SURFING', 'TENNIS', 'BOWLING',
    'ARCHERY', 'BASEBALL', 'KAYAK', 'SPRINT', 'TRACK', 'GOALIE', 'REFEREE', 'TROPHY', 'MEDAL', 'RACKET',
  ],
  '🏠 Around the house': [
    'BLANKET', 'BUCKET', 'CANDLE', 'CARPET', 'CHAIR', 'CLOCK', 'COUCH', 'CURTAIN', 'DRAWER', 'FRIDGE',
    'HAMMER', 'KETTLE', 'LADDER', 'LAMP', 'MIRROR', 'OVEN', 'PILLOW', 'PLATE', 'SHELF', 'SHOWER',
    'SPOON', 'TABLE', 'TOASTER', 'TOWEL', 'VACUUM', 'WINDOW', 'BROOM', 'FORK', 'KNIFE', 'SOFA',
  ],
  '🌳 Nature': [
    'BEACH', 'CANYON', 'CLOUD', 'DESERT', 'FOREST', 'FLOWER', 'GLACIER', 'ISLAND', 'JUNGLE', 'LAKE',
    'MEADOW', 'MOUNTAIN', 'OCEAN', 'PLANET', 'RAINBOW', 'RIVER', 'SNOW', 'STORM', 'STREAM', 'SUNSET',
    'THUNDER', 'TORNADO', 'VALLEY', 'VOLCANO', 'WAVE', 'BREEZE', 'CORAL', 'PEBBLE', 'SAPLING', 'TULIP',
  ],
  '💼 Jobs': [
    'BAKER', 'BARBER', 'BUTCHER', 'CHEF', 'DENTIST', 'DOCTOR', 'DRIVER', 'FARMER', 'JUDGE', 'LAWYER',
    'NURSE', 'PAINTER', 'PILOT', 'PLUMBER', 'POET', 'SAILOR', 'SINGER', 'SURGEON', 'TAILOR', 'TEACHER',
    'WAITER', 'WRITER', 'ACTOR', 'CLOWN', 'DANCER', 'MAYOR', 'MINER', 'BANKER', 'COACH', 'GUARD',
  ],
  '👕 Clothing': [
    'APRON', 'BELT', 'BLAZER', 'BOOTS', 'COAT', 'GLOVES', 'HOODIE', 'JACKET', 'JEANS', 'MITTENS',
    'PAJAMAS', 'SANDAL', 'SCARF', 'SHIRT', 'SHORTS', 'SKIRT', 'SLIPPER', 'SNEAKER', 'SOCKS', 'SWEATER',
    'TIE', 'VEST', 'BEANIE', 'BIKINI', 'CLOAK', 'DRESS', 'GOWN', 'POCKET', 'ROBE', 'TUXEDO',
  ],
}

export const CATEGORIES = Object.keys(WORD_LISTS)
export const ALL_WORDS = [...new Set(Object.values(WORD_LISTS).flat())]

/** A random { word, category } not used recently. */
export function pickWord(used = [], category = null, maxLetters = Infinity) {
  const cats = category ? [category] : CATEGORIES
  const all = cats.flatMap((c) => WORD_LISTS[c].map((word) => ({ word, category: c })))
  const short = all.filter((p) => p.word.length <= maxLetters)
  const pool = short.length ? short : all
  const fresh = pool.filter((p) => !used.includes(p.word))
  const from = fresh.length ? fresh : pool
  return from[Math.floor(Math.random() * from.length)]
}
