/** Seeded names and outfits for customers, staff and pedestrians. */
import type { HairStyle, HatStyle, MinifigLook, Season } from './contract';
import { pick } from './rng';

const TOPS = [0xc8322b, 0x2b62a8, 0x2f7d4a, 0xe8a628, 0xf2efe6, 0x7a4a9c, 0x3aa0a0, 0xd9713a, 0x55606b, 0xd77a96, 0x1f2a3c, 0x8a9a3a];
const BOTTOMS = [0x27324a, 0x3b3b3d, 0x7a5a3c, 0x4d6a85, 0xc9b48a, 0x5b2f2a, 0x2f5a41, 0x8c8f94];
/** Natural skin tones, light to dark. */
export const SKINS = [0xfbdcc4, 0xf3c6a2, 0xe3ab80, 0xc98a5e, 0x9c6540, 0x6f452c] as const;
const HAIR_COLORS = [0x1c1714, 0x1c1714, 0x241a16, 0x3b2417, 0x2a1d18, 0x6b4021, 0x9a9a9a];
const HAIR: HairStyle[] = ['short', 'side-part', 'long', 'bun', 'ponytail', 'curly', 'short', 'long', 'bald'];
const NAMES = [
  'Aisyah', 'Amir', 'Farah', 'Hafiz', 'Nurul', 'Syafiq', 'Siti', 'Zul', 'Alia', 'Danish', 'Izzati', 'Faiz', 'Mei Ling', 'Wei Jie', 'Xin Yi', 'Kah Hoe', 'Li Ting', 'Jun Wei',
  'Hui Min', 'Boon', 'Pei Shan', 'Chee Keong', 'Priya', 'Arjun', 'Kavitha', 'Ravi', 'Deepa', 'Suresh', 'Anjali', 'Vikram', 'Shalini', 'Kumar', 'Awang', 'Dayang', 'Jenny',
];
const INITIALS = 'ABCHKLMNRSTY';
const TUDUNG = [0x2f7a6b, 0xd77a96, 0x27324a, 0xc9b48a, 0x7a4a9c, 0x9db7c9, 0xb5532f];
/** Names that go with a tudung more often than not. */
const COVERED = ['Aisyah', 'Farah', 'Nurul', 'Siti', 'Alia', 'Izzati'];

export const randomName = (rand: () => number): string => `${pick(NAMES, rand())} ${pick([...INITIALS], rand())}.`;
export function randomLook(rand: () => number, season: Season = 'bloom'): MinifigLook {
  const hatRoll = rand();
  const hat: HatStyle = season === 'dry' ? (hatRoll < 0.2 ? 'sunhat' : hatRoll < 0.4 ? 'cap' : hatRoll > 0.74 ? 'tudung' : 'none') : hatRoll < 0.12 ? 'cap' : hatRoll > 0.72 ? 'tudung' : 'none';
  return {
    skin: pick([...SKINS], (hatRoll * 7.31) % 1), top: pick(TOPS, rand()), bottom: pick(BOTTOMS, rand()),
    hair: pick(HAIR, rand()), hairColor: pick(HAIR_COLORS, rand()),
    hat, hatColor: hat === 'tudung' ? pick(TUDUNG, rand()) : pick(TOPS, rand()), apron: null,
    scarf: null,
    bag: rand() < 0.25 ? pick(BOTTOMS, rand()) : null,
  };
}
/** `name`: some names come with a tudung. */
export function staffLook(rand: () => number, name = ''): MinifigLook {
  const look = randomLook(rand), covered = COVERED.includes(name.split(' ')[0]);
  return { ...look, top: 0x232524, bottom: 0x1b1c1c, hat: covered ? 'tudung' : 'none', hatColor: covered ? TUDUNG[name.length % TUDUNG.length] : look.hatColor, scarf: null, bag: null, apron: 0x6fa547 };
}
/** A name and the look that goes with it. */
export function newColleague(rand: () => number): { name: string; look: MinifigLook } {
  const name = randomName(rand);
  return { name, look: staffLook(rand, name) };
}
