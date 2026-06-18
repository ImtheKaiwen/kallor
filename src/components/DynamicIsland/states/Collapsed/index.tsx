import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Pipette, Maximize2, Copy, Check, GripVertical, Pencil, Ruler, X, Palette, GripHorizontal } from 'lucide-react';
import type { AppState } from '../../../../App';
import type { IslandPosition } from '../../index';
import { useElectron } from '../../../../hooks/useElectron';
import './styles.css';

interface PaletteItem {
  id: string;
  name: string;
  colors: string[];
  tags: string[];
  isFavorite: boolean;
}

interface Props {
  setAppState: (state: AppState) => void;
  activeColor: string;
  setActiveColor: (color: string) => void;
  isDraggable?: boolean;
  islandOrientation?: 'vertical' | 'horizontal';
  position?: IslandPosition;
  savedPalettes?: PaletteItem[];
}

export default function Collapsed({
  setAppState,
  activeColor,
  setActiveColor,
  isDraggable,
  islandOrientation = 'vertical',
  position = 'top-center',
  savedPalettes = [],
}: Props) {
  const { writeToClipboard, quitApp, setIgnoreMouse } = useElectron();
  const [copied, setCopied] = useState(false);
  const [copiedChip, setCopiedChip] = useState<string | null>(null);
  const [showPalettePopup, setShowPalettePopup] = useState(false);
  const [selectedPaletteId, setSelectedPaletteId] = useState<string | null>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const paletteButtonRef = useRef<HTMLButtonElement>(null);
  const [popupInitPos, setPopupInitPos] = useState({ x: 200, y: 200 });

  // Cleanup: when palette popup closes, restore mouse pass-through
  // (Handled per-popup via onMouseLeave — no global cleanup needed)

  const handleTogglePalettePopup = () => {
    if (!showPalettePopup && paletteButtonRef.current) {
      const rect = paletteButtonRef.current.getBoundingClientRect();
      const initX = islandOrientation === 'horizontal'
        ? Math.max(16, rect.left - 110)
        : rect.right + 16;
      const initY = islandOrientation === 'horizontal'
        ? rect.bottom + 16
        : Math.max(16, rect.top - 60);
      setPopupInitPos({ x: initX, y: initY });
    }
    setShowPalettePopup(v => !v);
  };

  const handleClosePalette = () => {
    setShowPalettePopup(false);
    setSelectedPaletteId(null);
    // Immediately restore mouse pass-through
    setIgnoreMouse(true);
  };

  const handlePickColor = async () => {
    if (typeof window !== 'undefined' && 'EyeDropper' in window) {
      try {
        const eyeDropper = new (window as any).EyeDropper();
        const result = await eyeDropper.open();
        setActiveColor(result.sRGBHex);
      } catch (err) { /* User cancelled */ }
    }
  };

  const handleCopyColor = () => {
    writeToClipboard({ text: activeColor });
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleColorInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setActiveColor(e.target.value);
  };

  const handleColorDotClick = () => {
    colorInputRef.current?.click();
  };

  const handleChipCopy = (color: string) => {
    writeToClipboard({ text: color });
    setActiveColor(color);
    setCopiedChip(color);
    setTimeout(() => setCopiedChip(null), 1500);
  };

  const getTooltipClass = () => {
    if (islandOrientation === 'horizontal') {
      return position.startsWith('bottom') ? 'k-tooltip-top' : 'k-tooltip-bottom';
    }
    return position.endsWith('left') ? 'k-tooltip-right' : 'k-tooltip-left';
  };
  const tooltipClass = getTooltipClass();

  const selectedPalette = savedPalettes.find(p => p.id === selectedPaletteId) ?? null;

  // Portal: Floating Draggable Palette Panel
  // Mouse strategy: ONLY capture mouse when inside the popup panel itself.
  // onMouseEnter popup → setIgnoreMouse(false)
  // onMouseLeave popup → setIgnoreMouse(true)
  // This avoids blocking background clicks when cursor is outside the panel.
  const palettePortal = showPalettePopup ? createPortal(
    <AnimatePresence>
      <motion.div
        key="palette-float"
        drag
        dragMomentum={false}
        dragElastic={0.05}
        initial={{ opacity: 0, scale: 0.9, x: popupInitPos.x, y: popupInitPos.y }}
        animate={{ opacity: 1, scale: 1, x: popupInitPos.x, y: popupInitPos.y }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        onMouseEnter={() => setIgnoreMouse(false)}
        onMouseLeave={() => setIgnoreMouse(true)}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          zIndex: 99999,
          background: 'rgba(5, 8, 18, 0.97)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '16px',
          width: '240px',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255,255,255,0.05)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          fontFamily: "'Inter', sans-serif",
          overflow: 'hidden',
          userSelect: 'none',
          pointerEvents: 'auto',
        }}
      >
        {/* Drag handle / title bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 12px 8px',
            borderBottom: '1px solid rgba(255,255,255,0.07)',
            cursor: 'grab',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <GripHorizontal size={12} style={{ color: '#334155', flexShrink: 0 }} />
            <span style={{
              fontSize: '10px', fontWeight: 700, color: '#64748b',
              letterSpacing: '0.08em', textTransform: 'uppercase',
            }}>
              {selectedPalette ? selectedPalette.name : 'Palettes'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            {selectedPalette && (
              <button
                onClick={() => setSelectedPaletteId(null)}
                style={{
                  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '6px', color: '#94a3b8', cursor: 'pointer',
                  padding: '2px 7px', fontSize: '9px', fontWeight: 700,
                  fontFamily: 'Inter, sans-serif', letterSpacing: '0.03em',
                }}
              >
                ← Back
              </button>
            )}
            <button
              onClick={handleClosePalette}
              style={{
                background: 'none', border: 'none', color: '#475569',
                cursor: 'pointer', padding: '2px', lineHeight: 1, borderRadius: '4px',
                display: 'flex', alignItems: 'center',
              }}
            >
              <X size={13} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: '10px 12px 12px' }}>
          {!selectedPalette ? (
            /* Palette List */
            savedPalettes.length === 0 ? (
              <div style={{ fontSize: '11px', color: '#475569', padding: '8px 0', textAlign: 'center' }}>
                No palettes saved yet.<br />
                <span style={{ fontSize: '10px', color: '#334155' }}>Open Color Studio to create one.</span>
              </div>
            ) : (
              <div
                className="palette-popup-list"
                style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '280px', overflowY: 'auto' }}
              >
                {savedPalettes.map(p => (
                  <div
                    key={p.id}
                    className={`palette-list-item ${selectedPaletteId === p.id ? 'selected' : ''}`}
                    onClick={() => setSelectedPaletteId(p.id)}
                  >
                    <div className="palette-list-swatches">
                      {p.colors.slice(0, 6).map((c, i) => (
                        <div key={i} className="palette-list-swatch" style={{ backgroundColor: c }} />
                      ))}
                    </div>
                    <span className="palette-list-name">{p.name}</span>
                    <span style={{ fontSize: '9px', color: '#334155', flexShrink: 0 }}>{p.colors.length}</span>
                  </div>
                ))}
              </div>
            )
          ) : (
            /* Selected Palette: Color Chips */
            <>
              <div style={{ fontSize: '9px', color: '#475569', marginBottom: '10px' }}>
                Click to copy &amp; set active color
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                {selectedPalette.colors.map((color, i) => (
                  <motion.div
                    key={i}
                    className={`palette-color-chip ${copiedChip === color ? 'chip-copied' : ''}`}
                    style={{ backgroundColor: color }}
                    onClick={() => handleChipCopy(color)}
                    title={color}
                    whileHover={{ scale: 1.15 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <AnimatePresence>
                      {copiedChip === color && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          style={{
                            position: 'absolute', inset: 0, borderRadius: '8px',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            background: 'rgba(0,0,0,0.5)',
                          }}
                        >
                          <Check size={12} color="#fff" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                ))}
              </div>

              {/* Active color bar */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                paddingTop: '10px', marginTop: '8px',
                borderTop: '1px solid rgba(255,255,255,0.06)',
              }}>
                <div style={{
                  width: '14px', height: '14px', borderRadius: '4px',
                  backgroundColor: activeColor,
                  border: '1px solid rgba(255,255,255,0.2)', flexShrink: 0,
                }} />
                <span style={{
                  fontSize: '10px', color: '#94a3b8',
                  fontFamily: 'monospace', letterSpacing: '0.05em', flex: 1,
                }}>
                  {activeColor.toUpperCase()}
                </span>
                <button
                  onClick={handleCopyColor}
                  style={{
                    background: 'none', border: 'none',
                    color: copied ? '#22c55e' : '#475569',
                    cursor: 'pointer', padding: 0,
                  }}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body
  ) : null;

  return (
    <>
      <div
        className={`collapsed-pill ${islandOrientation === 'horizontal' ? 'horizontal' : ''}`}
      >
        {/* Drag Handle */}
        {isDraggable && (
          <div className="drag-handle">
            <GripVertical size={12} style={{ transform: islandOrientation === 'horizontal' ? 'rotate(90deg)' : 'none' }} />
          </div>
        )}

        {/* Eyedropper */}
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={handlePickColor}
            className="action-btn eyedropper-btn"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <Pipette size={15} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Pick color from screen</span>
        </div>

        {/* Active Color Dot */}
        <div className="k-tooltip-wrapper color-input-wrapper">
          <input
            ref={colorInputRef}
            type="color"
            value={activeColor}
            onChange={handleColorInputChange}
            className="color-input-hidden"
            tabIndex={-1}
          />
          <motion.div
            onClick={handleColorDotClick}
            onContextMenu={(e) => { e.preventDefault(); handleCopyColor(); }}
            className="color-dot-preview"
            style={{ backgroundColor: activeColor }}
            whileHover={{ scale: 1.12 }}
            whileTap={{ scale: 0.92 }}
          >
            <AnimatePresence>
              {copied && (
                <motion.div
                  key="check"
                  className="color-dot-overlay"
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.15 }}
                  style={{
                    position: 'absolute', inset: 0, borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(2px)',
                    color: '#fff', opacity: 1,
                  }}
                >
                  <Check size={13} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
          <span className={`k-tooltip ${tooltipClass}`}>Click: pick color · Right-click: copy</span>
        </div>

        <div className="pill-sep" />

        {/* Expand */}
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={() => setAppState('EXPANDED')}
            className="action-btn expand-btn"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <Maximize2 size={14} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Open Color Studio</span>
        </div>

        {/* Palette Mode Button */}
        <div className="k-tooltip-wrapper">
          <motion.button
            ref={paletteButtonRef}
            onClick={handleTogglePalettePopup}
            className={`action-btn palette-btn ${showPalettePopup ? 'active' : ''}`}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <Palette size={14} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Quick Palette</span>
        </div>

        {/* Draw Mode */}
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={() => setAppState('DRAW_MODE')}
            className="action-btn draw-btn"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <Pencil size={14} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Start Screen Drawing</span>
        </div>

        {/* Measure Mode */}
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={() => setAppState('MEASURE_MODE')}
            className="action-btn measure-btn"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <Ruler size={14} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Start Measuring</span>
        </div>

        <div className="pill-sep" />

        {/* Close App */}
        <div className="k-tooltip-wrapper">
          <motion.button
            onClick={quitApp}
            className="action-btn close-app-btn"
            whileHover={{ scale: 1.1, color: '#f87171' }}
            whileTap={{ scale: 0.9 }}
          >
            <X size={14} />
          </motion.button>
          <span className={`k-tooltip ${tooltipClass}`}>Quit Kallor</span>
        </div>
      </div>

      {/* Portal: Floating palette panel rendered at document.body level */}
      {palettePortal}
    </>
  );
}
