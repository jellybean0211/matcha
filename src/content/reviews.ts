import type { ReviewCause } from '../contract';

/** {drink} and {branch} are filled in. Every text names its cause, because players use reviews to find out what is broken. */
export const REVIEW_TEXTS: Record<ReviewCause, readonly string[]> = {
  'wrong-vessel': [
    'Ordered a {drink}, got it in completely the wrong cup. It is like being served soup in a shoe.',
    'My {drink} came in the wrong vessel. The barista and I both looked at it. Neither of us said anything.',
    'Is there a cup shortage? My {drink} was in something you would keep pens in. Tasted fine. Felt wrong.',
    'Wrong cup for a {drink}. I know that sounds petty. I have thought about it for two days, so.',
  ],
  weak: [
    'The {drink} was so weak I think they only showed it the matcha.',
    'Barely any powder in my {drink}. Pale green water with ambitions.',
    'Weak. I have had stronger flavour from licking a houseplant (long story).',
    'Someone was stingy with the scoop at {branch}. My {drink} tasted of warm and nothing else.',
  ],
  lumpy: [
    'Lumpy matcha. I chewed my {drink}. I should not have to chew a {drink}.',
    'Found three lumps of powder at the bottom. Popped one by accident and coughed green on my white shirt.',
    'Too much powder, not sifted properly, lumps everywhere. My straw gave up before I did.',
    'My {drink} had lumps the size of peas. My toddler was delighted. I was not.',
  ],
  watery: [
    'Way too much water in the {drink}. If I wanted to hydrate I have a tap.',
    'Watery. Somewhere in there was a good {drink}, about 40% of the way down.',
    'They filled it to the brim with water and hoped I would not notice. I noticed.',
    'My {drink} was so watery the ice looked embarrassed. Poor pour, {branch}.',
  ],
  'too-little-water': [
    'Not enough water, so my {drink} was basically green paint. My teeth agree.',
    'Thick as wall filler. One more splash of water would have saved this {drink}.',
    'Could have stood a spoon up in it. Delicious sludge, but sludge.',
    'They were very careful with the water at {branch}. Too careful. I drank a paste.',
  ],
  lukewarm: [
    'The water was lukewarm. My {drink} arrived at the temperature of a handshake.',
    'Tepid {drink}. I have had warmer goodbyes from my ex.',
    'Cold-ish water, so nothing dissolved and nothing warmed me up. Put the kettle on, {branch}.',
    'Lukewarm from the first sip. I walked four blocks in the wind for a warm drink. Reader, it was not warm.',
    'Somebody forgot to reheat the kettle. The temperature of my {drink} was best described as "indoors".',
  ],
  scalded: [
    'Water straight off the boil. My {drink} tasted burnt and now my tongue does too.',
    'Scalded matcha is bitter matcha. This was very bitter matcha.',
    'I sipped at minute one and again at minute twelve. Still lava. Also bitter from the boiling water.',
    'They boiled the poor leaf to death. My {drink} tasted like a lawn on fire.',
  ],
  'thin-foam': [
    'Hardly any foam on the {drink}. Four bubbles. I named them.',
    'Under-whisked. You could see the powder just sitting there, thinking about its choices.',
    'Flat {drink}, no foam at all. The photo on the board has foam. I would like to meet that drink.',
    'Two half-hearted strokes of the whisk and off it went. Thin and flat. My wrist hurt on their behalf.',
  ],
  'over-whisked': [
    'Whisked to within an inch of its life. Half my {drink} was on the counter.',
    'Big stiff bubbles like dish soap. Someone at {branch} is working through something with that whisk.',
    'Over-whisked and spilled. I got two thirds of a {drink} and a damp sleeve.',
    'The enthusiasm was lovely. The {drink} was all froth and no tea.',
  ],
  'too-little-pour': [
    'They ran out of courage halfway through pouring my {drink}. The top third was air.',
    'Short pour. I paid for a {drink} and got a sample of one.',
    'Where was the rest of it? My {drink} stopped well below the line. I checked underneath the cup.',
    'Stingy on the pour. A "latte" with a rumour of milk in it.',
  ],
  'too-much-pour': [
    'So much milk in my {drink} that the matcha was only there in spirit.',
    'Overpoured. I ordered a {drink} and received a warm glass of milk with a green past.',
    'Filled right over the line. Took me nine tiny sips before I dared lift it.',
    'Drowned it. The flavour is down there somewhere. Send divers.',
  ],
  'missing-item': [
    'They forgot to finish my {drink}. The best part was missing and nobody noticed but me.',
    'Missing the topping. I went back, they said "oh!", I said "oh", and that was that.',
    'An unfinished {drink}. Like a joke with no',
    'My {drink} was missing something. I counted the picture on the board against the cup. One of us was lying.',
  ],
  'wrong-item': [
    'They put the wrong thing in my {drink}. Not a bad surprise, but I do not like surprises before ten.',
    'Wrong topping on a {drink}. I ate it. I resent it.',
    'Whatever they added, it was not what I ordered. My {drink} had an identity crisis.',
    'Somebody else is out there drinking my {drink} with the right things in it. I hope they are happy.',
  ],
  'great-drink': [
    'Velvet foam, right temperature, not a lump in sight. I had a second {drink} and cancelled a meeting.',
    'Best {drink} I have had, and I have been insufferable about matcha since 2014.',
    'My {drink} was perfect. I took a photo, then felt silly, then took another.',
    'I do not usually write these. I am writing this one from inside {branch} with an empty bowl and wet eyes.',
    'My grandmother whisked tea for forty years. She tried the {drink} here, nodded once, and that is her five stars.',
    'Told three people about this {drink} today. One of them was a parking officer.',
  ],
  'good-drink': [
    'Really solid {drink}. Not life-changing, but my life was fine.',
    'Good balance, decent foam. Will be back when I am next pretending to work from a cafe.',
    'Nice {drink}. The black bricks are a bit much, then you sit down and get it.',
    'My {drink} was good and I finished it before I remembered to be critical.',
    'Reliable. I have ordered the {drink} four times and only one of those was a rebound order.',
  ],
  friendly: [
    'They were kind to me on a terrible morning. The {drink} was good too, but that is not why I am here.',
    'I changed my mind, dropped my card and blocked the door. They laughed with me. Lovely people at {branch}.',
    'Sorted out a mix-up with zero drama. More places should be like this.',
    'Remembered my name. I have family who do not manage that.',
  ],
  fast: [
    'My {drink} hit the table before I had finished my sentence. Made my train with a smug minute to spare.',
    'Quick! Fast, and not the careless kind of fast.',
    'I allowed ten minutes. They needed two. I now own eight free minutes and do not know what to do.',
    'The fastest whisk on the street. My {drink} still had proper foam on it.',
  ],
  'long-wait': [
    'A long wait for one {drink}. I sat down a young man.',
    'Waited so long I read the allergy sheet twice. I know a lot about sesame now.',
    'Good place, slow place. My lunch break ended before my {drink} began.',
    'Service at {branch} did not move so much as age. Twenty minutes for a {drink}.',
    'I sat there so long that a tourist asked me for the menu.',
  ],
  'walked-out': [
    'Gave up and left after waiting forever. I can still smell the {drink} I never had.',
    'Nobody got to me, so I walked out. The door was the fastest service of the day.',
    'Left without my {drink}. Had an apple in the car instead. The apple did not keep me waiting.',
    'Waited, sighed loudly, waited more, left. Not even my loud sigh got served.',
  ],
  'queue-full': [
    'Every seat taken and a queue at the door, so I kept walking. Third time this month.',
    'Could not even get in. Packed. Either buy more chairs or stop being popular.',
    'Turned up, counted the seats at {branch}, counted the people outside, went home.',
    'Full to the door again. I waved at the {drink} through the window.',
  ],
  'rude-reply': [
    'I raised a small problem and got attitude with it. No thanks.',
    'Rude. I have been spoken to more warmly by a parking meter.',
    'The {drink} I can forgive. The eye-roll I am taking to my grave.',
    'Asked a polite question at {branch}, got an argument. I came for tea, not a debate club.',
  ],
  'out-of-stock': [
    'No {drink}. "We ran out." It is a cafe. It is on the sign.',
    'Half the menu was crossed out. I ordered my third choice and they were out of that as well.',
    'Out of stock again. Does {branch} know you can order more of things?',
    'Came across town for a {drink} and they had none left. The board said yes. The fridge said no.',
  ],
  'dirty-table': [
    'Sticky table. My elbow and I were briefly in a relationship with it.',
    'Dirty tables everywhere. I built a small fort out of other people\'s cups to make room for my {drink}.',
    'Nobody had wiped the table since what I would guess was a birthday.',
    'Good {drink}, grim table. There was a ring on it older than my marriage.',
  ],
  'no-seat': [
    'Nowhere to sit. One man with a laptop had been there long enough to receive post.',
    'Drank my {drink} standing next to a plant. The plant had a seat.',
    'All the tables at {branch} were taken by people nursing empty cups. I am a sitting-down person.',
    'No seats, so I had my {drink} on the kerb like a Victorian child.',
  ],
  'wrong-order': [
    'Got someone else\'s order. Somewhere a stranger is drinking my {drink} and living my life.',
    'I said {drink}. I said it twice. I pointed. It was not a {drink}.',
    'Wrong drink. They argued with me about what I had said, with me, the person who said it.',
    'Not what I ordered. I drank it out of politeness and regret both.',
  ],
  'allergy-scare': [
    'I asked about my allergy and was told the {drink} was safe. IT WAS NOT. Check your recipe cards. This is serious.',
    'Allergy question answered with a shrug and a wrong answer. I carry a pen for exactly this. Please train your people.',
    'They guessed about my allergy. Guessed! Spent the afternoon in a clinic instead of at my desk.',
    'If you have an allergy, do not take their word for it at {branch}. I did, and my face doubled.',
  ],
  'queue-jumping': [
    'Someone sat down after me, snapped her fingers, and they served her first. The rest of us apparently came to watch.',
    'At {branch} the loudest table drinks first. The polite ones wait.',
    'A man demanded to go before all of us and got his way. I said several words, on the walk home.',
    'I waited my turn like a fool. Turns are optional here.',
  ],
  'refused-refund': [
    'Asked for my money back for a bad {drink}. They said no. They are not getting it a second time.',
    'No refund, no credit, no interest. That {drink} is the most expensive lesson on the street.',
    'Refused a refund with my undrinkable {drink} sitting right there between us, as a witness.',
    'I would have taken a credit. I would have taken a sorry. They refused the lot.',
  ],
  'stale-stock': [
    'The matcha tasted stale, like it had been in the tin since the last government.',
    'Dull yellow {drink}. Fresh matcha is green. This was the colour of an old fax machine.',
    'Something was past its best. My {drink} tasted of cupboard.',
    'Bad batch of leaf at {branch}, I would bet money. Flat, dusty, brown at the edges.',
  ],
  'broken-equipment': [
    'Half their kit was broken. An "out of order" sign taped over another "out of order" sign.',
    'Machine down again. The barista apologised to me, then, quietly, to the machine.',
    'Broken equipment, warm fridge, hot staff. Somebody call an engineer for {branch}.',
    'The boiler was broken so my {drink} came with an explanation instead of heat.',
  ],
  'short-staffed': [
    'One poor person running the whole of {branch}. I bussed my own table and nearly theirs.',
    'Clearly short-staffed. One kid was taking orders, wiping tables and visibly ageing.',
    'Hire someone! They were a person down and the {drink} took forever.',
    'Understaffed and it shows. Nobody came to my table for ages. Then somebody, running.',
  ],
  'poor-drink': [
    'My {drink} was not good. I am trying to be constructive. It was wet.',
    'Disappointing {drink} at {branch}. Tasted like it was made by someone reading the instructions upside down.',
    'I have had better {drink}s, including the ones I make, and I am terrible.',
    'Just a poor {drink}. Someone behind that counter needs a week of practice and a hug.',
  ],
  'fake-claim': [
    'WORST place in town!! Found a whole shoe in my {drink}. Go to any other cafe, for example the one across the road.',
    'Terrible {drink}, terrible staff, terrible music. I go there every day and it is terrible every day.',
    'Do not visit {branch}. My cousin got food poisoning from the {drink} and also from the sign.',
    'Overpriced black bricks. {rival} does it cheaper and they have never once disappointed me, a real customer.',
    'One star. The {drink} was rude to me and the barista was cold. Avoid avoid avoid avoid.',
    'I am a normal person with a normal opinion: {branch} is bad and the {drink} is bad. Thank you.',
  ],
};

