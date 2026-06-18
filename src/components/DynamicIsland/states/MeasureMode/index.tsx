import { motion } from 'framer-motion';
import { X, Ruler, Settings } from 'lucide-react';
import type { AppState } from '../../../../App';
import type { IslandPosition } from '../../index';
import './styles.css';

interface Props {
  setAppState: (state: AppState) => void;
  goBack?: () => void;
  showMeasurePanel?: boolean;
  setShowMeasurePanel?: (val: boolean) => void;
  islandOrientation?: 'vertical' | 'horizontal';
  position?: IslandPosition;
}

export default function MeasureMode({
  setAppState,
  goBack,
  showMeasurePanel = false,
  setShowMeasurePanel,
  islandOrientation = 'vertical',
  position = 'top-center',
}: Props) {
  const getTooltipClass = () => {
    if (islandOrientation === 'horizontal') {
      return position.startsWith('bottom') ? 'k-tooltip-top' : 'k-tooltip-bottom';
    }
    return position.endsWith('left') ? 'k-tooltip-right' : 'k-tooltip-left';
  };
  const tooltipClass = getTooltipClass();

  return (
    <div className={islandOrientation === 'horizontal' ? 'measure-toolbar-horizontal' : 'measure-toolbar-vertical'}>
      {/* Exit */}
      <div className="k-tooltip-wrapper">
        <motion.button
          onClick={goBack || (() => setAppState('EXPANDED'))}
          className="m-close-btn"
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
        >
          <X size={13} />
        </motion.button>
        <span className={`k-tooltip ${tooltipClass}`}>Exit Measure Mode (Esc)</span>
      </div>

      <div className="m-divider-v" />

      {/* Ruler Icon Indicator */}
      <div className="k-tooltip-wrapper">
        <div className="m-ruler-btn">
          <Ruler size={13} />
        </div>
        <span className={`k-tooltip ${tooltipClass}`}>Pixel Ruler Mode</span>
      </div>

      <div className="m-divider-v" />

      {/* Settings Toggle */}
      <div className="k-tooltip-wrapper">
        <motion.button
          onClick={() => setShowMeasurePanel?.(!showMeasurePanel)}
          className={`m-settings-btn ${showMeasurePanel ? 'active' : ''}`}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
        >
          <Settings size={13} />
        </motion.button>
        <span className={`k-tooltip ${tooltipClass}`}>Toggle Settings Panel</span>
      </div>
    </div>
  );
}
