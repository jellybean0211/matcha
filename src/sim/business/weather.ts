import type { BusinessState, Season, WeatherKind } from '../../contract';
import { pickWeighted } from '../../rng';
import { seasonOf } from '../../selectors';
import { roll } from './dice';
import { TUNING } from './tuning';

const ODDS: Record<Season, Partial<Record<WeatherKind, number>>> = {
  bloom: { clear: 4, cloudy: 3, rain: 3 }, dry: { clear: 5, cloudy: 2, rain: 1, heatwave: 2 },
  rainy: { clear: 3, cloudy: 4, rain: 4 }, monsoon: { clear: 3, cloudy: 3, rain: 2, storm: 2.5 },
};
export const drawWeather = (b: BusinessState, week: number): WeatherKind => pickWeighted(ODDS[seasonOf(week)], roll(b)) ?? 'clear';
/** Call after the week has advanced. */
export function turnWeather(b: BusinessState): void {
  const promised = b.forecast in ODDS[seasonOf(b.week)];
  b.weather = promised && roll(b) < TUNING.forecastRight ? b.forecast : drawWeather(b, b.week);
  b.forecast = drawWeather(b, b.week + 1);
}
