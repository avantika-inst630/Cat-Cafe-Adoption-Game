/* ──────────────────────────────────────────────────────────────
   The Cat Cafe · breed-colors.js
   A hand-picked colour palette for every TheCatAPI breed.

   TheCatAPI has no colour field, so these are curated by hand from
   what each breed typically looks like, then softened to fit the
   cosy watercolour palette. Keys are TheCatAPI breed ids ('abys',
   'beng', 'sphy' …), so they line up with the static breeds JSON
   once it exists: look a breed up with BREED_COATS[breed.id].

   Every coat has:
     name     breed name (shown on the little tag under the cat)
     pattern  how the markings are drawn:
                solid · tabby · spotted · pointed · patched · tortie · van · hairless
     fur      main coat colour
     light    belly + paws
     mark     colour of the stripes / spots / points / patches
   and optionally:
     mark2    a second patch colour (calico, tortoiseshell)
     tail     tail colour, if it differs from the fur
     earIn    inner-ear colour (default soft pink)
     eye      iris colour (blue for pointed cats, gold for dark cats);
              leave it out for the classic dot eyes
     dark     true for very dark coats: face lines are drawn in cream
     mitts    true when the paws are white even on a pointed cat
     ears     'fold' for folded ears, 'curl' for curled-back ears
   ────────────────────────────────────────────────────────────── */

const BLUE_EYE = '#8CB8DA';
const GOLD_EYE = '#E8B04A';
const GREEN_EYE = '#A7C27A';

