import type { EventKind } from '../contract';

/** {branch}, {staff}, {item}, {amount} and {season} are filled in. */
export const EVENT_TEXTS: Record<EventKind, readonly { title: string; body: string }[]> = {
  'late-shipment': [
    { title: '{item}: the truck is late', body: 'The driver for {branch} is "just around the corner". He has been around that corner since Tuesday. It comes next week.' },
    { title: 'No {item} this week', body: 'The delivery for {branch} went to a pet shop with a similar name. They want to keep it. Yours comes next week.' },
  ],
  'poor-harvest': [
    { title: 'Late frost hits the tea hills', body: 'Half the spring leaf went brown overnight. Matcha costs more until the next picking. A fixed-price contract does not care about frost.' },
    { title: 'A poor harvest', body: 'Too much rain, then none. Growers are rationing, and matcha prices are climbing. Anyone holding a contract is feeling clever.' },
  ],
  'price-spike': [
    { title: '{item} prices jump', body: 'A video told four million people that it is good for their skin. Spot prices are up sharply.' },
    { title: 'Everybody wants {item}', body: 'A big buyer cleared the market on Monday. What is left has a new price tag.' },
  ],
  'bad-batch': [
    { title: 'A dull tin of {item}', body: 'The new {item} at {branch} is the colour of an old lampshade. The supplier will knock 30% off if you keep it, or swap it next week.' },
    { title: '{item} that smells of cardboard', body: '{staff} opened the delivery at {branch} and made a face. Keep it at a discount and serve it, or send it back and wait a week?' },
  ],
  'fridge-failure': [
    { title: 'The fridge died at {branch}', body: 'It hummed, it clicked, it stopped. Most of the milk has already turned. Until it is fixed, every delivery goes the same way.' },
    { title: 'Warm fridge at {branch}', body: '{staff} found the milk "chunky". The compressor is gone. Nothing cold will keep until someone pays for this.' },
  ],
  'equipment-failure': [
    { title: 'Breakdown at {branch}', body: 'It made a noise like a dropped piano and then a smell. The engineer can come today for a price, or patch it for half and wish you luck.' },
    { title: 'Something is on fire, slightly, at {branch}', body: '{staff} put it out with a wet apron. The machine is finished. Drinks and washing up will suffer until it is repaired.' },
  ],
  'no-show': [
    { title: '{staff} has called in sick', body: '"I have a thing." The thing was not specified. {branch} is a person short this week, unless the agency sends someone.' },
    { title: '{staff} did not turn up', body: 'No call, no message, one photo of a beach. {branch} is a pair of hands down this week.' },
  ],
  'raise-request': [
    { title: '{staff} wants a raise', body: '{staff} made a slide deck. It has a pie chart. They want about RM{amount} more a week at {branch}, and slide six is a list of cafes that are hiring.' },
    { title: 'A quiet word from {staff}', body: '"Do you have a minute?" Rent went up. {staff} is asking for RM{amount} a week more, and is one of the better people at {branch}.' },
  ],
  poaching: [
    { title: '{rival} wants {staff}', body: 'They offered more money and a free scooter. {staff} told you to your face, which is decent. RM{amount} a week would keep them at {branch}.' },
    { title: 'A recruiter at table two', body: 'She ordered nothing and left three business cards. {staff} kept one. Match the offer, about RM{amount} a week, or say goodbye.' },
  ],
  'staff-conflict': [
    { title: 'A war over the playlist at {branch}', body: '{staff} played the same whale-song album for six days. Somebody hid the speaker. They now talk only through sticky notes.' },
    { title: 'Not speaking at {branch}', body: 'It began with a labelled yoghurt. {staff} says it was not them. The empty pot says otherwise. The whole team has picked sides.' },
  ],
  'star-employee': [
    { title: '{staff} is running the place', body: 'The rota is fair, the shelves are labelled and the regulars ask for {staff} by name. {branch} has a natural leader. Someone else will notice soon.' },
    { title: 'Three compliments about {staff}', body: 'One customer wrote a poem. It rhymed "whisk" with "brisk". {staff} at {branch} is ready for more, and knows it.' },
  ],
  resignation: [
    { title: '{staff} has quit', body: 'The note was on a napkin: "Good luck with everything. The mop is broken." {branch} has an empty role.' },
    { title: '{staff} hands in the apron', body: 'Folded, washed and with the name badge pinned on top. That made it worse. {branch} needs someone new.' },
  ],
  'street-festival': [
    { title: 'Street festival this week', body: 'Bunting, a brass band and one man on stilts. The committee sells stall permits: with one, the crowd stops at your door. Without one, it mostly walks by.' },
    { title: 'The street is closed for a festival', body: 'Eleven food stalls, a dunk tank and a mayor. A permit for RM{amount} puts your stall between them.' },
  ],
  roadworks: [
    { title: 'Roadworks outside', body: 'A hole appeared on Monday. By Wednesday it had a fence, four cones and nobody in it. Fewer people walk past.' },
    { title: 'They are digging up the street again', body: 'New pipes, same street, third time. The drill starts at eight sharp and your walk-ins cross the road to avoid it.' },
  ],
  'transport-strike': [
    { title: 'Transport strike', body: 'No LRT, no buses, a lot of angry walking. Commuters are staying home, and so is their coffee money.' },
    { title: 'The LRT has stopped', body: 'The drivers want longer breaks. Fair enough. Your morning rush is sitting at home in slippers.' },
  ],
  'office-opening': [
    { title: 'New offices around the corner', body: 'Three hundred people, one sad vending machine. They have not picked a favourite cafe yet. Flyers on their desks would help.' },
    { title: 'A start-up moved in nearby', body: 'They have a slide, a gong and nothing to drink. Get to them before the vending machine does.' },
  ],
  heatwave: [
    { title: 'Heatwave', body: 'The pavement is soft. Everyone wants ice, and every fridge is working overtime. A tired one may not survive.' },
    { title: 'Too hot to think', body: 'Iced drinks will fly. So will the warranty on your fridges. Check the old ones.' },
  ],
  'flood-delay': [
    { title: 'Flash floods', body: 'The underpass is a swimming pool and the delivery vans are on the wrong side of it. Shipments may slip a week.' },
    { title: 'The storm drains gave up', body: 'Federal Highway is not moving. Suppliers are quoting "when the water goes down" as a delivery date.' },
  ],
  'holiday-rush': [
    { title: 'Holiday rush', body: 'Shopping bags, wet umbrellas, short tempers. Everybody wants a drink at the same time. January will be quiet, so earn it now.' },
    { title: 'The holidays are here', body: 'Queues for everything, including you. One child has already been sick by the door. Festive.' },
  ],
  'viral-review': [
    { title: 'You are going viral', body: 'A review of {branch} has been shared forty thousand times. People have opinions about you who have never been to this city.' },
    { title: 'That review escaped', body: 'Someone read the review of {branch} aloud, with music under it. It is everywhere. What you do next is part of the show.' },
  ],
  'food-critic': [
    { title: 'A food critic booked under a false name', body: '"Mr. Smith" booked a table for one at {branch} and asked what water you use. Everyone knows. Prepare, or trust your team?' },
    { title: 'A critic is coming to {branch}', body: 'He once made a chef cry with a comma. A day of extra practice would help. So would normality.' },
  ],
  'fake-reviews': [
    { title: 'Odd reviews at {branch}', body: 'Three one-star reviews in one night, all with the same spelling of "tecnically". Somebody is playing dirty. Read the clues before you report.' },
    { title: 'Somebody does not like {branch}', body: 'A sudden pile of angry reviews about things you do not sell. Real complaints may be mixed in. Check each one.' },
  ],
  'inspection-failed': [
    { title: '{branch} failed its inspection', body: 'The inspector used the word "ecosystem" about the sink. Closed for one week.' },
    { title: 'Closed by the inspector: {branch}', body: 'She wrote for a very long time and did not take the free drink. The door stays shut for a week.' },
  ],
  'inspection-passed': [
    { title: '{branch} passed its inspection', body: 'The inspector ran a finger along the shelf, looked at it, and seemed almost disappointed.' },
    { title: 'Clean bill of health for {branch}', body: 'The fridge was cold, the floor was clean and the certificate is already on the wall, slightly crooked.' },
  ],
  'rival-opens': [
    { title: '{rival} opens next to {branch}', body: 'Beige walls, beige cups, a robot voice that says "enjoy your beverage". It is close and it is cheap. Loyalty cards would keep your regulars.' },
    { title: 'New neighbour at {branch}: {rival}', body: 'They gave away four hundred free drinks on Monday. Some of those people used to be yours.' },
  ],
  'rival-price-cut': [
    { title: '{rival} cuts prices near {branch}', body: 'Two drinks for the price of a bus ticket. It tastes like the bus ticket. People are still going. Vouchers would hold the line.' },
    { title: 'A price war near {branch}', body: 'There is a man outside in a bean costume shouting "HALF OFF". He is very good at it.' },
  ],
  'review-dispute': [
    { title: 'An unhappy email about {branch}', body: 'Subject line: "Disappointed (part 3)". They want RM{amount} for the visit and the dry cleaning. They have attached a photo of the trousers.' },
    { title: 'A customer of {branch} wants to talk', body: 'Two pages, single-spaced, and honestly some of it is fair. RM{amount} would settle it. Silence would not.' },
  ],
};
