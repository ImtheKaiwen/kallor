import { motion, AnimatePresence } from 'framer-motion';
import type { Transition } from 'framer-motion';
import { useRef } from 'react';
import type { AppState } from '../../App';
import { stateManager } from './stateManager';

export interface NotificationType {
  title: string;
  message: string;
  type?: 'success' | 'warning' | 'info';
}

export const springTransition: Transition = {
  type: 'spring',
  stiffness: 400,
  damping: 30,
  mass: 1,
};

export type IslandPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'left-center'
  | 'right-center'
  | 'center';

export interface Palette {
  id: string;
  name: string;
  colors: string[];
  tags: string[];
  isFavorite: boolean;
}

interface Props {
  appState: AppState;
  setAppState: (state: AppState) => void;
  isDraggable: boolean;
  setIsDraggable: (drag: boolean) => void;
  position: IslandPosition;
  setPosition: (pos: IslandPosition) => void;
  activeColor: string;
  setActiveColor: (color: string) => void;
  savedPalettes: Palette[];
  setSavedPalettes: React.Dispatch<React.SetStateAction<Palette[]>>;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  activeTool: string;
  setActiveTool: (tool: any) => void;
  brushSize: number;
  setBrushSize: (size: number) => void;
  shapes: any[];
  setShapes: React.Dispatch<React.SetStateAction<any[]>>;
  undoDrawing: () => void;
  redoDrawing: () => void;
  clearDrawing: () => void;
  brushOpacity?: number;
  setBrushOpacity?: (opacity: number) => void;
  isDrawMinimized?: boolean;
  setIsDrawMinimized?: (val: boolean) => void;
  showDrawPanel?: boolean;
  setShowDrawPanel?: (val: boolean) => void;
  showMeasurePanel?: boolean;
  setShowMeasurePanel?: (val: boolean) => void;
  goBack?: () => void;
  islandOrientation?: 'vertical' | 'horizontal';
  setIslandOrientation?: (orientation: 'vertical' | 'horizontal') => void;
}

export const getWrapperStyle = (pos: IslandPosition): React.CSSProperties => {
  const base: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    display: 'flex',
    zIndex: 9999,
    padding: '20px',
  };

  switch (pos) {
    case 'top-left':
      return { ...base, justifyContent: 'flex-start', alignItems: 'flex-start' };
    case 'top-center':
      return { ...base, justifyContent: 'center', alignItems: 'flex-start' };
    case 'top-right':
      return { ...base, justifyContent: 'flex-end', alignItems: 'flex-start' };
    case 'bottom-left':
      return { ...base, justifyContent: 'flex-start', alignItems: 'flex-end' };
    case 'bottom-center':
      return { ...base, justifyContent: 'center', alignItems: 'flex-end' };
    case 'bottom-right':
      return { ...base, justifyContent: 'flex-end', alignItems: 'flex-end' };
    case 'left-center':
      return { ...base, justifyContent: 'flex-start', alignItems: 'center' };
    case 'right-center':
      return { ...base, justifyContent: 'flex-end', alignItems: 'center' };
    case 'center':
      return { ...base, justifyContent: 'center', alignItems: 'center' };
    default:
      return { ...base, justifyContent: 'center', alignItems: 'flex-start' };
  }
};

export default function DynamicIsland(props: Props) {
  const { appState, isDraggable = false, position = 'top-center', isDrawMinimized = false, islandOrientation = 'vertical' } = props;
  const wrapperRef = useRef<HTMLDivElement>(null);

  const stateConfig = stateManager.getState(appState);

  if (!stateConfig) {
    console.error(`DynamicIsland state "${appState}" is not registered in stateManager!`);
    return null;
  }

  const Component = stateConfig.component;

  let targetWidth = stateConfig.width;
  let targetHeight = stateConfig.height;
  let targetRadius = stateConfig.borderRadius;

  if (islandOrientation === 'horizontal') {
    if (appState === 'COLLAPSED') {
      targetWidth = 420;
      targetHeight = 56;
      targetRadius = 28;
    } else if (appState === 'DRAW_MODE') {
      targetWidth = isDrawMinimized ? 52 : 760;
      targetHeight = isDrawMinimized ? 52 : 56;
      targetRadius = isDrawMinimized ? 26 : 28;
    } else if (appState === 'MEASURE_MODE') {
      targetWidth = 180;
      targetHeight = 56;
      targetRadius = 28;
    }
  } else {
    if (appState === 'DRAW_MODE') {
      targetWidth = isDrawMinimized ? 52 : 56;
      targetHeight = isDrawMinimized ? 52 : 660;
      targetRadius = isDrawMinimized ? 26 : 28;
    } else if (appState === 'MEASURE_MODE') {
      targetWidth = 56;
      targetHeight = 180;
      targetRadius = 28;
    }
  }

  return (
    <div ref={wrapperRef} style={getWrapperStyle(position)}>
      <motion.div
        drag={isDraggable}
        dragConstraints={wrapperRef}
        dragElastic={0.05}
        dragMomentum={false}
        layout
        initial={false}
        animate={{
          width: targetWidth,
          height: targetHeight,
          borderRadius: targetRadius,
          x: isDraggable ? undefined : 0,
          y: isDraggable ? undefined : 0,
        }}
        transition={springTransition}
        className="dynamic-island-main"
        style={{
          backgroundColor: '#000000',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow:
            '0 20px 40px rgba(0,0,0,0.5), inset 0 1px 1px rgba(255,255,255,0.1)',
          color: '#fff',
          overflow: 'visible',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          transformOrigin: 'center center',
          pointerEvents: 'auto',
        }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={appState}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Component {...props} />
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
