import type { Branch, BusinessState } from '../../../contract';
import { DISTRICTS, EMPIRE, HELP, MONEY, PERK, PERKS } from '../../../data';
import { averageSkill, canHelpBranch, helpCost, branchCost, branchesIn, branchId, canBuySite, districtMultiplier, findBranch, homeBranch, priceMultiplier } from '../../../selectors';
import { districtArt, effectChip, glyph, houseMark } from '../art';
import { h, type Html, on } from '../html';
import { bestSite, expectedSiteProfit, lossWithoutBarista, money, nextFreeSites, percent, profitWithBarista, signed } from '../model';
import { button, confirmButton, fact, health, segmented } from '../parts';
import type { ViewContext } from '../uiState';

/** The first click names what the old cafe loses, the second one goes. */
function moveButton(b: BusinessState, to: Branch, armed: string | null, inShift: boolean): Html {
  const from = homeBranch(b), loss = lossWithoutBarista(b, to), gain = Math.max(0, profitWithBarista(b, to.district) - Math.max(0, to.lastProfit)), key = `move-${to.id}`;
  const go = { type: 'office/chooseBranch', branchId: to.id } as const;
  const sure = `Send? Here +${money(gain)}${loss ? `, ${from.name} −${money(loss)}. Together ${signed(gain - loss)}/wk` : ' a week'}`;
  return h`<span data-tip="Your head barista and your furniture go there, and you see this cafe instead">${confirmButton(armed, key, inShift ? 'Send barista next week' : 'Send barista here', sure, go, { small: true, id: 'visit-branch', kind: 'gold' })}</span>`;
}
/** The city itself is the menu: a signpost over each district with its ten plots, and the deed of the chosen plot. */
export function cityView({ state, ui }: ViewContext): Html {
  const b = state.business, picked = ui.site ?? bestSite(b);
  return h`<div class="o-signs" role="group" aria-label="City sites">${DISTRICTS.map((d) => signpost(b, d, picked))}</div>${trouble(b, picked)}
    ${findBranch(b, branchId(picked.district, picked.site)) ? ownedCard(b, ui.confirm, picked.district, picked.site, state.phase === 'shift') : siteCard(b, ui.buyCount, picked.district, picked.site)}`;
}
/** All struggling cafes at once: walk through them, or pay for help everywhere. */
function trouble(b: BusinessState, picked: { district: number; site: number }): Html | '' {
  const bad = b.branches.filter((x) => x.status === 'open' && x.health !== 'green'), help = bad.filter((x) => x.helpedWeek !== b.week && b.week - x.openedWeek >= 3), cost = help.reduce((s, x) => s + helpCost(x), 0);
  if (bad.length < 2) return '';
  const next = bad[(bad.findIndex((x) => x.district === picked.district && x.site === picked.site) + 1) % bad.length];
  return h`<div class="o-trouble panel" data-testid="trouble">${glyph('frown')}<b>${bad.length} cafes need you</b>${button('Next', { type: 'ui/site', district: next.district, site: next.site }, { small: true, kind: 'blue', id: 'next-problem' })}${help.length ? h`<span data-tip="${cost > b.cash ? `${money(cost - b.cash)} more needed` : 'Fills gaps, trains and cheers up every team, cleans'}">${button(h`Help all <span class="num">${money(cost)}</span>`, { type: 'ui/batch', actions: help.map((x) => ({ type: 'office/helpBranch', branchId: x.id })) }, { small: true, kind: 'primary', id: 'help-all', disabled: cost > b.cash })}</span>` : ''}</div>`;
}
function signpost(b: BusinessState, d: (typeof DISTRICTS)[number], picked: { district: number; site: number }): Html {
  const { status, perks = 0 } = b.districts[d.id - 1], owned = branchesIn(b, d.id), open = status !== 'locked';
  if (!open) return h`<button type="button" class="o-signpost locked" data-district="${d.id}" data-key="sign-${d.id}" data-tip="Own all of ${DISTRICTS[d.id - 2].name} first" ${on({ type: 'ui/site', district: d.id, site: 0 })}><b>${glyph('lock')}${d.name}</b></button>`;
  const line = status === 'available' ? h`<small class="o-new">New! ${money(branchCost(d.id))}</small>` : status === 'pending' ? h`<small class="o-new">Opening due</small>` : owned.length < EMPIRE.sitesPerDistrict ? h`<small class="num">${money(branchCost(d.id))} each</small>` : h`<small class="o-full">${glyph('check')} All yours</small>`;
  return h`<div class="o-signpost ${status} ${owned.length === EMPIRE.sitesPerDistrict && picked.district !== d.id ? 'full' : ''}" data-district="${d.id}" data-key="sign-${d.id}"><button type="button" class="o-signname" data-testid="sign-${d.id}" ${on({ type: 'ui/site', ...(nextFreeSites(b, d.id, 0, 1)[0] ?? { district: d.id, site: 0 }) })}><b>${d.name}</b>${line}</button>
    <div class="o-sites">${Array.from({ length: EMPIRE.sitesPerDistrict }, (_, site) => {
      const x = findBranch(b, branchId(d.id, site)), selected = picked.district === d.id && picked.site === site;
      const label = `${d.name} ${site + 1}: ${x ? (x.status === 'pending' ? 'waiting for its grand opening' : x.status === 'closed' ? 'closed' : x.healthReason) : `for sale, ${money(branchCost(d.id))}`}`;
      return h`<button type="button" class="o-site ${x ? (x.status === 'open' ? x.health : 'off') : ''} ${x?.id === b.homeBranchId ? 'home' : ''}" data-testid="site-${d.id}-${site}" aria-label="${label}" data-tip="${label}" aria-pressed="${selected ? 'true' : 'false'}" ${on({ type: 'ui/site', district: d.id, site })}>${houseMark}</button>`;
    })}</div>${owned.length >= PERK.minCafes ? h`<span class="o-perks" data-testid="perks-${d.id}" data-have="${perks}" data-tip="${PERKS.map((p, i) => `${p.name}${i < perks ? ' ✓' : ''}`).join(', ')}">${PERKS.map((_, i) => h`<i class="${i < perks ? 'on' : ''}"></i>`)}</span>` : ''}</div>`;
}
function siteCard(b: BusinessState, wanted: number, district: number, site: number): Html {
  const d = DISTRICTS[district - 1], cost = branchCost(district), multiplier = districtMultiplier(district), check = canBuySite(b, district, site);
  const first = b.districts[district - 1].status === 'available', profit = expectedSiteProfit(b, district, 3), start = first && b.till ? -Math.round((MONEY.rent + MONEY.overheads * 0.25) * multiplier) : expectedSiteProfit(b, district, 0);
  const most = first ? 1 : Math.min(nextFreeSites(b, district, site, 10).length, Math.floor(b.cash / cost));
  const amount = Math.max(1, Math.min(wanted, most)), sites = nextFreeSites(b, district, site, amount);
  const reason = check.ok ? '' : b.cash < cost && check.reason.startsWith('Not enough cash') ? `Not enough cash. You need ${money(cost - b.cash)} more.` : check.reason;
  const terms = `Grand opening: your barista opens the first cafe here. ${percent(EMPIRE.grandOpeningQuality)} quality unlocks the other nine sites. They try again each week until it works`;
  return h`<div class="o-card o-site-card o-deed panel" data-key="buy-${district}-${site}"><div class="o-deed-art">${districtArt(district, 5, branchesIn(b, district).length)}</div><header><i class="o-stamp">${b.districts[district - 1].status === 'locked' ? 'Locked' : 'For sale'}</i><h3 data-tip="${d.blurb}">${d.name} ${site + 1}</h3>${first ? h`<span data-tip="${terms}">${effectChip('star', `Grand opening ≥ ${percent(EMPIRE.grandOpeningQuality)}`)}</span>` : h`<span data-tip="Guests here pay ${priceMultiplier(district)}× the prices of ${DISTRICTS[0].name}. Rent and wages are ${multiplier}×">${effectChip('coin', `Prices ${priceMultiplier(district)}×`)}</span>`}</header>
    <div class="o-factbar">${fact('house', 'Rent per week', `${money(MONEY.rent * multiplier)}/wk`)}${fact('chart', first && b.till ? 'It gets ready this week and opens next week' : 'Likely profit after tax: first week, then every week from the third', h`<small>${start < profit * 0.9 ? h`${signed(start)} at first,` : ''}</small> ${signed(profit)}/wk`, profit < 0 ? 'bad' : 'good')}${fact('clock', 'Pays its price back in', h`<small>Paid back in</small> <span data-testid="site-payback">${profit > 0 ? `${Math.ceil(cost / profit)} wk` : 'Never'}</span>`)}</div>
    ${b.branches.length < 5 ? h`<p class="o-hint-line">${glyph('skill')} The team runs it. With your head barista there: about ${signed(profitWithBarista(b, district))}/wk</p>` : ''}
    ${first ? h`<p class="o-hint-line">${glyph('skill')} Your head barista leaves ${homeBranch(b).name} to open it</p>` : ''}
    <div class="o-row">${button(h`${amount > 1 ? `Buy ${amount}` : 'Buy'} <span class="num">${money(cost * amount)}</span>`, amount > 1 ? { type: 'ui/batch', actions: sites.map((s) => ({ type: 'office/buyBranch', ...s })) } : { type: 'office/buyBranch', district, site }, { kind: 'primary', id: 'buy-site', disabled: !check.ok })}
    ${check.ok && most > 1 ? segmented('How many', [...new Set([1, 2, 5, most].filter((n) => n <= most))].sort((x, y) => x - y).map((n) => ({ label: n === most && n > 2 ? `Max ${n}` : String(n), active: amount === n, command: { type: 'ui/buyCount', count: n } }))) : ''}</div>
    <p class="o-bad" data-testid="site-reason">${reason}</p></div>`;
}
function ownedCard(b: BusinessState, armed: string | null, district: number, site: number, inShift: boolean): Html {
  const x = findBranch(b, branchId(district, site))!, home = x.id === b.homeBranchId;
  const report = b.reports.at(-1)?.branches.find((r) => r.branchId === x.id), next = nextFreeSites(b, district, site, 1)[0];
  const story = `${x.status === 'pending' ? `Grand opening this week. It takes ${percent(EMPIRE.grandOpeningQuality)} quality to open the district.` : x.status === 'closed' ? `${x.closedReason ?? 'Closed.'}${x.closedUntilWeek ? ` Opens again in week ${x.closedUntilWeek}.` : ''}` : x.healthReason}${x.rivalNearby ? ` ${b.rival?.name ?? 'A rival'} trades nearby.` : ''}${report?.biggestChange ? ` ${report.biggestChange.text}` : ''}`;
  const help = canHelpBranch(b, x), trouble = x.status === 'open' && x.health !== 'green' && b.week - x.openedWeek >= 3;
  return h`<div class="o-card o-site-card o-deed panel" data-key="own-${x.id}"><div class="o-deed-art">${districtArt(district, 5, 5)}</div><header><h3>${x.name}</h3>${health(x)}</header>
    ${x.status !== 'open' || x.health !== 'green' ? h`<p>${story}</p>` : ''}
    <div class="o-factbar">${x.openedWeek >= b.week ? fact('chart', 'First numbers when this week closes', 'New') : fact('chart', 'Profit last week', signed(x.lastProfit), x.lastProfit < 0 ? 'bad' : 'good')}${fact('star', 'Rating', x.rating.toFixed(1))}${fact('cup', 'Drink quality', h`<small>Drinks</small> ${percent(x.drinkQuality)}`)}${fact('skill', 'Staff skill', h`<small>Team</small> ${percent(averageSkill(x))}`)}${fact('clean', 'Clean', h`<small>Clean</small> ${percent(x.cleanliness)}`)}</div>
    <div class="o-row">${trouble ? h`<span data-tip="${help.ok ? 'Fills gaps, trains and cheers up the team, cleans. +0.2 stars' : help.ok === false ? help.reason : ''}">${button(h`Send help <span class="num">${money(helpCost(x))}</span>`, { type: 'office/helpBranch', branchId: x.id }, { small: true, id: 'help-branch', disabled: !help.ok })}</span>${effectChip('star', `+${HELP.stars}`, 'good')}${effectChip('smile', `+${Math.round(HELP.morale * 100)}`, 'good')}` : ''}${home ? h`<span class="o-owned">On screen</span>${b.nextHomeId ? button('Keep barista here', { type: 'office/chooseBranch', branchId: x.id }, { small: true, id: 'keep-barista' }) : ''}` : b.nextHomeId === x.id ? h`<span class="o-owned" data-testid="barista-next">Barista comes next week</span>` : x.status === 'open' ? b.branches.some((y) => y.status === 'pending') ? h`<span data-tip="Your head barista is needed at the grand opening">${button('Barista is busy', { type: 'ui/close' }, { small: true, disabled: true })}<small>Free after the grand opening</small></span>` : moveButton(b, x, armed, inShift) : ''}</div><div class="o-row">
    ${next && b.districts[district - 1].status === 'open' ? button('Next site', { type: 'ui/site', ...next }, { small: true }) : ''}
   </div><div class="o-row o-far">${b.branches.length > 1 ? confirmButton(armed, `sell-${x.id}`, 'Sell', `Sell for about ${money(x.cost * MONEY.forcedSaleShare)}?`, { type: 'office/sellBranch', branchId: x.id }, { small: true, kind: 'plain' }) : ''}</div></div>`;
}
