import type { BusinessState } from '../../../contract';
import { DISTRICTS, EMPIRE, HELP, MONEY, PERK, PERKS } from '../../../data';
import { averageSkill, canHelpBranch, helpCost, branchCost, branchesIn, branchId, canBuySite, districtMultiplier, findBranch, nextMilestone } from '../../../selectors';
import { districtArt, effectChip, glyph, houseMark } from '../art';
import { h, type Html, on } from '../html';
import { bestSite, expectedSiteProfit, money, nextFreeSites, percent, signed } from '../model';
import { button, confirmButton, fact, health, segmented } from '../parts';
import type { ViewContext } from '../uiState';

const STATUS = { locked: 'Locked', available: 'New district', pending: 'Opening due', open: '' } as const;
export function cityView({ state, ui }: ViewContext): Html {
  const b = state.business, picked = ui.site ?? bestSite(b), milestone = nextMilestone(b.branches.length), locked = DISTRICTS.filter((d) => b.districts[d.id - 1].status === 'locked');
  return h`<div class="o-atlas panel">
    <div class="o-goal"><h3><span class="num">${b.branches.length}</span> of ${EMPIRE.goal} cafes</h3><span class="o-track"><u style="width:${b.branches.length}%"></u></span>${milestone ? h`<span data-tip="Next milestone">${effectChip('star', `Party at ${milestone}`)}</span>` : ''}</div>
    <div class="o-grid" role="group" aria-label="City sites">${DISTRICTS.filter((d) => b.districts[d.id - 1].status !== 'locked').map((d) => {
      const status = b.districts[d.id - 1].status, owned = branchesIn(b, d.id);
      return h`<div class="o-grid-row ${status}">${districtArt(d.id, 3, owned.length, status === 'locked')}<div><b>${d.name}</b><small>${status === 'open' ? `${money(branchCost(d.id))}` : STATUS[status]}</small>${owned.length >= PERK.minCafes ? h`<span class="o-perks" data-testid="perks-${d.id}" data-have="${b.districts[d.id - 1].perks ?? 0}" data-tip="${PERKS.map((p, i) => `${p.name}${i < (b.districts[d.id - 1].perks ?? 0) ? ' ✓' : ''}`).join(', ')}">${PERKS.map((_, i) => h`<i class="${i < (b.districts[d.id - 1].perks ?? 0) ? 'on' : ''}"></i>`)}</span>` : ''}</div>
      <div class="o-sites">${Array.from({ length: EMPIRE.sitesPerDistrict }, (_, site) => {
        const x = findBranch(b, branchId(d.id, site)), selected = picked.district === d.id && picked.site === site;
        const label = `${d.name} ${site + 1}: ${x ? (x.status === 'pending' ? 'waiting for its grand opening' : x.status === 'closed' ? 'closed' : x.healthReason) : status === 'locked' ? 'locked' : `for sale, ${money(branchCost(d.id))}`}`;
        return h`<button type="button" class="o-site ${x ? (x.status === 'open' ? x.health : 'off') : ''} ${x?.id === b.homeBranchId ? 'home' : ''}" data-testid="site-${d.id}-${site}" aria-label="${label}" data-tip="${label}" aria-pressed="${selected ? 'true' : 'false'}" ${on({ type: 'ui/site', district: d.id, site })}>${houseMark}</button>`;
      })}</div><span class="num o-grid-sum">${owned.length ? signed(owned.reduce((s, x) => s + x.lastProfit, 0)) : ''}</span></div>`;
    })}</div>
    ${locked.length ? h`<div class="o-locked" data-tip="Fill the open district to unlock the next one">${glyph('lock')}${locked.map((d) => h`<span aria-label="${d.name}, locked">${districtArt(d.id, 2, 0, true)}</span>`)}</div>` : ''}</div>
    ${findBranch(b, branchId(picked.district, picked.site)) ? ownedCard(b, ui.confirm, picked.district, picked.site, state.phase === 'shift') : siteCard(b, ui.buyCount, picked.district, picked.site)}`;
}
function siteCard(b: BusinessState, wanted: number, district: number, site: number): Html {
  const d = DISTRICTS[district - 1], cost = branchCost(district), multiplier = districtMultiplier(district), check = canBuySite(b, district, site);
  const first = b.districts[district - 1].status === 'available', profit = expectedSiteProfit(b, district, 3), start = first && b.till ? -Math.round((MONEY.rent + MONEY.overheads * 0.25) * multiplier) : expectedSiteProfit(b, district, 0);
  const most = first ? 1 : Math.min(nextFreeSites(b, district, site, 10).length, Math.floor(b.cash / cost));
  const amount = Math.max(1, Math.min(wanted, most)), sites = nextFreeSites(b, district, site, amount);
  const reason = check.ok ? '' : b.cash < cost && check.reason.startsWith('Not enough cash') ? `Not enough cash. You need ${money(cost - b.cash)} more.` : check.reason;
  const terms = first ? `Grand opening: your barista opens the first cafe here. ${percent(EMPIRE.grandOpeningQuality)} quality unlocks the other nine sites. They try again each week until it works` : `Prices and costs run at ${multiplier}×`;
  return h`<div class="o-card o-site-card o-deed panel" data-key="buy-${district}-${site}"><header><i class="o-stamp">For sale</i><h3 data-tip="${d.blurb}">${d.name} ${site + 1}</h3>${first ? h`<span data-tip="${terms}">${effectChip('star', `Grand opening ≥ ${percent(EMPIRE.grandOpeningQuality)}`)}</span>` : h`<span data-tip="Prices and costs here, against ${DISTRICTS[0].name}">${effectChip('coin', `Prices ${multiplier}×`)}</span>`}</header>
    <div class="o-factbar">${fact('house', 'Rent per week', `${money(MONEY.rent * multiplier)}/wk`)}${fact('chart', first && b.till ? 'It gets ready this week and opens next week' : 'Likely profit: first week, then every week from the third', h`<small>${start < profit * 0.9 ? h`${signed(start)} →` : ''}</small> ${signed(profit)}/wk`, profit < 0 ? 'bad' : 'good')}${fact('clock', 'Pays back in', profit > 0 ? `${Math.ceil(cost / profit)} wk` : 'Never')}</div>
    <div class="o-row">${button(h`${amount > 1 ? `Buy ${amount}` : 'Buy'} <span class="num">${money(cost * amount)}</span>`, amount > 1 ? { type: 'ui/batch', actions: sites.map((s) => ({ type: 'office/buyBranch', ...s })) } : { type: 'office/buyBranch', district, site }, { kind: 'primary', id: 'buy-site', disabled: !check.ok })}
    ${check.ok && most > 1 ? segmented('How many', [...new Set([1, 2, 5, most].filter((n) => n <= most))].sort((x, y) => x - y).map((n) => ({ label: n === most && n > 2 ? `Max ${n}` : String(n), active: amount === n, command: { type: 'ui/buyCount', count: n } }))) : ''}</div>
    <p class="o-bad" data-testid="site-reason">${reason}</p></div>`;
}
function ownedCard(b: BusinessState, armed: string | null, district: number, site: number, inShift: boolean): Html {
  const x = findBranch(b, branchId(district, site))!, home = x.id === b.homeBranchId;
  const report = b.reports.at(-1)?.branches.find((r) => r.branchId === x.id), next = nextFreeSites(b, district, site, 1)[0];
  const story = `${x.status === 'pending' ? `Grand opening this week. It takes ${percent(EMPIRE.grandOpeningQuality)} quality to open the district.` : x.status === 'closed' ? `${x.closedReason ?? 'Closed.'}${x.closedUntilWeek ? ` Opens again in week ${x.closedUntilWeek}.` : ''}` : x.healthReason}${x.rivalNearby ? ` ${b.rival?.name ?? 'A rival'} trades nearby.` : ''}${report?.biggestChange ? ` ${report.biggestChange.text}` : ''}`;
  const help = canHelpBranch(b, x), trouble = x.status === 'open' && x.health !== 'green' && b.week - x.openedWeek >= 3;
  return h`<div class="o-card o-site-card o-deed panel" data-key="own-${x.id}"><header><h3>${x.name}</h3>${health(x)}</header>
    ${x.status !== 'open' || x.health !== 'green' ? h`<p>${story}</p>` : ''}
    <div class="o-factbar">${x.openedWeek >= b.week ? fact('chart', 'First numbers when this week closes', 'New') : fact('chart', 'Profit last week', signed(x.lastProfit), x.lastProfit < 0 ? 'bad' : 'good')}${fact('star', 'Rating', x.rating.toFixed(1))}${fact('cup', 'Drink quality', percent(x.drinkQuality))}${fact('skill', 'Staff skill', percent(averageSkill(x)))}${fact('clean', 'Clean', percent(x.cleanliness))}</div>
    <div class="o-row">${trouble ? h`<span data-tip="${help.ok ? 'Fills gaps, trains and cheers up the team, cleans. +0.2 stars' : help.ok === false ? help.reason : ''}">${button(h`Send help <span class="num">${money(helpCost(x))}</span>`, { type: 'office/helpBranch', branchId: x.id }, { small: true, id: 'help-branch', disabled: !help.ok })}</span>${effectChip('star', `+${HELP.stars}`, 'good')}${effectChip('smile', `+${Math.round(HELP.morale * 100)}`, 'good')}` : ''}${home ? h`<span class="o-owned">On screen</span>` : x.status === 'open' && !b.branches.some((y) => y.status === 'pending') ? button(inShift ? 'Move here next week' : 'Move here', { type: 'office/chooseBranch', branchId: x.id }, { small: true, id: 'visit-branch', title: 'Your head barista and the furniture move here. The cafe they leave will earn less' }) : ''}
    ${next && b.districts[district - 1].status === 'open' ? button('Next site', { type: 'ui/site', ...next }, { small: true }) : ''}
    ${b.branches.length > 1 ? confirmButton(armed, `sell-${x.id}`, 'Sell', `Sell for about ${money(x.cost * MONEY.forcedSaleShare)}?`, { type: 'office/sellBranch', branchId: x.id }, { small: true, kind: 'ghost' }) : ''}</div></div>`;
}
