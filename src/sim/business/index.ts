import type { BusinessSim } from '../../contract';
import { createBusinessState } from './factory';
import { finishShift } from './finish';
import { act } from './office';
import { prepareShift } from './prepare';
import { closeTill, openTill, runTill } from './till';

export const businessSim: BusinessSim = { createInitialState: createBusinessState, act, prepareShift, openTill, runTill, closeTill, finishShift };
