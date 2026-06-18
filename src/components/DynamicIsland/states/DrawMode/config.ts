import type { StateConfig } from '../../stateManager';
import DrawMode from './index';

export const DrawModeState: StateConfig = {
  name: 'DRAW_MODE',
  width: 56,
  height: 660,
  borderRadius: 28,
  component: DrawMode,
};

export default DrawModeState;