const BREED_COATS = {
  abys: { name: 'Abyssinian',          pattern: 'solid',    fur: '#D99A62', light: '#F2CFA2', mark: '#B8743F' },
  aege: { name: 'Aegean',              pattern: 'patched',  fur: '#FBF3E6', light: '#FFFFFF', mark: '#E3A46A', mark2: '#7A6E69' },
  abob: { name: 'American Bobtail',    pattern: 'tabby',    fur: '#B89270', light: '#EBD8BF', mark: '#7A5A44' },
  acur: { name: 'American Curl',       pattern: 'tabby',    fur: '#E7D5BC', light: '#FAF0E2', mark: '#B49A7B', ears: 'curl' },
  asho: { name: 'American Shorthair',  pattern: 'tabby',    fur: '#C9C7C2', light: '#F1EFEA', mark: '#6F6A66' },
  awir: { name: 'American Wirehair',   pattern: 'patched',  fur: '#F4EADC', light: '#FFFAF2', mark: '#C79C76' },
  amau: { name: 'Arabian Mau',         pattern: 'tabby',    fur: '#C7A27E', light: '#EEDCC4', mark: '#8A6649' },
  amis: { name: 'Australian Mist',     pattern: 'spotted',  fur: '#C9A27A', light: '#EBD5B9', mark: '#8C6648' },
  bali: { name: 'Balinese',            pattern: 'pointed',  fur: '#F4E8D4', light: '#FBF4E8', mark: '#8A6A55', eye: BLUE_EYE },
  bamb: { name: 'Bambino',             pattern: 'hairless', fur: '#F0C9B8', light: '#F7DDD1', mark: '#D8A796' },
  beng: { name: 'Bengal',              pattern: 'spotted',  fur: '#E2B068', light: '#F7E3BC', mark: '#7A4E2E', eye: GREEN_EYE },
  birm: { name: 'Birman',              pattern: 'pointed',  fur: '#F2E3C8', light: '#FFFAF1', mark: '#7C5A48', eye: BLUE_EYE, mitts: true },
  bomb: { name: 'Bombay',              pattern: 'solid',    fur: '#55505A', light: '#6B6570', mark: '#3E3A42', eye: GOLD_EYE, dark: true, earIn: '#C99A9A' },
  bslo: { name: 'British Longhair',    pattern: 'solid',    fur: '#A7AEBB', light: '#CDD2DB', mark: '#8C93A1', eye: GOLD_EYE },
  bsho: { name: 'British Shorthair',   pattern: 'solid',    fur: '#9EA6B5', light: '#C9CED8', mark: '#868E9D', eye: GOLD_EYE },
  bure: { name: 'Burmese',             pattern: 'solid',    fur: '#7E5B45', light: '#9C7660', mark: '#6A4A37', eye: GOLD_EYE, dark: true },
  buri: { name: 'Burmilla',            pattern: 'solid',    fur: '#DCD8D3', light: '#F4F2EF', mark: '#A8A19A', eye: GREEN_EYE },
  cspa: { name: 'California Spangled', pattern: 'spotted',  fur: '#D8C3A0', light: '#F1E5D0', mark: '#6E5A48' },
  ctif: { name: 'Chantilly-Tiffany',   pattern: 'solid',    fur: '#8A6450', light: '#A88270', mark: '#6E4E3D', eye: GOLD_EYE, dark: true },
  char: { name: 'Chartreux',           pattern: 'solid',    fur: '#98A0AE', light: '#BFC5D0', mark: '#7F8796', eye: GOLD_EYE },
  chau: { name: 'Chausie',             pattern: 'solid',    fur: '#A88D6E', light: '#CDB89F', mark: '#7B6550' },
  chee: { name: 'Cheetoh',             pattern: 'spotted',  fur: '#D9B27A', light: '#F2DDB8', mark: '#5E4230' },
  csho: { name: 'Colorpoint Shorthair', pattern: 'pointed', fur: '#F6E6D2', light: '#FCF5EB', mark: '#E39A5C', eye: BLUE_EYE },
  crex: { name: 'Cornish Rex',         pattern: 'patched',  fur: '#EFE4D8', light: '#FBF6F0', mark: '#9C8E84' },
  cymr: { name: 'Cymric',              pattern: 'patched',  fur: '#FAF1E4', light: '#FFFFFF', mark: '#E8A15E' },
  cypr: { name: 'Cyprus',              pattern: 'tabby',    fur: '#B49372', light: '#E2CCB2', mark: '#6E5440' },
  drex: { name: 'Devon Rex',           pattern: 'solid',    fur: '#D5CCC4', light: '#EEE8E2', mark: '#ADA196', ears: 'big' },
  dons: { name: 'Donskoy',             pattern: 'hairless', fur: '#E9C3B4', light: '#F4D9CD', mark: '#CFA090' },
  lihu: { name: 'Dragon Li',           pattern: 'tabby',    fur: '#A98B63', light: '#D8C4A6', mark: '#4F3A28', eye: GREEN_EYE },
  emau: { name: 'Egyptian Mau',        pattern: 'spotted',  fur: '#D5D3CC', light: '#F1F0EB', mark: '#5E5A56', eye: GREEN_EYE },
  ebur: { name: 'European Burmese',    pattern: 'tortie',   fur: '#B7875E', light: '#D5AE89', mark: '#E3A46A', mark2: '#7B5642', eye: GOLD_EYE },
  esho: { name: 'Exotic Shorthair',    pattern: 'solid',    fur: '#EFC89A', light: '#FAE6CB', mark: '#D9A973' },
  hbro: { name: 'Havana Brown',        pattern: 'solid',    fur: '#7A4E3A', light: '#956652', mark: '#623E2E', eye: GREEN_EYE, dark: true },
  hima: { name: 'Himalayan',           pattern: 'pointed',  fur: '#F5EADB', light: '#FCF6EE', mark: '#6E5446', eye: BLUE_EYE },
  jbob: { name: 'Japanese Bobtail',    pattern: 'patched',  fur: '#FFF8EE', light: '#FFFFFF', mark: '#E8A15E', mark2: '#5E5654' },
  java: { name: 'Javanese',            pattern: 'pointed',  fur: '#F3E6D3', light: '#FBF4EA', mark: '#9B8070', eye: BLUE_EYE },
  khao: { name: 'Khao Manee',          pattern: 'solid',    fur: '#FFFBF4', light: '#FFFFFF', mark: '#EDE3D6', eye: BLUE_EYE },
  kora: { name: 'Korat',               pattern: 'solid',    fur: '#9CA5B3', light: '#C2C8D2', mark: '#828B9A', eye: GREEN_EYE },
  kuri: { name: 'Kurilian',            pattern: 'tabby',    fur: '#C1A07C', light: '#E9D9C3', mark: '#7D5E44' },
  lape: { name: 'LaPerm',              pattern: 'tabby',    fur: '#E5B37E', light: '#F6DDBE', mark: '#B97A45' },
  mcoo: { name: 'Maine Coon',          pattern: 'tabby',    fur: '#A57D5B', light: '#EAD6BE', mark: '#5C3F2C' },
  mala: { name: 'Malayan',             pattern: 'solid',    fur: '#8B6A52', light: '#A6846B', mark: '#6F523F', eye: GOLD_EYE, dark: true },
  manx: { name: 'Manx',                pattern: 'tabby',    fur: '#BDB6AE', light: '#ECE7E1', mark: '#6C635C' },
  munc: { name: 'Munchkin',            pattern: 'patched',  fur: '#FAF0E2', light: '#FFFFFF', mark: '#E9A866' },
  nebe: { name: 'Nebelung',            pattern: 'solid',    fur: '#A3ABBA', light: '#C8CDD7', mark: '#8A92A1', eye: GREEN_EYE },
  norw: { name: 'Norwegian Forest Cat', pattern: 'tabby',   fur: '#B08F70', light: '#F1E6D8', mark: '#5F4634' },
  ocic: { name: 'Ocicat',              pattern: 'spotted',  fur: '#D7B48A', light: '#F1DDC1', mark: '#6B4A33' },
  orie: { name: 'Oriental',            pattern: 'solid',    fur: '#9A6B4F', light: '#B88B6E', mark: '#7D5540', eye: GREEN_EYE, ears: 'big' },
  pers: { name: 'Persian',             pattern: 'solid',    fur: '#F6EBDD', light: '#FFFAF3', mark: '#E3D2BD', eye: GOLD_EYE },
  pixi: { name: 'Pixie-bob',           pattern: 'spotted',  fur: '#B89A78', light: '#E6D6C1', mark: '#6A5039' },
  raga: { name: 'Ragamuffin',          pattern: 'patched',  fur: '#F5EEE6', light: '#FFFFFF', mark: '#A9A3A6', eye: BLUE_EYE },
  ragd: { name: 'Ragdoll',             pattern: 'pointed',  fur: '#F3EADF', light: '#FFFFFF', mark: '#6D5546', eye: BLUE_EYE, mitts: true },
  rblu: { name: 'Russian Blue',        pattern: 'solid',    fur: '#95A0B0', light: '#BCC4D0', mark: '#7C8798', eye: GREEN_EYE },
  sava: { name: 'Savannah',            pattern: 'spotted',  fur: '#E2BE7E', light: '#F6E4C2', mark: '#3F2E22', ears: 'big' },
  sfol: { name: 'Scottish Fold',       pattern: 'tabby',    fur: '#E9D2B0', light: '#FAEEDD', mark: '#B8976D', eye: GOLD_EYE, ears: 'fold' },
  srex: { name: 'Selkirk Rex',         pattern: 'patched',  fur: '#F2ECE6', light: '#FFFFFF', mark: '#A69C95' },
  siam: { name: 'Siamese',             pattern: 'pointed',  fur: '#F3E4CC', light: '#FBF3E6', mark: '#5E463A', eye: BLUE_EYE, ears: 'big' },
  sibe: { name: 'Siberian',            pattern: 'tabby',    fur: '#B99A7B', light: '#EFE3D4', mark: '#6A4F3B' },
  sing: { name: 'Singapura',           pattern: 'solid',    fur: '#C9A886', light: '#EDDCC6', mark: '#9C7C5E', eye: GREEN_EYE, ears: 'big' },
  snow: { name: 'Snowshoe',            pattern: 'pointed',  fur: '#F1E2CC', light: '#FFFFFF', mark: '#7A6052', eye: BLUE_EYE, mitts: true },
  soma: { name: 'Somali',              pattern: 'solid',    fur: '#D28A55', light: '#EFC49A', mark: '#A9653A' },
  sphy: { name: 'Sphynx',              pattern: 'hairless', fur: '#EFC3B3', light: '#F7DACE', mark: '#D49E8C', ears: 'big' },
  tonk: { name: 'Tonkinese',           pattern: 'pointed',  fur: '#C7AC90', light: '#E3D1BE', mark: '#6F5545', eye: '#8DC3B6' },
  toyg: { name: 'Toyger',              pattern: 'tabby',    fur: '#E8A15A', light: '#F7D9B4', mark: '#4D3426' },
  tang: { name: 'Turkish Angora',      pattern: 'solid',    fur: '#FFF8EE', light: '#FFFFFF', mark: '#EFE4D4', eye: BLUE_EYE },
  tvan: { name: 'Turkish Van',         pattern: 'van',      fur: '#FFF8EE', light: '#FFFFFF', mark: '#D98F57', tail: '#D98F57' },
  ycho: { name: 'York Chocolate',      pattern: 'solid',    fur: '#8F6248', light: '#B3876B', mark: '#74503A', eye: GOLD_EYE, dark: true }
};

const BREED_IDS = Object.keys(BREED_COATS);

// Look up a coat by breed id. Unknown ids get a plain cream cat so the game never breaks.
function coatFor(id) {
  return BREED_COATS[id] || { name: 'Mystery Cat', pattern: 'solid', fur: '#F4E3C3', light: '#FFF6E6', mark: '#E3C08F' };
}
