import type { StateConfig } from '../../stateManager';
import Collapsed from './index';

export const CollapsedState: StateConfig = {
  name: 'COLLAPSED',
  width: 60,
  height: 400,
  borderRadius: 30,
  component: Collapsed,
};


export default CollapsedState;
