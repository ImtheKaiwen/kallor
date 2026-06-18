import { useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Pencil as PencilIcon,
  Highlighter as HighlighterIcon,
  ArrowRight,
  Square,
  Circle as CircleIcon,
  Type,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  X,
  Minus,
  Plus,
  Layers,
  Minimize2,
} from 'lucide-react';
import type { AppState } from '../../../../App';
import type { IslandPosition } from '../../index';
import kallorLogo from '../../../../assets/kallor.jpg';
import './styles.css';

interface Shape {
  id: string;
  type: string;
  points: { x: number; y: number }[];
  color: string;
  width: number;
  opacity: number;
  text?: string;
  visible: boolean;
}

interface Props {
  setAppState: (state: AppState) => void;
  activeTool: string;
  setActiveTool: (tool: any) => void;
  brushSize: number;
  setBrushSize: (size: number) => void;
  activeColor: string;
  setActiveColor: (color: string) => void;
  shapes: Shape[];
  setShapes: React.Dispatch<React.SetStateAction<Shape[]>>;
  undoDrawing: () => void;
  redoDrawing: () => void;
  clearDrawing: () => void;
  brushOpacity: number;
  setBrushOpacity: (opacity: number) => void;
  isDrawMinimized: boolean;
  setIsDrawMinimized: (val: boolean) => void;
  showDrawPanel: boolean;
  setShowDrawPanel: (val: boolean) => void;
  goBack?: () => void;
  islandOrientation?: 'vertical' | 'horizontal';
  position?: IslandPosition;
}

const TOOLS = [
  { id: 'pencil', icon: PencilIcon, label: 'Pencil' },
  { id: 'highlighter', icon: HighlighterIcon, label: 'Highlighter' },
  { id: 'arrow', icon: ArrowRight, label: 'Arrow' },
  { id: 'rect', icon: Square, label: 'Rectangle' },
  { id: 'circle', icon: CircleIcon, label: 'Circle' },
  { id: 'text', icon: Type, label: 'Text' },
  { id: 'eraser', icon: Eraser, label: 'Eraser' },
];

const QUICK_COLORS = [
  '#ffffff', // White
  '#fb7185', // Rose/Coral
  '#38bdf8', // Cyan
  '#eab308', // Yellow
];

