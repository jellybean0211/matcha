import type { UpgradeId } from '../../../contract';
import { UPGRADES, UPGRADE_IDS } from '../../../data';
import { FURNITURE, FURNITURE_KINDS } from '../../../floor';
import { canBuyUpgrade } from '../../../selectors';
import { effectChip, upgradeArt } from '../art';
import { h, type Html } from '../html';
import { priceButton, section, tile } from '../parts';
import type { ViewContext } from '../uiState';
import { furnitureTile, roomPanel, sellButton } from './catalogue';

const EFFECTS: Record<UpgradeId, Html> = {
  whisk: effectChip('speed', 'Faster', 'good'), sieve: effectChip('star', 'Better', 'good'), gooseneck: effectChip('star', 'Better', 'good'), insulated: effectChip('speed', 'Faster', 'good'),
  'second-tray': effectChip('speed', '2 at once', 'good'), terrace: effectChip('smile', 'Patient', 'good'), neon: effectChip('guest', '+1 guest', 'good'),
};
export function equipmentView(view: ViewContext): Html {
  const { state, ui } = view, b = state.business;
  return h`${roomPanel(view)}
    ${section('Tables', h`<div class="o-tiles two">${FURNITURE_KINDS.filter((k) => FURNITURE[k].group === 'seating').map((k) => furnitureTile(b, k, ui.confirm))}</div>`)}
    ${section('Tools', h`<div class="o-tiles two">${UPGRADE_IDS.map((id) => {
      const u = UPGRADES[id], owned = b.upgrades.includes(id);
      return tile({ id, name: u.name, detail: `${u.effect}. Changes count from next week`, art: upgradeArt(id), chips: EFFECTS[id], state: owned ? 'owned' : undefined,
        end: h`<div class="o-deal">${owned ? sellButton(ui.confirm, `sell-upgrade-${id}`, u.cost, { type: 'office/sellUpgrade', upgrade: id }) : priceButton(u.cost, b.cash, { type: 'office/buyUpgrade', upgrade: id }, { id: `buy-upgrade-${id}`, disabled: !canBuyUpgrade(b, id).ok })}</div>` });
    })}</div>`)}`;
}
