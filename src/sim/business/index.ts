import type { BusinessSim } from '../../contract';
import { createBusinessState } from './factory';
import { finishShift } from './finish';
import { act } from './office';
import { prepareShift } from './prepare';

export const businessSim: BusinessSim = { createInitialState: createBusinessState, act, prepareShift, finishShift };