export default function DrawMode({
  setAppState,
  activeTool,
  setActiveTool,
  brushSize,
  setBrushSize,
  activeColor,
  setActiveColor,
  undoDrawing,
  redoDrawing,
  clearDrawing,
  brushOpacity,
  setBrushOpacity,
  isDrawMinimized,
  setIsDrawMinimized,
  showDrawPanel,
  setShowDrawPanel,
  goBack,
  islandOrientation = 'vertical',
  position = 'top-center',
}: Props) {
  const colorInputRef = useRef<HTMLInputElement>(null);

  // Minimized Toolbar layout
  if (isDrawMinimized) {
    return (
      <div 
        className="draw-toolbar-minimized" 
        onClick={() => setIsDrawMinimized(false)}
      >
        <div className="minimized-logo">
          <img src={kallorLogo} className="minimized-logo-img" alt="Kallor" />
        </div>
      </div>
    );
  }

  const getTooltipClass = () => {
    if (islandOrientation === 'horizontal') {
      return position.startsWith('bottom') ? 'k-tooltip-top' : 'k-tooltip-bottom';
    }
    return position.endsWith('left') ? 'k-tooltip-right' : 'k-tooltip-left';
  };
  const tooltipClass = getTooltipClass();

  return (
    <div className={islandOrientation === 'horizontal' ? 'draw-toolbar-horizontal' : 'draw-toolbar-vertical'}>
      {/* Top Header Group (Exit, Collapse) */}
      <div className="toolbar-header-group">
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={goBack || (() => setAppState('EXPANDED'))}
            className="toolbar-btn close-btn"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <X size={13} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Exit Drawing Mode (Esc)</span>
        </div>
        
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={() => setIsDrawMinimized(true)}
            className="toolbar-btn minimize-btn"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <Minimize2 size={12} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Minimize Toolbar</span>
        </div>
      </div>

      <div className="divider-h" />

      {/* Tool Selection Group */}
      <div className="tools-group-vertical">
        {TOOLS.map((t) => {
          const Icon = t.icon;
          const isActive = activeTool === t.id;
          return (
            <div key={t.id} className="k-tooltip-wrapper">
              <motion.button
                onClick={() => setActiveTool(t.id as any)}
                className={`toolbar-btn tool-btn ${isActive ? 'active' : ''}`}
                whileHover={{ scale: 1.08, x: islandOrientation === 'horizontal' ? 0 : 1, y: islandOrientation === 'horizontal' ? -1 : 0 }}
                whileTap={{ scale: 0.92 }}
              >
                <Icon size={13} />
              </motion.button>
              <span className={`k-tooltip ${tooltipClass}`}>{t.label}</span>
            </div>
          );
        })}
      </div>

      <div className="divider-h" />

      {/* Toggle Layers Panel */}
      <div className="k-tooltip-wrapper">
        <motion.button
          onClick={() => setShowDrawPanel(!showDrawPanel)}
          className={`toolbar-btn layers-btn ${showDrawPanel ? 'active' : ''}`}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
        >
          <Layers size={13} />
        </motion.button>
        <span className={`k-tooltip ${tooltipClass}`}>Toggle Drawing Layers</span>
      </div>

      <div className="divider-h" />

      {/* Color Selection Stack */}
      <div className="colors-group-vertical">
        {/* Custom Swatch with hidden input color picker */}
        <div className="k-tooltip-wrapper">
          <div
            className="color-swatch-vertical"
            style={{ backgroundColor: activeColor }}
            onClick={() => colorInputRef.current?.click()}
          >
            <input
              ref={colorInputRef}
              type="color"
              value={activeColor.toLowerCase()}
              onChange={(e) => setActiveColor(e.target.value.toLowerCase())}
              style={{
                display: 'none'
              }}
            />
          </div>
          <span className={`k-tooltip ${tooltipClass}`}>Custom Color: {activeColor.toUpperCase()}</span>
        </div>

        {/* Quick color dots */}
        <div className="quick-dots-column">
          {QUICK_COLORS.map((col) => (
            <div
              key={col}
              className={`quick-color-dot ${activeColor.toLowerCase() === col.toLowerCase() ? 'active' : ''}`}
              style={{ backgroundColor: col }}
              onClick={() => setActiveColor(col)}
            />
          ))}
        </div>
      </div>

      <div className="divider-h" />

      {/* Brush Sizing (Vertical Stack) */}
      <div className="brush-sizing-vertical">
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={() => setBrushSize(Math.min(40, brushSize + 2))}
            className="toolbar-btn size-btn"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <Plus size={10} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Increase Size</span>
        </div>
        <span className="brush-label-vertical">{brushSize}px</span>
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={() => setBrushSize(Math.max(2, brushSize - 2))}
            className="toolbar-btn size-btn"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <Minus size={10} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Decrease Size</span>
        </div>
      </div>

      <div className="divider-h" />

      {/* Opacity Control */}
      <div className="k-tooltip-wrapper">
        <div className={islandOrientation === 'horizontal' ? 'opacity-slider-horizontal-container' : 'opacity-slider-vertical-container'}>
          <input
            type="range"
            min="0.1"
            max="1.0"
            step="0.05"
            value={brushOpacity}
            onChange={(e) => setBrushOpacity(parseFloat(e.target.value))}
            className={islandOrientation === 'horizontal' ? 'opacity-slider-horizontal' : 'opacity-slider-vertical'}
          />
        </div>
        <span className={`k-tooltip ${tooltipClass}`}>Opacity: {Math.round(brushOpacity * 100)}%</span>
      </div>

      <div className="divider-h" />

      {/* History and Operations Stack */}
      <div className="history-group-vertical">
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={undoDrawing}
            className="toolbar-btn"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <Undo2 size={13} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Undo (Ctrl+Z)</span>
        </div>
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={redoDrawing}
            className="toolbar-btn"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <Redo2 size={13} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Redo (Ctrl+Y)</span>
        </div>
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={clearDrawing}
            className="toolbar-btn danger-btn"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <Trash2 size={13} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Clear All Drawings</span>
        </div>
      </div>
    </div>
  );
}
