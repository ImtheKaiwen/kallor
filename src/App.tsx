import { useState, useEffect, useRef } from 'react';
import './App.css';
import DynamicIsland from './components/DynamicIsland';
import type { IslandPosition } from './components/DynamicIsland';
import { stateManager } from './components/DynamicIsland/stateManager';
import { registerAllStates } from './components/DynamicIsland/states/registry';
import { useElectron } from './hooks/useElectron';
import DrawingOverlay from './components/DrawingOverlay';
import { Settings, Move, LayoutGrid, Keyboard, X, Sliders } from 'lucide-react';

// FSM Durum Kayıtlarını Başlat
registerAllStates();

export type AppState =
  | 'SPLASH'
  | 'COLLAPSED'
  | 'EXPANDED'
  | 'DRAW_MODE'
  | 'MEASURE_MODE';

interface Palette {
  id: string;
  name: string;
  colors: string[];
  tags: string[];
  isFavorite: boolean;
}

interface Shape {
  id: string;
  type: 'pencil' | 'highlighter' | 'arrow' | 'rect' | 'circle' | 'text';
  points: { x: number; y: number }[];
  color: string;
  width: number;
  opacity: number;
  text?: string;
  visible: boolean;
}

const DEFAULT_PALETTES: Palette[] = [
  {
    id: '1',
    name: 'Sunset Glow',
    colors: ['#FF5F6D', '#FFC371', '#FFD97D', '#FF8B94', '#FF6B6B'],
    tags: ['warm', 'sunset', 'soft'],
    isFavorite: true,
  },
  {
    id: '2',
    name: 'Neon Dreams',
    colors: ['#FF0055', '#00F0FF', '#7000FF', '#1F1A3A', '#F3EC19'],
    tags: ['cyberpunk', 'neon', 'vibrant'],
    isFavorite: true,
  },
  {
    id: '3',
    name: 'Nordic Forest',
    colors: ['#2D5A27', '#4F772D', '#90A955', '#ECF39E', '#31572C'],
    tags: ['nature', 'green', 'forest'],
    isFavorite: false,
  },
  {
    id: '4',
    name: 'Ocean Breeze',
    colors: ['#0B1D33', '#14B8A6', '#06B6D4', '#A5F3FC', '#F8FAFC'],
    tags: ['ocean', 'cool', 'calm'],
    isFavorite: false,
  }
];

