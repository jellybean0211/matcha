import { DISTRICTS } from '../../data';

export type BodyKind = 'house' | 'shop' | 'warehouse' | 'glass' | 'theatre' | 'hall';
export type RoofKind = 'flat' | 'mansard' | 'stepped' | 'pitched' | 'eave' | 'sawtooth' | 'tower' | 'garden';
export type WindowKind = 'sash' | 'grid' | 'tall';
export type FurnitureKind = 'bench' | 'bike-rack' | 'planter' | 'crates' | 'barrel' | 'post-box' | 'bin' | 'stone-lantern' | 'advert' | 'bollard' | 'cafe-set' | 'news-stand' | 'tram-stop' | 'flower-cart' | 'sculpture' | 'phone-box';
export type SpanKind = 'lanterns' | 'bunting' | 'bulbs' | 'none';

export interface Theme {
  id: number; accent: number; walls: number[];
  bodies: BodyKind[]; roofs: RoofKind[];
  /** Inclusive range for buildings beside the street. */
  floors: [number, number];
  windows: WindowKind; shutters: number[] | null; trims: number[]; roofColors: number[];
  awnings: [number, number][]; signs: string[]; neonSigns: boolean;
  /** 0..1 chances. */
  balconies: number; flowers: number;
  pavement: number[]; lamp: number; lampArms: 1 | 2;
  trees: 'leafy' | 'cypress' | 'mixed'; treeEvery: number;
  furniture: FurnitureKind[]; spans: SpanKind;
}
type Look = Omit<Theme, 'id' | 'accent' | 'walls'>;
const CREAM = 0xe9dfc6, WHITE = 0xf3f1ea, STONE = 0xcabfa8, IRON = 0x2a2e33;

