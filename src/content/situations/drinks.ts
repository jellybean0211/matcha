import type { DrinkId, SituationId } from '../../contract';
import { type CaseDef, contains, drinkFact, drinkName, fineDrink, flawFacts, otherDrink } from './types';

/** Situations about the drink itself. */
export const DRINK_CASES: Partial<Record<SituationId, readonly CaseDef[]>> = {
  'sent-back': [
    {
      id: 'sent-back-plain',
      line: () => 'I am sorry, I cannot drink this. Could you look at it?',
      facts: (c) => [drinkFact(c), ...flawFacts(c)],
      labels: { remake: 'You are right. I will make a new one', refund: 'Here is your money back', argue: 'That is how it is meant to taste' },
      outcomes: () => ({
        remake: { line: 'Thank you. I do not mind waiting for a good one.', effect: 'remake', patienceSelf: 0.35, stars: 0.3 },
        refund: { line: 'That is fair. Maybe another day.', refundPaid: true, effect: 'leave', stars: 0.6 },
        argue: { line: 'Then it is meant to taste terrible. Bye.', effect: 'leave', stars: -1.2, reviewCause: 'poor-drink', reviewReach: 1.6 },
      }),
    },
    {
      id: 'sent-back-hurry',
      when: (c) => c.customerType === 'commuter' || c.customerType === 'tourist',
      line: () => 'This is not right, and my LRT leaves in four minutes.',
      facts: (c) => [drinkFact(c), ...flawFacts(c), 'They keep looking at the clock'],
      labels: { remake: 'Two minutes. I will remake it', refund: 'Take your money and catch your train', argue: 'It looks fine to me' },
      outcomes: () => ({
        remake: { line: 'Two minutes. I am counting.', effect: 'remake', patienceSelf: 0.1 },
        refund: { line: 'You just saved my morning. Thanks.', refundPaid: true, effect: 'leave', stars: 1.4 },
        argue: { line: 'I do not have time to argue. I have time to write a review.', effect: 'leave', stars: -1.4, reviewCause: 'rude-reply', reviewReach: 2 },
      }),
    },
    {
      id: 'sent-back-master',
      when: (c) => c.customerType === 'tea-master',
      line: () => 'I have whisked tea for thirty years. This bowl was made in a hurry.',
      facts: (c) => [drinkFact(c), ...flawFacts(c), 'Tea masters send back anything below 70%'],
      labels: { remake: 'Please let me try again', refund: 'I will not charge you for this', argue: 'With respect, it is a good bowl' },
      outcomes: (c) => ({
        remake: { line: 'Good. Slowly, this time.', effect: 'remake', patienceSelf: 0.5, stars: 0.5 },
        refund: { line: 'I did not come for the money. But thank you.', refundPaid: true, effect: 'leave' },
        argue: (c.quality ?? 0) >= 0.6
          ? { line: 'Hm. You have a spine, at least. I will finish it.', stars: -0.3 }
          : { line: 'Then we have different words for good.', effect: 'leave', stars: -1.5, reviewCause: 'poor-drink', reviewReach: 2 },
      }),
    },
  ],
  'not-my-order': [
    {
      id: 'not-my-order-wrong-memory',
      line: (c) => `This is not what I ordered. I said ${otherDrink(c) ? drinkName(otherDrink(c)!) : 'something else'}. I always say that.`,
      facts: (c) => [`Ticket: ${drinkName(c.order)}`, 'They nodded when it was read back', 'They are on their third voice message'],
      labels: { remake: 'No problem, I will make it again', 'show-ticket': 'Here is the ticket. Shall we look together?', discount: 'Keep it, for half price' },
      outcomes: (c) => ({
        remake: { line: 'I knew it. Thank you.', effect: 'remake', patienceSelf: 0.25, stars: 0.2, invitesRepeat: true },
        'show-ticket': { line: 'Oh. That is my voice in my head and not in the room. Sorry. I will take it.', stars: 0.3 },
        discount: { line: 'Half price? Then it is close enough.', money: -c.price * 0.5, stars: 0.2, invitesRepeat: true },
      }),
    },
    {
      id: 'not-my-order-they-are-right',
      when: (c) => otherDrink(c) !== null,
      line: (c) => `Sorry, I asked for a ${drinkName(otherDrink(c)!)}. I even spelled it.`,
      facts: (c) => [`Ticket: ${drinkName(otherDrink(c)!)}, crossed out, then ${drinkName(c.order)}`, 'The handwriting is ours', 'The person at the next table is nodding'],
      labels: { remake: 'Our mistake. I will fix it now', 'show-ticket': 'The ticket says otherwise', discount: 'Would you take this one for half price?' },
      outcomes: (c) => ({
        remake: { line: 'Thanks. It happens to everybody.', effect: 'change-order', changeTo: otherDrink(c)!, patienceSelf: 0.35, stars: 0.6 },
        'show-ticket': { line: 'It says what I said, with a line through it. Did you read it?', patienceSelf: -0.25, stars: -1.3, reviewCause: 'wrong-order', reviewReach: 1.6 },
        discount: { line: 'I suppose I can try something new.', money: -c.price * 0.5, stars: -0.1 },
      }),
    },
    {
      id: 'not-my-order-partner',
      line: () => 'My wife wanted this one hot. Or cold. Not this, anyway.',
      facts: (c) => [`Ticket: ${drinkName(c.order)}`, 'He read the order from his phone', 'The phone is still open. It shows this drink'],
      labels: { remake: 'I will make another one', 'show-ticket': 'Shall we check your phone together?', discount: 'Take it for half price and be brave' },
      outcomes: (c) => ({
        remake: { line: 'You are a hero. I will tell her it was my idea.', effect: 'remake', patienceSelf: 0.3, stars: 0.3 },
        'show-ticket': { line: 'Oh no. It is right. Please never tell her about this.', stars: 0.4 },
        discount: { line: 'She does love a bargain.', money: -c.price * 0.5, stars: 0.3 },
      }),
    },
  ],
  'changes-order': [
    {
      id: 'changes-order-weather',
      line: (c) => (otherDrink(c) ? `Wait. Can I have a ${drinkName(otherDrink(c)!)} instead? I looked out of the window and changed as a person.` : 'Wait. Can you start that again? I was not ready.'),
      facts: (c) => [`Ticket: ${drinkName(c.order)}`, 'They ordered a moment ago', 'They look sorry about it'],
      labels: { switch: 'Of course. I will change it', persuade: 'The one you picked is really good today', refuse: 'Orders are final, sorry' },
      outcomes: (c) => ({
        switch: otherDrink(c)
          ? { line: 'You are so kind. I am like this with everything.', effect: 'change-order', changeTo: otherDrink(c)!, patienceSelf: 0.2, stars: 0.4 }
          : { line: 'Take your time.', patienceSelf: 0.15, stars: 0.2 },
        persuade: { line: 'You know what, I trust you. Keep going.', patienceSelf: 0.1, stars: 0.1 },
        refuse: { line: 'Oh. All right. Rules.', patienceSelf: -0.2, stars: -0.8, reviewCause: 'rude-reply' },
      }),
    },
    {
      id: 'changes-order-serial',
      line: () => 'Actually, hang on. New plan. This is my last change. Probably.',
      facts: (c) => [`Ticket: ${drinkName(c.order)}`, 'This is their third change today', 'The next table has started sighing'],
      labels: { switch: 'Fine, one more change', persuade: 'You had it right the first time', refuse: 'Let us stay with this one' },
      outcomes: (c) => ({
        switch: otherDrink(c)
          ? { line: 'Perfect. Unless... no. Perfect.', effect: 'change-order', changeTo: otherDrink(c)!, patienceOthers: -0.12, invitesRepeat: true }
          : { line: 'Perfect. Unless... no.', patienceOthers: -0.12, invitesRepeat: true },
        persuade: { line: 'Did I? I did, did I not? You are wasted here.', patienceSelf: 0.15, stars: 0.4 },
        refuse: { line: 'Honestly? Thank you. Somebody had to stop me.', stars: 0.1 },
      }),
    },
    {
      id: 'changes-order-doctor',
      when: (c) => otherDrink(c) !== null && contains(c.order, 'milk') && !contains(otherDrink(c)!, 'milk'),
      line: (c) => `My doctor just rang. No milk. Can it be a ${drinkName(otherDrink(c)!)}?`,
      facts: (c) => [`Ticket: ${drinkName(c.order)}, made with milk`, 'They are holding a clinic letter', `${drinkName(otherDrink(c)!)} has no milk`],
      labels: { switch: 'Done. No milk', persuade: 'One small latte will not hurt', refuse: 'I have already started it' },
      outcomes: (c) => ({
        switch: { line: 'Thank you for not making it a big thing.', effect: 'change-order', changeTo: otherDrink(c)!, patienceSelf: 0.3, stars: 0.8 },
        persuade: { line: 'It will, actually. That was the whole phone call.', patienceSelf: -0.2, stars: -1.2, reviewCause: 'rude-reply', reviewReach: 1.6 },
        refuse: { line: 'Then you can drink it.', effect: 'leave', stars: -1.4, reviewCause: 'rude-reply', reviewReach: 1.5 },
      }),
    },
  ],
  'demands-refund': [
    {
      id: 'demands-refund-empty-cup',
      when: fineDrink,
      line: (c) => `That ${drinkName(c.order)} was awful. I want my money back.`,
      facts: (c) => ['The cup is empty', drinkFact(c), ...flawFacts(c)],
      labels: { refund: 'All right, here is your money', credit: 'I can offer a credit for next time', refuse: 'You finished it. I cannot refund that' },
      outcomes: (c) => ({
        refund: { line: 'Good. I will tell my friends. They will all want one.', refundPaid: true, stars: 0.2, invitesRepeat: true },
        credit: { line: 'A credit. Fine. I will be back, then.', money: -c.price * 0.4, stars: 0.1, invitesRepeat: true },
        refuse: { line: 'Worth a try.', stars: -0.3 },
      }),
    },
    {
      id: 'demands-refund-fair',
      when: (c) => !fineDrink(c),
      line: () => 'I drank it because I was thirsty. It was still bad. I would like my money back.',
      facts: (c) => [drinkFact(c), ...flawFacts(c), 'They are calm about it'],
      labels: { refund: 'You are right. Here you go', credit: 'Let the next one be on us', refuse: 'You did finish it' },
      outcomes: (c) => ({
        refund: { line: 'Thank you. I will give you another chance.', refundPaid: true, stars: 1 },
        credit: { line: 'All right. The next one had better be good.', money: -c.price * 0.5, stars: 0.6 },
        refuse: { line: 'I finished a bad film once. I got my money back for that.', stars: -1.6, reviewCause: 'refused-refund', reviewReach: 2 },
      }),
    },
    {
      id: 'demands-refund-hard-day',
      when: fineDrink,
      line: () => 'It tasted of nothing. Everything does today. Can I have my money back?',
      facts: (c) => [drinkFact(c), 'The cup is empty', 'They have a cold. Tissues everywhere'],
      labels: { refund: 'Of course. Get well soon', credit: 'Come back when you can taste it', refuse: 'The drink was fine, sorry' },
      outcomes: (c) => ({
        refund: { line: 'You did not have to do that. Achoo.', refundPaid: true, stars: 0.9 },
        credit: { line: 'Ha. Deal. Next week, with a nose.', money: -c.price * 0.4, stars: 0.9 },
        refuse: { line: 'It probably was. I would not know.', stars: -0.6, reviewCause: 'refused-refund' },
      }),
    },
  ],
  allergy: [
    {
      id: 'allergy-milk',
      line: (c) => `I am allergic to milk. Properly, with an ambulance. Is the ${drinkName(c.order)} safe for me?`,
      facts: (c) => [`Recipe card, ${drinkName(c.order)}: ${contains(c.order, 'milk') ? 'CONTAINS MILK' : 'no milk'}`, 'They are holding an adrenaline pen'],
      labels: { safe: 'Yes, it is safe', 'not-safe': 'No. It is not safe for you', 'dont-know': 'I am not certain, so please do not risk it' },
      outcomes: (c) => allergyOutcomes(contains(c.order, 'milk'), !contains(c.order, 'milk') ? null : c.menu.find((d) => !contains(d, 'milk')) ?? null),
    },
    {
      id: 'allergy-sesame',
      line: (c) => `Quick question. Sesame makes me swell up like a balloon. Can I have the ${drinkName(c.order)}?`,
      facts: (c) => [`Recipe card, ${drinkName(c.order)}: ${contains(c.order, 'sesame') ? 'CONTAINS BLACK SESAME' : 'no sesame'}`, 'They keep looking at the jars'],
      labels: { safe: 'Yes, there is none in it', 'not-safe': 'No, stay away from that one', 'dont-know': 'I would be guessing, and I will not guess' },
      outcomes: (c) => allergyOutcomes(contains(c.order, 'sesame'), !contains(c.order, 'sesame') ? null : c.menu.find((d) => !contains(d, 'sesame')) ?? null),
    },
    {
      id: 'allergy-strawberry',
      line: (c) => `My son cannot have strawberries. Any in the ${drinkName(c.order)}? He is going to steal half of it.`,
      facts: (c) => [`Recipe card, ${drinkName(c.order)}: ${contains(c.order, 'strawberry') ? 'CONTAINS STRAWBERRY' : 'no strawberry'}`, 'The boy is already reaching for the straw'],
      labels: { safe: 'No strawberries. He can steal it', 'not-safe': 'Yes, there are. Not for him', 'dont-know': 'I am not sure enough to say' },
      outcomes: (c) => allergyOutcomes(contains(c.order, 'strawberry'), !contains(c.order, 'strawberry') ? null : c.menu.find((d) => !contains(d, 'strawberry')) ?? null),
    },
  ],
};

function allergyOutcomes(danger: boolean, alternative: DrinkId | null): ReturnType<CaseDef['outcomes']> {
  return {
    safe: danger
      ? { line: 'Wait. My lips are tingling. You said it was SAFE.', effect: 'leave', money: -50, stars: -4, reviewCause: 'allergy-scare', reviewReach: 6, patienceOthers: -0.15, morale: -0.04 }
      : { line: 'Thank you for checking the card. Most people just say yes.', patienceSelf: 0.15, stars: 0.7 },
    'not-safe': danger
      ? alternative
        ? { line: 'Thank you. You may have saved my afternoon. What can I have? That one, then.', effect: 'change-order', changeTo: alternative, patienceSelf: 0.3, stars: 1 }
        : { line: 'Thank you for being straight with me. I will find something else.', effect: 'leave', stars: 1.5 }
      : { line: 'Oh. The card behind you says otherwise, but never mind.', effect: 'leave', stars: -0.7 },
    'dont-know': { line: 'I would rather hear that than a guess. I will stick to water.', effect: 'leave', stars: 0.2 },
  };
}