function App() {
  // --- FSM States ---
  const [appState, setAppState] = useState<AppState>('SPLASH');
  const [previousState, setPreviousState] = useState<AppState>('COLLAPSED');
  const [isDraggable, setIsDraggable] = useState(false);
  const [position, setPosition] = useState<IslandPosition>('top-center');
  const [showControlPanel, setShowControlPanel] = useState(false);
  const [islandOrientation, setIslandOrientation] = useState<'vertical' | 'horizontal'>('horizontal');

  // --- Color Studio States ---
  const [activeColor, setActiveColor] = useState('#4f46e5'); // Default indigo
  const [activeTab, setActiveTab] = useState('colors');
  const [savedPalettes, setSavedPalettes] = useState<Palette[]>(() => {
    const stored = localStorage.getItem('kallor_palettes');
    const parsed: Palette[] = stored ? JSON.parse(stored) : DEFAULT_PALETTES;
    // Deduplicate palettes by name on load
    const unique: Palette[] = [];
    const seenNames = new Set<string>();
    for (const p of parsed) {
      if (p && p.name && !seenNames.has(p.name)) {
        seenNames.add(p.name);
        unique.push(p);
      }
    }
    return unique;
  });

  // Save palettes to LocalStorage
  useEffect(() => {
    localStorage.setItem('kallor_palettes', JSON.stringify(savedPalettes));
  }, [savedPalettes]);

  // --- Drawing Tool States ---
  const [activeTool, setActiveTool] = useState<'pencil' | 'highlighter' | 'arrow' | 'rect' | 'circle' | 'text' | 'eraser'>('pencil');
  const [brushSize, setBrushSize] = useState(6);
  const [brushOpacity, setBrushOpacity] = useState(1.0);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [redoStack, setRedoStack] = useState<Shape[][]>([]);

  const { setIgnoreMouse } = useElectron();
  const [isDrawMinimized, setIsDrawMinimized] = useState(false);
  const [showDrawPanel, setShowDrawPanel] = useState(true);
  const [showMeasurePanel, setShowMeasurePanel] = useState(true);

  // Robust Global Mouse Tracking
  const lastIgnoreRef = useRef<boolean | null>(null);

  const updateIgnoreMouse = (ignore: boolean) => {
    if (lastIgnoreRef.current !== ignore) {
      lastIgnoreRef.current = ignore;
      setIgnoreMouse(ignore);
    }
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const isOverlayActive = appState === 'DRAW_MODE' || appState === 'MEASURE_MODE';
      if (isOverlayActive) {
        updateIgnoreMouse(false);
        return;
      }

      const x = e.clientX;
      const y = e.clientY;

      const dynamicIslandEl = document.querySelector('.dynamic-island-main');
      const devPanelEl = document.querySelector('.dev-control-panel');

      let overInteractive = false;

      if (dynamicIslandEl) {
        const rect = dynamicIslandEl.getBoundingClientRect();
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
          overInteractive = true;
        }
      }

      if (devPanelEl) {
        const rect = devPanelEl.getBoundingClientRect();
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
          overInteractive = true;
        }
      }

      updateIgnoreMouse(!overInteractive);
    };

    const isOverlayActive = appState === 'DRAW_MODE' || appState === 'MEASURE_MODE';
    if (isOverlayActive) {
      updateIgnoreMouse(false);
    } else {
      updateIgnoreMouse(true);
    }

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [appState]);

  useEffect(() => {
    const drawState = stateManager.getState('DRAW_MODE');
    if (drawState) {
      drawState.width = isDrawMinimized ? 52 : 56;
      drawState.height = isDrawMinimized ? 52 : 540;
      drawState.borderRadius = isDrawMinimized ? 26 : 28;
    }
  }, [isDrawMinimized]);

  useEffect(() => {
    if (appState !== 'DRAW_MODE') {
      setIsDrawMinimized(false);
    }
  }, [appState]);

  // FSM Transition Denetimi
  const changeAppState = (nextState: AppState) => {
    if (nextState === 'DRAW_MODE' || nextState === 'MEASURE_MODE') {
      if (appState !== 'DRAW_MODE' && appState !== 'MEASURE_MODE') {
        setPreviousState(appState);
      }
    }
    if (stateManager.canTransition(appState, nextState)) {
      console.log(`[FSM Event] Transition: ${appState} ➜ ${nextState}`);
      setAppState(nextState);
    } else {
      console.log(`[FSM Bypass] Forced Transition: ${appState} ➜ ${nextState}`);
      setAppState(nextState);
    }
  };

  const goBack = () => {
    const target = (previousState === 'DRAW_MODE' || previousState === 'MEASURE_MODE') ? 'COLLAPSED' : previousState;
    changeAppState(target);
  };

  // Splash Screen automatic routing
  useEffect(() => {
    if (appState === 'SPLASH') {
      const timer = setTimeout(() => {
        changeAppState('COLLAPSED');
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [appState]);

  // Global Shortcuts handler
  useEffect(() => {
    if (typeof window !== 'undefined' && window.electronAPI) {
      const unsubscribe = window.electronAPI.onShortcutAction((action) => {
        console.log('Shortcut fired:', action);
        if (action.startsWith('change-state:')) {
          const actionState = action.split(':')[1];
          let targetState: AppState = 'EXPANDED';
          if (actionState === 'DASHBOARD' || actionState === 'EXPANDED') {
            targetState = 'EXPANDED';
          } else {
            targetState = actionState as AppState;
          }
          setAppState(targetState);
        }
      });
      return () => unsubscribe();
    }
  }, [appState]);

  // --- Drawing History Operations ---
  const undoDrawing = () => {
    if (shapes.length === 0) return;
    const previous = shapes.slice(0, -1);
    const lastShape = shapes[shapes.length - 1];
    setRedoStack((prev) => [...prev, [lastShape]]);
    setShapes(previous);
  };

  const redoDrawing = () => {
    if (redoStack.length === 0) return;
    const nextGroup = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setShapes((prev) => [...prev, ...nextGroup]);
  };

  const clearDrawing = () => {
    if (shapes.length === 0) return;
    setShapes([]);
    setRedoStack([]);
  };

  const positionsList: IslandPosition[] = [
    'top-left', 'top-center', 'top-right',
    'left-center', 'center', 'right-center',
    'bottom-left', 'bottom-center', 'bottom-right'
  ];

  const quickStatesList: AppState[] = [
    'SPLASH', 'COLLAPSED', 'EXPANDED', 'DRAW_MODE', 'MEASURE_MODE'
  ];

  return (
    <div
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        // DrawingOverlay uses position:fixed and manages its own pointer-events.
        // This root div always stays pointer-events:none for click-through behavior.
        pointerEvents: 'none',
      }}
    >
      {/* Şeffaf Çizim, Ölçüm ve Kırpma Overlay'leri */}
      <DrawingOverlay
        appState={appState}
        setAppState={changeAppState}
        goBack={goBack}
        activeColor={activeColor}
        activeTool={activeTool}
        brushSize={brushSize}
        brushOpacity={brushOpacity}
        shapes={shapes}
        setShapes={setShapes}
        undoDrawing={undoDrawing}
        redoDrawing={redoDrawing}
        clearDrawing={clearDrawing}
        showDrawPanel={showDrawPanel}
        setShowDrawPanel={setShowDrawPanel}
        showMeasurePanel={showMeasurePanel}
        setShowMeasurePanel={setShowMeasurePanel}
      />

      {/* Dinamik Ada Modülü */}
      <DynamicIsland
        appState={appState}
        setAppState={changeAppState}
        goBack={goBack}
        isDraggable={isDraggable}
        setIsDraggable={setIsDraggable}
        position={position}
        setPosition={setPosition}
        activeColor={activeColor}
        setActiveColor={setActiveColor}
        savedPalettes={savedPalettes}
        setSavedPalettes={setSavedPalettes}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        brushSize={brushSize}
        setBrushSize={setBrushSize}
        brushOpacity={brushOpacity}
        setBrushOpacity={setBrushOpacity}
        shapes={shapes}
        setShapes={setShapes}
        undoDrawing={undoDrawing}
        redoDrawing={redoDrawing}
        clearDrawing={clearDrawing}
        isDrawMinimized={isDrawMinimized}
        setIsDrawMinimized={setIsDrawMinimized}
        showDrawPanel={showDrawPanel}
        setShowDrawPanel={setShowDrawPanel}
        showMeasurePanel={showMeasurePanel}
        setShowMeasurePanel={setShowMeasurePanel}
        islandOrientation={islandOrientation}
        setIslandOrientation={setIslandOrientation}
      />

      {/* Geliştirici Kontrol Paneli (Sağ Alt Köşe) */}
      <div
        className="dev-control-panel"
        style={{
          position: 'absolute',
          bottom: '20px',
          right: '20px',
          zIndex: 10000,
          pointerEvents: 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: '12px',
        }}
      >
        {showControlPanel ? (
          <div
            style={{
              width: '320px',
              backgroundColor: 'rgba(10, 15, 30, 0.95)',
              backdropFilter: 'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '20px',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.5)',
              padding: '20px',
              color: '#f8fafc',
              fontFamily: 'Inter, sans-serif',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            {/* Başlık */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Settings size={16} style={{ color: '#38bdf8' }} />
                <span style={{ fontSize: '13px', fontWeight: 700 }}>Ada Hızlı Kontrol</span>
              </div>
              <button
                onClick={() => setShowControlPanel(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '4px',
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Sürüklenebilirlik */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Move size={14} style={{ color: '#94a3b8' }} />
                <span style={{ fontSize: '12px' }}>Serbest Sürükleme</span>
              </div>
              <button
                onClick={() => setIsDraggable(!isDraggable)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '20px',
                  border: 'none',
                  fontSize: '11px',
                  fontWeight: 600,
                  backgroundColor: isDraggable ? '#10b981' : '#374151',
                  color: '#fff',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s',
                }}
              >
                {isDraggable ? 'Aktif' : 'Pasif'}
              </button>
            </div>

            {/* Ada Yönü (Yatay / Dikey) */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sliders size={14} style={{ color: '#94a3b8' }} />
                <span style={{ fontSize: '12px' }}>Ada Yönü</span>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  onClick={() => setIslandOrientation('vertical')}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '12px',
                    border: 'none',
                    fontSize: '11px',
                    fontWeight: 600,
                    backgroundColor: islandOrientation === 'vertical' ? '#38bdf8' : '#374151',
                    color: islandOrientation === 'vertical' ? '#000' : '#fff',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  Dikey
                </button>
                <button
                  onClick={() => setIslandOrientation('horizontal')}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '12px',
                    border: 'none',
                    fontSize: '11px',
                    fontWeight: 600,
                    backgroundColor: islandOrientation === 'horizontal' ? '#38bdf8' : '#374151',
                    color: islandOrientation === 'horizontal' ? '#000' : '#fff',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  Yatay
                </button>
              </div>
            </div>

            {/* Konum Seçici Grid */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <LayoutGrid size={14} style={{ color: '#94a3b8' }} />
                <span style={{ fontSize: '12px' }}>Konumlandır (Sürükleme Pasifken)</span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '6px',
                  backgroundColor: 'rgba(0, 0, 0, 0.2)',
                  padding: '6px',
                  borderRadius: '12px',
                }}
              >
                {positionsList.map((pos) => (
                  <button
                    key={pos}
                    disabled={isDraggable}
                    onClick={() => setPosition(pos)}
                    style={{
                      padding: '8px 4px',
                      fontSize: '9px',
                      fontWeight: 600,
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: position === pos && !isDraggable ? '#38bdf8' : 'transparent',
                      color: position === pos && !isDraggable ? '#000' : (isDraggable ? '#475569' : '#94a3b8'),
                      cursor: isDraggable ? 'not-allowed' : 'pointer',
                      textAlign: 'center',
                      textTransform: 'capitalize',
                      transition: 'all 0.15s',
                    }}
                    title={pos.replace('-', ' ')}
                  >
                    {pos.replace('top-', 'T-').replace('bottom-', 'B-').replace('left-', 'L-').replace('right-', 'R-').replace('center', 'C')}
                  </button>
                ))}
              </div>
            </div>

            {/* Durum Testleri */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '12px' }}>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>Hızlı Durum Değiştir (Test)</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {quickStatesList.map((state) => (
                  <button
                    key={state}
                    onClick={() => changeAppState(state)}
                    style={{
                      padding: '4px 8px',
                      fontSize: '9px',
                      fontWeight: 600,
                      borderRadius: '6px',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      backgroundColor: appState === state ? 'rgba(56, 189, 248, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                      color: appState === state ? '#38bdf8' : '#cbd5e1',
                      cursor: 'pointer',
                    }}
                  >
                    {state}
                  </button>
                ))}
              </div>
            </div>

            {/* Kısayol Bilgilendirme */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Keyboard size={14} style={{ color: '#94a3b8' }} />
                <span style={{ fontSize: '12px' }}>Kısayol Tuşları</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '10px', color: '#cbd5e1', backgroundColor: 'rgba(0, 0, 0, 0.2)', padding: '8px', borderRadius: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Adayı Göster/Gizle:</span>
                  <span style={{ color: '#38bdf8', fontWeight: 600 }}>Ctrl+Alt+I</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tasarım Paneli:</span>
                  <span style={{ color: '#38bdf8', fontWeight: 600 }}>Ctrl+Alt+D</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowControlPanel(true)}
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              backgroundColor: 'rgba(10, 15, 30, 0.85)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              boxShadow: '0 8px 16px rgba(0, 0, 0, 0.3)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'transform 0.2s',
            }}
            className="scale-active"
            title="Ayarları Aç"
          >
            <Settings size={18} />
          </button>
        )}
      </div>
    </div>
  );
}

export default App;