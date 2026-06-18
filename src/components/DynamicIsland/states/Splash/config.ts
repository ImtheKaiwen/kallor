import type { StateConfig} from '../../stateManager';
import Splash from './index';

export const SplashState: StateConfig = {
  name: 'SPLASH',
  width: 160,
  height: 60,
  borderRadius: 30,
  component: Splash,
};
export default SplashState;
