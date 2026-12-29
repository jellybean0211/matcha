import type { SituationId } from '../../contract';
import { type CaseDef, drinkFact, drinkName, staff } from './types';

/** Situations about behaviour. */
export const PEOPLE_CASES: Partial<Record<SituationId, readonly CaseDef[]>> = {
  'threatens-review': [
    {
      id: 'threatens-review-bluff',
      line: () => 'I have a lot of followers. It would be a shame if I gave this place one star.',
      facts: (c) => ['Their profile: 11 followers, 0 reviews', drinkFact(c), 'They have not said what is wrong'],
      labels: { 'give-in': 'Let us not do that. This one is free', listen: 'What went wrong? Tell me', 'stand-firm': 'Please write what you think is fair' },
      outcomes: (c) => ({
        'give-in': { line: 'See? Easy. Same time next week.', money: -c.price, stars: 0.5, invitesRepeat: true },
        listen: { line: 'Nothing is wrong, exactly. I just... it usually works.', stars: 0.2, patienceSelf: 0.1 },
        'stand-firm': { line: 'Oh. Nobody has ever said that. Fine. Three stars.', stars: -0.2 },
      }),
    },
    {
      id: 'threatens-review-justified',
      line: () => 'I was here on Tuesday, and today is just as slow. One star is what this deserves.',
      facts: () => ['Their last review: four stars, long and fair', 'They have waited longer than most', 'The next table is nodding along'],
      labels: { 'give-in': 'You are right. It is on the house', listen: 'Tell me what happened on Tuesday', 'stand-firm': 'That is your right' },
      outcomes: (c) => ({
        'give-in': { line: 'I did not want it free. I wanted it on time. But thanks.', money: -c.price, stars: 0.4 },
        listen: { line: 'You are writing this down? Huh. Then I will wait and see.', patienceSelf: 0.35, stars: 1 },
        'stand-firm': { line: 'It is. And I type fast.', stars: -1.6, reviewCause: 'long-wait', reviewReach: 3 },
      }),
    },
    {
      id: 'threatens-review-teen',
      line: () => 'My video about this place could go either way. Just saying. Free drink?',
      facts: () => ['Their channel: 38,000 followers, mostly cafes', 'Their last video was honest about a free meal', 'They are already filming'],
      labels: { 'give-in': 'Sure. This one is on us', listen: 'What is the video about?', 'stand-firm': 'Everyone pays here. Film what you like' },
      outcomes: (c) => ({
        'give-in': { line: 'Cool. I will say it was free, though. I always do.', money: -c.price, stars: -0.4, reviewReach: 2, invitesRepeat: true },
        listen: { line: 'Whisking, actually. Can I film your hands? Wait, this is great.', stars: 0.8, reviewReach: 4 },
        'stand-firm': { line: 'Ha! "Everyone pays here." That is my opening line.', stars: 0.5, reviewReach: 3 },
      }),
    },
  ],
  'cuts-queue': [
    {
      id: 'cuts-queue-phone',
      line: () => 'Do me first, will you? I only want one thing.',
      facts: () => ['Everyone here wants one thing', 'The others sat down before them', 'They are snapping their fingers'],
      labels: { allow: 'Fine, you are next', 'send-back': 'That lady was first, then you' },
      outcomes: () => ({
        allow: { line: 'See, no one minds.', patienceOthers: -0.3, stars: 0.2, invitesRepeat: true },
        'send-back': { line: 'Unbelievable. Fine.', effect: 'move-to-back', stars: -0.3 },
      }),
    },
    {
      id: 'cuts-queue-lid',
      line: () => 'I was first! I paid, I went out to move my van, and now I am last. Could you do mine next?',
      facts: () => ['Their receipt is older than every open ticket', 'The man at the window remembers them', 'The van is outside, still ticking'],
      labels: { allow: 'Of course. You were first', 'send-back': 'Sorry, you will have to wait your turn' },
      outcomes: () => ({
        allow: { line: 'Thank you. Sorry, everyone. Sorry.', patienceOthers: -0.1, stars: 0.8 },
        'send-back': { line: 'But I have the receipt... okay.', effect: 'move-to-back', patienceSelf: -0.2, stars: -1.1, reviewCause: 'rude-reply', reviewReach: 1.5 },
      }),
    },
    {
      id: 'cuts-queue-meeting',
      line: () => 'I go first. Big meeting. Very big. You understand.',
      facts: () => ['The badge on his bag says "Trainee"', 'Two other tables also have meetings', 'He is eating a sandwich'],
      labels: { allow: 'Good luck with the meeting', 'send-back': 'They have meetings too. You are after them' },
      outcomes: () => ({
        allow: { line: 'You will go far. I will too.', patienceOthers: -0.28, stars: 0.3, invitesRepeat: true },
        'send-back': { line: 'All right, all right. It is mostly a lunch.', effect: 'move-to-back', stars: 0.1 },
      }),
    },
  ],
  'on-phone': [
    {
      id: 'on-phone-breakup',
      line: (c) => `No, Marcus, YOU listen. ...The ${drinkName(c.order).split(' ')[0]} one. ...Not you, Marcus.`,
      facts: () => ['They are crying a little', 'The order is coming out in pieces', 'Marcus is losing'],
      labels: { wait: 'Wait, and slide a napkin over', interrupt: 'Sorry, what can I get you?' },
      outcomes: () => ({
        wait: { line: 'Sorry. Thank you for the napkin. I am single now. And thirsty.', patienceOthers: -0.1, patienceSelf: 0.25, stars: 0.9 },
        interrupt: { line: 'One SECOND, Marcus. You know what? Forget it. Just the drink.', patienceSelf: -0.15, stars: -0.7, reviewCause: 'rude-reply' },
      }),
    },
    {
      id: 'on-phone-loud',
      line: (c) => `Yeah, buy. Buy! ...${drinkName(c.order)}... no, not you. Sell the van. ...With, uh, you know, the thing.`,
      facts: () => ['They have not looked up once', 'The next table has started to groan', 'The person on the other end has hung up already'],
      labels: { wait: 'Wait until the call is over', interrupt: 'I think they hung up. Your order?' },
      outcomes: () => ({
        wait: { line: 'What? Why is everyone staring at me?', patienceOthers: -0.22, invitesRepeat: true },
        interrupt: { line: 'They... oh. How long was I doing that? The usual, please.', patienceSelf: 0.1, stars: 0.3 },
      }),
    },
    {
      id: 'on-phone-hospital',
      line: () => 'Is she awake? ...Sorry, one moment, please. ...What did the nurse say?',
      facts: () => ['They mouthed "sorry" at you', 'Visitor sticker from the hospital on their coat', 'It will not take long'],
      labels: { wait: 'Take your time', interrupt: 'Could you step aside for the call?' },
      outcomes: () => ({
        wait: { line: 'She is awake! She is asking for cake! Sorry. Thank you. Hello.', patienceOthers: -0.08, patienceSelf: 0.3, stars: 1.2 },
        interrupt: { line: 'Right. Yes. Of course. Sorry.', patienceSelf: -0.1, stars: -1, reviewCause: 'rude-reply', reviewReach: 1.5 },
      }),
    },
  ],
  'camps-table': [
    {
      id: 'camps-table-startup',
      line: () => 'I will be out of here soon. I am between two calls. And after those, two calls.',
      facts: () => ['Four hours, one drink', 'He brought his own second screen', 'He has taped a cable to your floor'],
      labels: { 'let-stay': 'Take all the time you need', 'offer-drink': 'Shall I get you another one?', 'ask-to-leave': 'I need the table back, please' },
      outcomes: (c) => ({
        'let-stay': { line: 'You are a true partner in this journey.', patienceOthers: -0.12, stars: 0.3, invitesRepeat: true },
        'offer-drink': { line: 'Oh. Have I... four hours? Yes. Another one. And a tip.', money: c.price * 0.6, stars: 0.3 },
        'ask-to-leave': { line: 'Fair enough. My battery is at two percent anyway.', effect: 'free-table', stars: -0.2 },
      }),
    },
    {
      id: 'camps-table-writer',
      line: () => 'I am one chapter from the end. If I stand up, the murderer gets away.',
      facts: () => ['She comes every day and always buys two drinks', 'Chapter 31 of 32', 'She wipes the table herself'],
      labels: { 'let-stay': 'Then finish it. Do not let him get away', 'offer-drink': 'A drink for the last chapter? On us', 'ask-to-leave': 'I am sorry, I need the seat' },
      outcomes: (c) => ({
        'let-stay': { line: 'You are going in the acknowledgements. Third name.', patienceOthers: -0.05, stars: 1.2 },
        'offer-drink': { line: 'I am going to cry on your table. It was the butler. Do not tell.', money: -c.price * 0.5, stars: 1.3, reviewReach: 1.6 },
        'ask-to-leave': { line: 'So he gets away. I hope you can live with that.', effect: 'free-table', stars: -1.2, reviewCause: 'rude-reply', reviewReach: 1.5 },
      }),
    },
    {
      id: 'camps-table-nap',
      line: () => 'Zzz... no, I ordered... zzz... the blue one...',
      facts: () => ['Asleep for forty minutes', 'His cup went cold an hour ago', 'Hospital badge on his jacket: night porter'],
      labels: { 'let-stay': 'Let him sleep', 'offer-drink': 'Wake him gently with a fresh drink', 'ask-to-leave': 'Sir? Sir. We need the table' },
      outcomes: (c) => ({
        'let-stay': { line: 'Zzz... five stars... zzz...', patienceOthers: -0.2, stars: 0.2 },
        'offer-drink': { line: 'Huh? Oh, night shift. Sorry. You are very kind. I will pay for this.', money: c.price * 0.3, stars: 0.8 },
        'ask-to-leave': { line: 'What year is it? Right. Sorry. Going.', effect: 'free-table' },
      }),
    },
  ],
  'free-drink': [
    {
      id: 'free-drink-bots',
      line: () => 'I am an influencer. I do not pay in money, I pay in exposure.',
      facts: () => ['214 followers. 190 of them joined on the same day', 'Last post: a parking ticket, sponsored by nobody', 'They have a ring light with them'],
      labels: { give: 'Deal. One free drink', 'half-price': 'I can do half price', decline: 'We only take money, sorry' },
      outcomes: (c) => ({
        give: { line: 'You will feel this in the numbers. Trust me.', money: -c.price, stars: 0.4, invitesRepeat: true },
        'half-price': { line: 'Half exposure, then. I will crop you.', money: -c.price * 0.5, stars: 0.1, invitesRepeat: true },
        decline: { line: 'Okay. ...Do you take card?', stars: -0.1 },
      }),
    },
    {
      id: 'free-drink-real',
      line: () => 'Awkward question. I write about cafes. Would you do one on the house if I post it?',
      facts: () => ['61,000 followers, thousands of comments', 'The last three cafes she posted now have queues', 'She says when something was free'],
      labels: { give: 'Happily. I hope you like it', 'half-price': 'How about half price?', decline: 'I would rather you paid and were honest' },
      outcomes: (c) => ({
        give: { line: 'Thank you! I will post it tonight. The black bricks are unreal.', money: -c.price, stars: 0.8, reviewReach: 6 },
        'half-price': { line: 'Sure, that works. I will mention it.', money: -c.price * 0.5, stars: 0.3, reviewReach: 3 },
        decline: { line: 'Respect. Then I will pay, and write exactly what I think.', stars: 0, reviewReach: 2.5 },
      }),
    },
    {
      id: 'free-drink-student',
      line: () => 'It would be great exposure for you. I have a radio show. On the student radio. At 3am.',
      facts: () => ['Listeners: himself, his flatmate, one trucker', 'He is counting coins in his palm. He is short', 'It has been raining on him'],
      labels: { give: 'For the trucker, then. On the house', 'half-price': 'Pay what you have there', decline: 'Sorry, full price' },
      outcomes: (c) => ({
        give: { line: 'I will dedicate a song to you. It is a long one.', money: -c.price, stars: 1.3 },
        'half-price': { line: 'Really? That is exactly half. This is fate.', money: -c.price * 0.5, stars: 1.1 },
        decline: { line: 'No, yeah. That is fair. I will just warm my hands.', effect: 'leave', stars: -0.5 },
      }),
    },
  ],
  'shouts-at-staff': [
    {
      id: 'shouts-at-staff-name',
      line: (c) => `Is ${staff(c) === 'you' ? 'nobody' : staff(c)} STUPID? I said NO lid! Who hires these people?`,
      facts: () => ['The ticket says nothing about a lid', 'The whole cafe has gone quiet', 'Your team is looking at you'],
      labels: { 'back-staff': 'Nobody talks to my team like that. Please leave', apologise: 'I am so sorry. Let me sort this out' },
      outcomes: () => ({
        'back-staff': { line: 'You will regret this! ...Is someone clapping?', effect: 'leave', morale: 0.08, stars: -1, reviewCause: 'rude-reply' },
        apologise: { line: 'Finally. Somebody with sense.', patienceSelf: 0.2, morale: -0.08, invitesRepeat: true },
      }),
    },
    {
      id: 'shouts-at-staff-spill',
      line: () => 'Look at this! That is a wool coat! Can you people not hold a CUP?',
      facts: () => ['There is a green stain down the coat', 'We spilled it. Two people saw', 'It was an accident, and the shouting is not'],
      labels: { 'back-staff': 'It was an accident. Lower your voice or leave', apologise: 'That is on us. We will pay for the cleaning' },
      outcomes: () => ({
        'back-staff': { line: 'I will lower my voice when you raise your standards.', effect: 'leave', morale: 0.06, stars: -1.6, reviewCause: 'rude-reply', reviewReach: 2 },
        apologise: { line: '...Thank you. I should not have shouted. It is my dad\'s coat.', money: -8, morale: -0.01, stars: 1 },
      }),
    },
    {
      id: 'shouts-at-staff-regular',
      line: () => 'Every day! Every day the same slow little face with the same slow little notepad! MOVE!',
      facts: () => ['He did this last week too', 'He tips nothing', 'Someone at the sink has stopped washing'],
      labels: { 'back-staff': 'You are done here. Out', apologise: 'We will be faster, I promise' },
      outcomes: () => ({
        'back-staff': { line: 'I have been coming here for YEARS. Eleven months!', effect: 'leave', morale: 0.12, stars: -0.8, reviewCause: 'rude-reply' },
        apologise: { line: 'You had better be.', morale: -0.12, invitesRepeat: true },
      }),
    },
  ],
};
