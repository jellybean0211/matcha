import type { BusinessState } from '../../../contract';
import { DISTRICTS, EMPIRE, MONEY } from '../../../data';
import { averageSkill, branchCost, branchesIn, branchId, canBuySite, districtMultiplier, findBranch, nextMilestone } from '../../../selectors';
import { h, type Html, on } from '../html';
import { bestSite, count, expectedSiteProfit, money, nextFreeSites, percent, signed } from '../model';
import { button, confirmButton, health, segmented } from '../parts';
import type { ViewContext } from '../uiState';

const STATUS = { locked: 'Locked', available: 'Open the first', pending: 'Grand opening due', open: '' } as const;
export function cityView({ state, ui }: ViewContext): Html {
  const b = state.business, picked = ui.site ?? bestSite(b), milestone = nextMilestone(b.branches.length);
  return h`
    <div class="o-goal"><h3><span class="num">${b.branches.length}</span> of ${EMPIRE.goal} cafes</h3><span class="o-track"><u style="width:${b.branches.length}%"></u></span>${milestone ? h`<p>Next milestone at ${milestone}</p>` : ''}</div>
    <div class="o-grid" role="group" aria-label="City sites">${DISTRICTS.map((d) => {
      const status = b.districts[d.id - 1].status, owned = branchesIn(b, d.id);
      return h`<div class="o-grid-row ${status}"><div><b>${d.name}</b><small>${status === 'open' ? `${money(branchCost(d.id))} a site` : STATUS[status]}</small></div>
      <div class="o-sites">${Array.from({ length: EMPIRE.sitesPerDistrict }, (_, site) => {
        const x = findBranch(b, branchId(d.id, site)), selected = picked.district === d.id && picked.site === site;
        const label = `${d.name} ${site + 1}: ${x ? (x.status === 'pending' ? 'waiting for its grand opening' : x.status === 'closed' ? 'closed' : x.healthReason) : status === 'locked' ? 'locked' : `for sale, ${money(branchCost(d.id))}`}`;
        return h`<button type="button" class="o-site ${x ? (x.status === 'open' ? x.health : 'off') : ''} ${x?.id === b.homeBranchId ? 'home' : ''}" data-testid="site-${d.id}-${site}" aria-label="${label}" data-tip="${label}" aria-pressed="${selected ? 'true' : 'false'}" ${on({ type: 'ui/site', district: d.id, site })}></button>`;
      })}</div><span class="num o-grid-sum">${owned.length ? signed(owned.reduce((s, x) => s + x.lastProfit, 0)) : ''}</span></div>`;
    })}</div>
    <p class="o-legend"><i class="o-site green"></i>Healthy<i class="o-site amber"></i>Problem<i class="o-site red"></i>Losing money<i class="o-site"></i>For sale<i class="o-site off"></i>Closed</p>
    ${findBranch(b, branchId(picked.district, picked.site)) ? ownedCard(b, ui.confirm, picked.district, picked.site) : siteCard(b, ui.buyCount, picked.district, picked.site)}`;
}
function siteCard(b: BusinessState, wanted: number, district: number, site: number): Html {
  const d = DISTRICTS[district - 1], cost = branchCost(district), multiplier = districtMultiplier(district), check = canBuySite(b, district, site);
  const first = b.districts[district - 1].status === 'available', profit = expectedSiteProfit(b, district);
  const most = first ? 1 : Math.min(nextFreeSites(b, district, site, 10).length, Math.floor(b.cash / cost));
  const amount = Math.max(1, Math.min(wanted, most)), sites = nextFreeSites(b, district, site, amount);
  const reason = check.ok ? '' : b.cash < cost && check.reason.startsWith('Not enough cash') ? `Not enough cash. You need ${money(cost - b.cash)} more.` : check.reason;
  return h`<div class="o-card o-site-card" data-key="buy-${district}-${site}"><header><h3>${d.name} ${site + 1}</h3><span class="muted">${d.blurb}</span></header>
    <dl class="o-facts-row"><div><dt>Cost</dt><dd class="num">${money(cost)}</dd></div><div><dt>Rent per week</dt><dd class="num">${money(MONEY.rent * multiplier)}</dd></div><div><dt>Likely profit per week</dt><dd class="num">${signed(profit)}</dd></div><div><dt>Pays back in</dt><dd class="num">${profit > 0 ? `${count(Math.ceil(cost / profit), 'week')}` : 'Never'}</dd></div></dl>
    <p>${first ? `Grand opening: your barista opens the first cafe here. ${percent(EMPIRE.grandOpeningQuality)} quality unlocks the other nine sites. They try again each week until it works.` : `Prices and costs run at ${multiplier}×. Demand starts at 80% and reaches full in week 3.`}</p>
    <div class="o-row">${button(h`${amount > 1 ? `Buy ${amount} sites` : 'Buy this site'} <span class="num">${money(cost * amount)}</span>`, amount > 1 ? { type: 'ui/batch', actions: sites.map((s) => ({ type: 'office/buyBranch', ...s })) } : { type: 'office/buyBranch', district, site }, { kind: 'primary', id: 'buy-site', disabled: !check.ok })}
    ${check.ok && most > 1 ? segmented('How many', [...new Set([1, 2, 5, most].filter((n) => n <= most))].sort((x, y) => x - y).map((n) => ({ label: n === most && n > 2 ? `Max ${n}` : String(n), active: amount === n, command: { type: 'ui/buyCount', count: n } }))) : ''}</div>
    <p class="o-bad" data-testid="site-reason">${reason}</p></div>`;
}
function ownedCard(b: BusinessState, armed: string | null, district: number, site: number): Html {
  const x = findBranch(b, branchId(district, site))!, home = x.id === b.homeBranchId;
  const report = b.reports.at(-1)?.branches.find((r) => r.branchId === x.id), next = nextFreeSites(b, district, site, 1)[0];
  return h`<div class="o-card o-site-card" data-key="own-${x.id}"><header><h3>${x.name}</h3>${health(x)}</header>
    <p>${x.status === 'pending' ? `Grand opening this week. It takes ${percent(EMPIRE.grandOpeningQuality)} quality to open the district.` : x.status === 'closed' ? `${x.closedReason ?? 'Closed.'}${x.closedUntilWeek ? ` Opens again in week ${x.closedUntilWeek}.` : ''}` : x.healthReason}${x.rivalNearby ? ` ${b.rival?.name ?? 'A rival'} trades nearby.` : ''}${report?.biggestChange ? ` ${report.biggestChange.text}` : ''}</p>
    <dl class="o-facts-row"><div><dt>Profit last week</dt><dd class="num">${signed(x.lastProfit)}</dd></div><div><dt>Rating</dt><dd class="num">${x.rating.toFixed(1)}</dd></div><div><dt>Drinks</dt><dd class="num">${percent(x.drinkQuality)}</dd></div><div><dt>Staff skill</dt><dd class="num">${percent(averageSkill(x))}</dd></div><div><dt>Clean</dt><dd class="num">${percent(x.cleanliness)}</dd></div></dl>
    <div class="o-row">${home ? h`<span class="o-owned">On screen</span>` : ''}
    ${next && b.districts[district - 1].status === 'open' ? button('Next free site', { type: 'ui/site', ...next }, { small: true }) : ''}
    ${b.branches.length > 1 ? confirmButton(armed, `sell-${x.id}`, 'Sell', `Sell for about ${money(x.cost * MONEY.forcedSaleShare)}?`, { type: 'office/sellBranch', branchId: x.id }, { small: true, kind: 'ghost' }) : ''}</div></div>`;
}
