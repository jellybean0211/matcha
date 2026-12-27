/** Seeded names and outfits for customers, staff and pedestrians. */
import type { HairStyle, HatStyle, MinifigLook, Season } from './contract';
import { pick } from './rng';

const TOPS = [0xc8322b, 0x2b62a8, 0x2f7d4a, 0xe8a628, 0xf2efe6, 0x7a4a9c, 0x3aa0a0, 0xd9713a, 0x55606b, 0xd77a96, 0x1f2a3c, 0x8a9a3a];
const BOTTOMS = [0x27324a, 0x3b3b3d, 0x7a5a3c, 0x4d6a85, 0xc9b48a, 0x5b2f2a, 0x2f5a41, 0x8c8f94];
/** Natural skin tones, light to dark. */
export const SKINS = [0xfbdcc4, 0xf3c6a2, 0xe3ab80, 0xc98a5e, 0x9c6540, 0x6f452c] as const;
const HAIR_COLORS = [0x1c1714, 0x3b2417, 0x6b4021, 0xb5762f, 0xe0bd62, 0x9a9a9a, 0x8c2f1c];
const HAIR: HairStyle[] = ['short', 'side-part', 'long', 'bun', 'ponytail', 'curly', 'short', 'long', 'bald'];
const NAMES = [
  'Ana', 'Ben', 'Chloe', 'Dev', 'Elif', 'Finn', 'Grace', 'Hugo', 'Iris', 'Jonas', 'Kira', 'Leo', 'Mina', 'Noor', 'Otto', 'Priya',
  'Quinn', 'Rosa', 'Sam', 'Tariq', 'Uma', 'Victor', 'Wen', 'Xavi', 'Yuki', 'Zoe', 'Amir', 'Bea', 'Callum', 'Dara', 'Emil', 'Freya',
  'Gus', 'Hana', 'Idris', 'Jude', 'Kofi', 'Lena', 'Marco', 'Nia', 'Oskar', 'Petra', 'Rafi', 'Suki', 'Theo', 'Vera', 'Will', 'Yara',
];
const INITIALS = 'ABCDEFGHJKLMNPRSTVW';

export const randomName = (rand: () => number): string => `${pick(NAMES, rand())} ${pick([...INITIALS], rand())}.`;
export function randomLook(rand: () => number, season: Season = 'spring'): MinifigLook {
  const cold = season === 'winter';
  const hatRoll = rand();
  const hat: HatStyle = cold ? (hatRoll < 0.5 ? 'beanie' : 'none') : season === 'summer' ? (hatRoll < 0.2 ? 'sunhat' : hatRoll < 0.4 ? 'cap' : 'none') : hatRoll < 0.15 ? 'cap' : 'none';
  return {
    skin: pick([...SKINS], (hatRoll * 7.31) % 1), top: pick(TOPS, rand()), bottom: pick(BOTTOMS, rand()),
    hair: pick(HAIR, rand()), hairColor: pick(HAIR_COLORS, rand()),
    hat, hatColor: pick(TOPS, rand()), apron: null,
    scarf: rand() < (cold ? 0.7 : season === 'autumn' ? 0.35 : 0) ? pick(TOPS, rand()) : null,
    bag: rand() < 0.25 ? pick(BOTTOMS, rand()) : null,
  };
}
export const staffLook = (rand: () => number): MinifigLook => ({ ...randomLook(rand), top: 0x232524, bottom: 0x1b1c1c, hat: 'none', scarf: null, bag: null, apron: 0x6fa547 });