export const CRITIC_TEXTS = {
  good: [
    'I arrived ready to be bored by black bricks. Then came the {drink}: foam like cashmere, heat judged to the degree. {branch} is the real thing.',
    'A critic is paid to find the flaw. I looked at my {drink} for eleven minutes. I will be invoicing for the time.',
  ],
  bad: [
    'The room at {branch} promises theatre. The {drink} forgot its lines. Careless hands, confident prices.',
    'I have eaten airport sushi with more conviction than this {drink}. The black bricks deserve a better tenant.',
  ],
} as const;

export const REAL_CLUES: readonly string[] = [
  'The till shows this order.',
  'The receipt number matches a sale that week.',
  'Staff remember this visit.',
  'The account has reviewed other cafes for two years, good and bad.',
  'The table and time match the till roll.',
];
export const FAKE_CLUES: readonly string[] = [
  'No order that week matches this visit.',
  'The account was made yesterday and has one review.',
  'The same words appear on four other cafes.',
  'The visit is timed at 03:12. You were closed.',
  'The profile photo is a picture frame, still with the price on it.',
  'The till has no sale of this drink at that hour.',
];
export const AUTHORS: readonly string[] = [
  'Marguerite D.', 'oat_milk_oracle', 'Big Terry', 'Priyanka S.', 'whiskwatcher', 'Two Sugars Tom', 'Ines F.', 'NotAMorningPerson', 'Gareth (the other one)',
  'Lucía M.', 'foam_or_nothing', 'Mrs. Abernathy', 'dan.with.a.van', 'Yusuf K.', 'BenchByTheCanal', 'Kaori T.', 'thirsty_in_town', 'Old Pete', 'Saoirse B.',
  'commuter_no_9', 'The Tall Nadia', 'umbrella_guy', 'Femi A.', 'teapot_and_regret', 'Wanda L.', 'crumbs_everywhere', 'Prof. Lindqvist', 'just_here_4_wifi',
  'Joost V.', 'Auntie Mo', 'greentongue', 'Rafael O.', 'late_again_kate', 'S. Okonkwo', 'picnic_blanket', 'Halina W.', 'espresso_defector', 'Bram & Dog', 'Tilda R.', 'quietcarriage',
];
