import { stateManager } from '../stateManager';

// Durum yapılandırmalarını içe aktaralım
import { SplashState } from './Splash/config';
import { CollapsedState } from './Collapsed/config';
import { ExpandedState } from './Expanded/config';
import { DrawModeState } from './DrawMode/config';
import { MeasureModeState } from './MeasureMode/config';

export function registerAllStates() {
  stateManager.registerState(SplashState);
  stateManager.registerState(CollapsedState);
  stateManager.registerState(ExpandedState);
  stateManager.registerState(DrawModeState);
  stateManager.registerState(MeasureModeState);
}
