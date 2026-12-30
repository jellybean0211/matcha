/** Things that stand in the room, as sold in the shop. */
import type { BusinessState, FurnitureKind } from '../../../contract';
import { ROOM } from '../../../data';
import { ambienceOf, DECOR, FURNITURE, layoutProblem, seatsOf } from '../../../floor';
import { effectChip, furnitureArt } from '../art';
import { without } from '../decor';
import { h, type Html } from '../html';
import { count, money } from '../model';
import { confirmButton, fact, priceButton, tile } from '../parts';
import type { Command, ViewContext } from '../uiState';

/** The first click says what is lost, the second one sells. */
export function sellButton(armed: string | null, id: string, cost: number, command: Command, problem: string | null = null): Html {
  const back = cost * DECOR.resale;
  return h`<span data-tip="${problem ?? `You get ${money(back)} of ${money(cost)} back`}">${confirmButton(armed, id, h`Sell <small class="num">+${money(back)}</small>`, `Sell, lose ${money(cost - back)}?`, command, { small: true, id, disabled: !!problem })}</span>`;
}
export function furnitureTile(b: BusinessState, kind: FurnitureKind, armed: string | null): Html {
  const f = FURNITURE[kind], mine = b.layout.items.filter((i) => i.kind === kind).reverse(), spare = mine.find((i) => !layoutProblem(without(b.layout, i.id)));
  return tile({ id: kind, name: f.name, art: furnitureArt(kind), detail: `${f.seats.length ? `${count(f.seats.length, 'seat')}, ` : ''}+${f.ambience} ambience, takes ${f.w} × ${f.d} tiles. You have ${mine.length}`,
    chips: h`${effectChip('guest', `+${Math.max(1, Math.round((f.seats.length * ROOM.perSeat + (f.ambience * ROOM.ambience) / DECOR.maxAmbience) * 100))}%`, 'good')}${mine.length ? h`<span class="o-count num">×${mine.length}</span>` : ''}`,
    end: h`<div class="o-deal">${armed === `sell-${kind}` ? '' : priceButton(f.cost, b.cash, { type: 'ui/buyPiece', kind }, { id: `furniture-${kind}`, disabled: f.cost > b.cash })}${mine.length ? sellButton(armed, `sell-${kind}`, f.cost, { type: 'office/sellItem', itemId: (spare ?? mine[0]).id }, spare ? null : layoutProblem(without(b.layout, mine[0].id))) : ''}</div>` });
}
/** Seats and ambience of the room. */
export function roomPanel({ state }: ViewContext): Html {
  const b = state.business, seats = seatsOf(b.layout).length, ambience = ambienceOf(b.layout), full = ambience / DECOR.maxAmbience;
  return h`<div class="o-hand" data-testid="decorate-status"><div class="o-factbar">${fact('chair', 'Seats', h`<span data-testid="seats">${seats}</span>`)}${fact('leaf', `Ambience, out of ${DECOR.maxAmbience}. Guests wait ${(full * DECOR.patienceBonus * 100).toFixed(1)}% longer and rate you ${(full * DECOR.ratingBonus).toFixed(2)} stars higher`, h`<span data-testid="ambience">${ambience}<small>/${DECOR.maxAmbience}</small></span>`)}</div></div>`;
}
