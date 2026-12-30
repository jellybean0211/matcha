/** Balance numbers the spec leaves open. Checked by `npm run balance`. */
export const TUNING = {
  /** Milk aside, an RM12 drink also uses sugar, ice, napkins, syrups and tasters. Brings ingredients to the RM3.50 per order in the spec. */
  sundriesPerOrder: 0.85,
  /** Dearer recipes used to cost guests. That punished buying them, so it is off; district prices carry the balance instead. */
  baseTicket: 12, ticketElasticity: 0,
  demandNoise: 0.05,
  /** Spare stock on top of the expected guests, because nobody knows who orders what. */
  crowdMargin: 1.05,
  /** Share of people who take something else when their drink is sold out. */
  switchDrink: 0.55,
  trustDemand: 0.25, trustNormal: 0.8, trustRecovery: 0.015,

  /** Below `weakAt` guests already expect little, so the score falls more slowly. */
  drinkStars: { at: 0.82, stars: 4.49, perPoint: 9, weakAt: 0.7, weakPerPoint: 1.4 },
  scoreWeights: { drink: 0.62, wait: 0.18, service: 0.12, clean: 0.08 },
  ratingSpeed: 0.25,
  /** How much of a hand-played week's score comes from posted reviews and not from everybody's experience. */
  postedReviewShare: 0.4,

  lean: { waitStars: 1.1, ordersLost: 0.13 },
  full: { waitStars: 0.4, ordersWon: 0.05 },
  missing: { waitStars: 0.9, serviceStars: 0.3, ordersLost: 0.1, skill: 0.35 },

  morale: { base: 0.7, below: -0.33, above: 0.14, lean: -0.2, full: 0.08, manager: 0.04, training: 0.03, speed: 0.3, noise: 0.05, comfortable: 0.65 },
  quitChance: 0.3,
  sickBase: 0.012, sickPerLowMorale: 0.2,
  skill: { practice: 0.004, practiceCap: 0.72, training: 0.05, cap: 0.97, unsettled: 0.82 },
  /** Advert, trial shift and a new apron. District multiplier applies. */
  hireCost: 300,
  agencyCost: 500,

  equipment: { wear: 0.03, heatwaveFridge: 0.06, serviceAt: 0.5, serviceTo: 0.95, repairTo: 0.9, patchTo: 0.42, breakBelow: 0.38, breakScale: 0.9, kettleQuality: 0.08, spoil: 0.75, spoilWeekly: 0.5 },
  /** Opening stock included in the price of a branch, in weeks of normal use. */
  openingStock: { long: 4.3, packaging: 3.3, short: 1.3 },
  stormLateChance: 0.2,
  forecastRight: 0.75,
  /** From this many cafes on, small requests are settled without the boss. */
  bigCompany: 20,
  market: { pull: 0.18, noise: 0.05, low: 0.7, high: 2 },

  eventSlotChance: 0.4, branchesPerSlot: 14, maxSlots: 8,
  inspectionChance: 0.045, maxInspections: 3,
  rivalOpenChance: 0.3, rivalMaxCafes: 15, rivalDemand: 0.94,
  repeatDifficult: 0.02, maxDifficultRate: 0.35,
  refundReply: 85,
  maxReviews: 60, maxBranchReviews: 6,
} as const;
