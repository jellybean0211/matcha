import type { ReviewReply } from '../contract';

export const REPLY_RESULTS: Record<ReviewReply, { good: readonly string[]; bad: readonly string[] }> = {
  apologise: {
    good: [
      '"Went back to check. They really fixed it." The score went up.',
      'They gave you a second chance and noticed the difference. The score went up.',
      '"Fair play for owning it." They edited the review.',
    ],
    bad: [
      '"Sorry" was nice. Then they came back and the same thing happened. The score stays.',
      'They replied: "You said that last time." The cause is still there.',
      'A polite apology, an unfixed problem. Nobody is fooled.',
    ],
  },
  refund: {
    good: [
      '"Did not expect that. Thank you." They raised the score.',
      'The refund landed and so did a nicer review.',
      'They bought a drink with the money. At your place. The score went up.',
    ],
    bad: [
      'They took the money and left the review as it was.',
      '"Keep your voucher," they wrote, having used the voucher.',
      'Refund accepted. Grudge kept.',
    ],
  },
  report: {
    good: [
      'Brickly Reviews agreed it was fake and removed it.',
      'Removed. The account turned out to be three interns.',
      'The moderators could not find a visit either. The review is gone.',
    ],
    bad: [
      'It was real. They posted the receipt, and then a screenshot of your report.',
      'Brickly Reviews checked: a real customer. "They called me a bot," the update begins.',
      'The review stays, now with a photo of the drink and the word LIARS.',
    ],
  },
  argue: {
    good: [
      'Your facts were right and you were funny about it. They laughed and raised the score.',
      'They checked the receipt, went quiet, then edited the review.',
      'Somehow it worked. Do not make a habit of it.',
    ],
    bad: [
      'You won the argument and lost the readers.',
      'They replied with nine paragraphs. People are taking their side.',
      'Your reply is now a screenshot. The screenshot is travelling.',
    ],
  },
  ignore: {
    good: ['Nobody noticed. The review slid down the page.', 'It blew over by itself.'],
    bad: ['"No reply, as expected," someone wrote underneath.', 'The silence was noticed.', 'It sits there unanswered, next to the other ones.'],
  },
};