const LOOKS: Look[] = [
  { // Maple Row
    bodies: ['house', 'shop', 'house', 'shop'], roofs: ['flat', 'mansard', 'flat', 'flat', 'stepped'], floors: [3, 4], windows: 'sash', shutters: [0x2f5a41, 0x27324a], trims: [CREAM, WHITE, STONE], roofColors: [0x4a4f57, 0x5b4a44, 0x3f4b45],
    awnings: [[0xc8322b, WHITE], [0x2f7d4a, WHITE], [0x2b62a8, CREAM], [0xe0a030, WHITE]], signs: ['BAKERY', 'BOOKS', 'FLORA', 'RADIO', 'TOYS', 'HOTEL'], neonSigns: false, balconies: 0.3, flowers: 0.6,
    pavement: [0x9a9da0, 0xa3a6a8, 0x84888c], lamp: IRON, lampArms: 1, trees: 'mixed', treeEvery: 17, furniture: ['bench', 'planter', 'post-box', 'cafe-set', 'bin', 'news-stand'], spans: 'none',
  },
  { // Canal Steps
    bodies: ['house', 'shop', 'house'], roofs: ['stepped', 'stepped', 'pitched', 'mansard'], floors: [3, 4], windows: 'sash', shutters: [0x2f5a41, 0x8f3b32, 0x27324a], trims: [WHITE, WHITE, CREAM], roofColors: [0x9a4a32, 0x7c3b2c, 0x4a4f57],
    awnings: [[0x3f88a5, WHITE], [0x27324a, CREAM], [0xc78a2c, WHITE]], signs: ['CHEESE', 'BOATS', 'TULIPS', 'MAPS', 'INN'], neonSigns: false, balconies: 0.1, flowers: 0.8,
    pavement: [0x8f7a6a, 0x9b8674, 0x806b5d], lamp: 0x24382f, lampArms: 1, trees: 'leafy', treeEvery: 15, furniture: ['bike-rack', 'bollard', 'flower-cart', 'bench', 'barrel', 'planter'], spans: 'none',
  },
  { // Lantern Lane
    bodies: ['shop', 'shop', 'house'], roofs: ['eave', 'eave', 'eave', 'flat'], floors: [2, 3], windows: 'grid', shutters: null, trims: [0x4a2e20, 0x38241a, 0x7c2f2a], roofColors: [0x39454c, 0x2f3b38, 0x4a3a36],
    awnings: [[0xd8432f, 0xe9dfc6], [0x27324a, 0xe9dfc6], [0x7c2f2a, 0xd9a93a]], signs: ['NOODLES', 'TEA', 'SILK', 'INK', 'DUMPLING'], neonSigns: true, balconies: 0.35, flowers: 0.2,
    pavement: [0x7d7770, 0x8a837a, 0x6e6862], lamp: 0x5b1f1a, lampArms: 1, trees: 'leafy', treeEvery: 22, furniture: ['stone-lantern', 'planter', 'crates', 'barrel', 'cafe-set', 'stone-lantern'], spans: 'lanterns',
  },
  { // Campus Hill
    bodies: ['hall', 'house', 'shop', 'house'], roofs: ['pitched', 'flat', 'mansard', 'pitched'], floors: [3, 3], windows: 'tall', shutters: null, trims: [STONE, CREAM, STONE], roofColors: [0x4f6a5c, 0x5b4a44, 0x4a4f57],
    awnings: [[0x4b7f52, WHITE], [0x8b2f3a, CREAM]], signs: ['LIBRARY', 'PRINT', 'BIKES', 'RECORDS', 'STUDY'], neonSigns: false, balconies: 0.05, flowers: 0.25,
    pavement: [0xb3a88f, 0xbdb29a, 0xa39880], lamp: 0x24382f, lampArms: 2, trees: 'leafy', treeEvery: 14, furniture: ['bike-rack', 'bench', 'bike-rack', 'advert', 'bin', 'bench'], spans: 'none',
  },
  { // Market Cross
    bodies: ['shop', 'shop', 'hall', 'shop'], roofs: ['pitched', 'flat', 'stepped', 'mansard'], floors: [2, 3], windows: 'sash', shutters: [0x3f7a74, 0xb5523a, 0x5a7d4a], trims: [WHITE, CREAM], roofColors: [0xb5523a, 0x9a4a32, 0x7a5a3c],
    awnings: [[0xe0a030, WHITE], [0xc8322b, WHITE], [0x5a7d4a, 0xe0c892], [0x3f7a74, WHITE], [0xd9713a, CREAM]], signs: ['FRUIT', 'BREAD', 'FISH', 'SPICE', 'HONEY', 'DELI'], neonSigns: false, balconies: 0.3, flowers: 0.6,
    pavement: [0xa8957a, 0xb5a288, 0x97856c], lamp: IRON, lampArms: 2, trees: 'mixed', treeEvery: 26, furniture: ['crates', 'flower-cart', 'crates', 'barrel', 'cafe-set', 'news-stand'], spans: 'bunting',
  },
  { // Harbour Side
    bodies: ['warehouse', 'shop', 'warehouse', 'house'], roofs: ['sawtooth', 'pitched', 'flat', 'sawtooth'], floors: [2, 3], windows: 'grid', shutters: null, trims: [WHITE, 0x34566f, 0xd8d2c0], roofColors: [0x5e6a70, 0x7d3b2f, 0x465860],
    awnings: [[0x2f6f9f, WHITE], [0xc8322b, WHITE]], signs: ['DOCK 6', 'OYSTERS', 'ROPE & CO', 'CARGO', 'SAILS'], neonSigns: false, balconies: 0.1, flowers: 0.1,
    pavement: [0x8b9094, 0x979ca0, 0x7a7f84], lamp: 0x34566f, lampArms: 1, trees: 'cypress', treeEvery: 34, furniture: ['barrel', 'crates', 'bollard', 'bollard', 'bench', 'barrel'], spans: 'none',
  },
  { // Theatre Mile
    bodies: ['theatre', 'shop', 'house', 'theatre', 'shop'], roofs: ['flat', 'mansard', 'flat'], floors: [3, 4], windows: 'tall', shutters: null, trims: [0xd9a93a, CREAM, WHITE], roofColors: [0x3a3350, 0x4a2a38, 0x2f3b4a],
    awnings: [[0xb3365b, 0xd9a93a], [0x4a3f66, WHITE], [0x1f2a3c, 0xd9a93a]], signs: ['APPLAUSE', 'STAGE', 'JAZZ', 'ENCORE', 'COMEDY', 'CURTAIN'], neonSigns: true, balconies: 0.4, flowers: 0.15,
    pavement: [0x6f6a78, 0x7b7684, 0x605b69], lamp: 0x1f1b26, lampArms: 2, trees: 'cypress', treeEvery: 24, furniture: ['advert', 'news-stand', 'phone-box', 'advert', 'bin', 'planter'], spans: 'bulbs',
  },
  { // Garden Terrace
    bodies: ['house', 'house', 'shop'], roofs: ['mansard', 'flat', 'pitched'], floors: [3, 3], windows: 'sash', shutters: [0x7fa58a, 0x7f9fb8, 0xc98f84, WHITE], trims: [WHITE, WHITE, 0xf6ead0], roofColors: [0x7b8a94, 0x9a7f7a, 0x6f8676],
    awnings: [[0xe58fa5, WHITE], [0xa9c3a2, WHITE], [0x9db7c9, WHITE]], signs: ['ROSE', 'PETAL', 'LINEN', 'SOAP', 'ATELIER'], neonSigns: false, balconies: 0.6, flowers: 1,
    pavement: [0xc4b8a8, 0xcfc3b3, 0xb5a999], lamp: 0xe9e4d8, lampArms: 1, trees: 'mixed', treeEvery: 13, furniture: ['planter', 'flower-cart', 'bench', 'planter', 'cafe-set', 'planter'], spans: 'none',
  },
  { // Station Quarter
    bodies: ['hall', 'warehouse', 'shop', 'house'], roofs: ['flat', 'sawtooth', 'mansard', 'flat'], floors: [3, 4], windows: 'grid', shutters: null, trims: [STONE, 0x3b5260, CREAM], roofColors: [0x4a4f57, 0x596570, 0x5b4a44],
    awnings: [[0xe07b2c, WHITE], [0x3b5260, WHITE]], signs: ['TICKETS', 'LUGGAGE', 'HOTEL', 'CLOCKS', 'TRAMS'], neonSigns: true, balconies: 0.1, flowers: 0.1,
    pavement: [0x85837d, 0x92908a, 0x74726c], lamp: IRON, lampArms: 2, trees: 'leafy', treeEvery: 30, furniture: ['tram-stop', 'news-stand', 'bin', 'phone-box', 'bench', 'advert'], spans: 'none',
  },
  { // Skyline Point
    bodies: ['glass', 'glass', 'shop', 'glass'], roofs: ['tower', 'tower', 'flat'], floors: [4, 7], windows: 'grid', shutters: null, trims: [0xb4babf, WHITE, 0x5fc0c8], roofColors: [0x3d4c5c, 0x2d3640],
    awnings: [[0x5fc0c8, WHITE], [0x2d3640, 0x5fc0c8]], signs: ['ATRIUM', 'VAULT', 'ORBIT', 'SUITES', 'HELIX'], neonSigns: true, balconies: 0, flowers: 0,
    pavement: [0xa9b0b5, 0xb5bcc0, 0x99a0a5], lamp: 0x9aa4ab, lampArms: 2, trees: 'cypress', treeEvery: 20, furniture: ['sculpture', 'planter', 'bench', 'advert', 'bollard', 'planter'], spans: 'none',
  },
];
export const THEMES: Theme[] = LOOKS.map((look, i) => ({ ...look, id: DISTRICTS[i].id, accent: DISTRICTS[i].accent, walls: DISTRICTS[i].walls }));
export const themeFor = (district: number): Theme => THEMES[Math.min(THEMES.length, Math.max(1, district)) - 1];
