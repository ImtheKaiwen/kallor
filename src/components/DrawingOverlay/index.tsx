import { useState, useRef, useEffect, useCallback } from 'react';
import { useElectron } from '../../hooks/useElectron';
import { Trash, Eye, EyeOff, Trash2, X, ChevronUp, ChevronDown } from 'lucide-react';
import './styles.css';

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

interface Measurement {
  start: { x: number; y: number };
  end: { x: number; y: number };
  color: string;
  width: number;
}

interface Props {
  appState: string;
  setAppState: (state: any) => void;
  goBack?: () => void;
  activeColor: string;
  activeTool: 'pencil' | 'highlighter' | 'arrow' | 'rect' | 'circle' | 'text' | 'eraser';
  brushSize: number;
  brushOpacity: number;
  shapes: Shape[];
  setShapes: React.Dispatch<React.SetStateAction<Shape[]>>;
  undoDrawing: () => void;
  redoDrawing: () => void;
  clearDrawing: () => void;
  showDrawPanel: boolean;
  setShowDrawPanel: (val: boolean) => void;
  showMeasurePanel: boolean;
  setShowMeasurePanel: (val: boolean) => void;
}

export default function DrawingOverlay({
  appState,
  setAppState,
  goBack,
  activeColor,
  activeTool,
  brushSize,
  brushOpacity,
  shapes,
  setShapes,
  undoDrawing,
  redoDrawing,
  clearDrawing,
  showDrawPanel,
  setShowDrawPanel,
  showMeasurePanel,
  setShowMeasurePanel,
}: Props) {
  const { setIgnoreMouse, getScreenSourceId } = useElectron();

  const isDrawMode = appState === 'DRAW_MODE';
  const isMeasureMode = appState === 'MEASURE_MODE';
  const isOverlayActive = isDrawMode || isMeasureMode;

  // --- Drawing state ---
  const [isDrawing, setIsDrawing] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const [currentPoints, setCurrentPoints] = useState<{ x: number; y: number }[]>([]);

  // Text tool
  const [activeTextInput, setActiveTextInput] = useState<{ x: number; y: number } | null>(null);
  const [textVal, setTextVal] = useState('');
  const textInputRef = useRef<HTMLInputElement>(null);
  // Ref to prevent blur triggering before mousedown-on-SVG is processed
  const suppressBlurRef = useRef(false);

  // --- Measurement state: click-to-place-start, drag to end ---
  const [measureStart, setMeasureStart] = useState<{ x: number; y: number } | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [savedMeasurements, setSavedMeasurements] = useState<Measurement[]>([]);
  const measureDivRef = useRef<HTMLDivElement>(null);

  // --- Magnifier & Guide states ---
  const [screenImage, setScreenImage] = useState<string | null>(null);
  const screenImageRef = useRef<HTMLImageElement | null>(null);
  const magnifierCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [magnifierColor, setMagnifierColor] = useState<string>('#000000');

  const [showGuides, setShowGuides] = useState(true);
  const [showMargins, setShowMargins] = useState(true);
  const [showMagnifier, setShowMagnifier] = useState(true);

  // Draggable floating panels positions
  const [drawPanelPos, setDrawPanelPos] = useState({ x: 20, y: 100 });
  const [measurePanelPos, setMeasurePanelPos] = useState({ x: 20, y: 100 });

  // Measurement custom line style
  const [measureColor, setMeasureColor] = useState('#38bdf8');
  const [measureWidth, setMeasureWidth] = useState(1.5);

  // Capture screen when overlay opens
  useEffect(() => {
    let active = true;
    if (isOverlayActive) {
      const capture = async () => {
        try {
          const sourceId = await getScreenSourceId();
          if (!sourceId) return;
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              mandatory: {
                chromeMediaSource: 'desktop',
                chromeMediaSourceId: sourceId,
                minWidth: window.screen.width,
                maxWidth: window.screen.width,
                minHeight: window.screen.height,
                maxHeight: window.screen.height,
              }
            }
          } as any);

          const video = document.createElement('video');
          video.srcObject = stream;
          video.onloadedmetadata = () => {
            if (!active) {
              stream.getTracks().forEach(t => t.stop());
              return;
            }
            video.play();
            setTimeout(() => {
              if (!active) {
                stream.getTracks().forEach(t => t.stop());
                return;
              }
              const canvas = document.createElement('canvas');
              canvas.width = window.screen.width;
              canvas.height = window.screen.height;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const dataUrl = canvas.toDataURL('image/png');
                setScreenImage(dataUrl);

                const img = new Image();
                img.src = dataUrl;
                img.onload = () => {
                  screenImageRef.current = img;
                };
              }
              stream.getTracks().forEach((track) => track.stop());
            }, 150);
          };
        } catch (err) {
          console.error('Failed to capture desktop:', err);
        }
      };
      capture();
    } else {
      setScreenImage(null);
      screenImageRef.current = null;
    }
    return () => {
      active = false;
    };
  }, [isOverlayActive]);

  const updateMagnifier = useCallback((x: number, y: number) => {
    const canvas = magnifierCanvasRef.current;
    const img = screenImageRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Zoom factor: 8x
    const zoom = 8;
    // Magnifier width/height is 120px. 120 / 8 = 15 pixels crop size.
    const cropSize = 15;
    
    ctx.imageSmoothingEnabled = false; // pixel-perfect zoom!
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Crop from screen image and draw to magnifier canvas
    ctx.drawImage(
      img,
      x - cropSize / 2, y - cropSize / 2, cropSize, cropSize, // source bounding box
      0, 0, canvas.width, canvas.height // destination box
    );

    // Draw grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= canvas.width; i += zoom) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, canvas.height);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(canvas.width, i);
      ctx.stroke();
    }

    // Highlight center pixel
    const centerOffset = (canvas.width - zoom) / 2;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(centerOffset, centerOffset, zoom, zoom);

    // Read center pixel color
    try {
      const pixelData = ctx.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data;
      const r = pixelData[0];
      const g = pixelData[1];
      const b = pixelData[2];
      
      const componentToHex = (c: number) => {
        const hex = c.toString(16);
        return hex.length === 1 ? "0" + hex : hex;
      };
      const hex = "#" + componentToHex(r) + componentToHex(g) + componentToHex(b);
      setMagnifierColor(hex.toUpperCase());
    } catch (e) {
      // ignore
    }
  }, []);

  const startDrag = (e: React.MouseEvent, panel: 'draw' | 'measure') => {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const initialPos = panel === 'draw' ? drawPanelPos : measurePanelPos;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      const newX = Math.max(0, Math.min(window.innerWidth - 260, initialPos.x + dx));
      const newY = Math.max(0, Math.min(window.innerHeight - 340, initialPos.y + dy));
      if (panel === 'draw') {
        setDrawPanelPos({ x: newX, y: newY });
      } else {
        setMeasurePanelPos({ x: newX, y: newY });
      }
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  const moveLayer = (index: number, direction: 'up' | 'down') => {
    setShapes((prev) => {
      const next = [...prev];
      const targetIndex = direction === 'up' ? index + 1 : index - 1;
      if (targetIndex >= 0 && targetIndex < next.length) {
        const temp = next[index];
        next[index] = next[targetIndex];
        next[targetIndex] = temp;
      }
      return next;
    });
  };

  const commitText = (input: { x: number; y: number }, val: string) => {
    if (val.trim()) {
      setShapes((prev) => [...prev, {
        id: Math.random().toString(36).substr(2, 9),
        type: 'text',
        points: [input],
        color: activeColor,
        width: brushSize,
        opacity: brushOpacity,
        text: val,
        visible: true,
      }]);
    }
    setActiveTextInput(null);
    setTextVal('');
  };

  const handleTextBlur = () => {
    // If mousedown on SVG is in progress, defer to let the click handler run first
    if (suppressBlurRef.current) return;
    if (activeTextInput) {
      commitText(activeTextInput, textVal);
    }
  };

  useEffect(() => {
    if (activeTextInput && textInputRef.current) {
      // Small delay to ensure Electron window has focus
      setTimeout(() => textInputRef.current?.focus(), 30);
    }
  }, [activeTextInput]);

  // Enable/disable Electron mouse capture
  useEffect(() => {
    if (isOverlayActive) {
      setIgnoreMouse(false);
    } else {
      setIgnoreMouse(true);
    }
  }, [appState]);

  // Escape key & hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeTextInput) {
          setActiveTextInput(null);
          setTextVal('');
        } else if (isOverlayActive) {
          if (goBack) {
            goBack();
          } else {
            setAppState('EXPANDED');
          }
        }
      }
      // Undo/Redo with keyboard in draw mode
      if (isDrawMode && (e.ctrlKey || e.metaKey)) {
        if (e.key === 'z') {
          e.preventDefault();
          undoDrawing();
        }
        if (e.key === 'y') {
          e.preventDefault();
          redoDrawing();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTextInput, isOverlayActive, isDrawMode, goBack, undoDrawing, redoDrawing]);

  // ======================== DRAWING HELPERS ========================
  const getSVGCoords = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, []);

  const handleSVGMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const coords = getSVGCoords(e);

    if (activeTool === 'eraser') {
      const hit = findShape(coords);
      if (hit) setShapes((prev) => prev.filter((s) => s.id !== hit.id));
      return;
    }
    if (activeTool === 'text') {
      // If there's an active text input, commit it first before opening a new one
      if (activeTextInput) {
        suppressBlurRef.current = true;
        commitText(activeTextInput, textVal);
        setTimeout(() => {
          suppressBlurRef.current = false;
          setActiveTextInput(coords);
        }, 20);
      } else {
        setActiveTextInput(coords);
      }
      return;
    }
    setIsDrawing(true);
    setCurrentPoints([coords]);
  };

  const handleSVGMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const coords = getSVGCoords(e);
    setMousePos(coords);
    if (showMagnifier) {
      updateMagnifier(coords.x, coords.y);
    }
    if (!isDrawing) return;
    if (activeTool === 'pencil' || activeTool === 'highlighter') {
      setCurrentPoints((prev) => [...prev, coords]);
    } else {
      setCurrentPoints((prev) => (prev.length > 0 ? [prev[0], coords] : [coords]));
    }
  };

  const handleSVGMouseUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (currentPoints.length > 0) {
      const newShape: Shape = {
        id: Math.random().toString(36).substr(2, 9),
        type: activeTool as any,
        points: currentPoints,
        color: activeColor,
        width: brushSize,
        opacity: activeTool === 'highlighter' ? 0.4 * brushOpacity : brushOpacity,
        visible: true,
      };
      setShapes((prev) => [...prev, newShape]);
    }
    setCurrentPoints([]);
  };

  const findShape = (pt: { x: number; y: number }): Shape | null => {
    const T = 14;
    for (let i = shapes.length - 1; i >= 0; i--) {
      const s = shapes[i];
      if (s.type === 'pencil' || s.type === 'highlighter') {
        if (s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < T)) return s;
      } else if (s.type === 'rect' && s.points.length >= 2) {
        const [p1, p2] = s.points;
        if (pt.x >= Math.min(p1.x, p2.x) - 5 && pt.x <= Math.max(p1.x, p2.x) + 5 &&
          pt.y >= Math.min(p1.y, p2.y) - 5 && pt.y <= Math.max(p1.y, p2.y) + 5) return s;
      } else if (s.type === 'circle' && s.points.length >= 2) {
        const [p1, p2] = s.points;
        const r = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (Math.abs(Math.hypot(pt.x - p1.x, pt.y - p1.y) - r) < T) return s;
      } else if (s.type === 'arrow' && s.points.length >= 2) {
        const [p1, p2] = s.points;
        const C = p2.x - p1.x, D = p2.y - p1.y;
        const lenSq = C * C + D * D;
        const param = lenSq !== 0 ? ((pt.x - p1.x) * C + (pt.y - p1.y) * D) / lenSq : -1;
        const t = Math.max(0, Math.min(1, param));
        if (Math.hypot(pt.x - (p1.x + t * C), pt.y - (p1.y + t * D)) < T) return s;
      }
    }
    return null;
  };

  const handleTextSubmit = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (activeTextInput) {
        suppressBlurRef.current = true;
        const captured = activeTextInput;
        const val = textVal;
        setActiveTextInput(null);
        setTextVal('');
        setTimeout(() => {
          suppressBlurRef.current = false;
          commitText(captured, val);
        }, 10);
      }
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setActiveTextInput(null);
      setTextVal('');
    }
  };

  const renderShape = (s: Shape) => {
    if (!s.visible) return null;
    const k = s.id;
    switch (s.type) {
      case 'pencil':
      case 'highlighter': {
        const d = s.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
        return <path key={k} d={d} stroke={s.color} strokeWidth={s.width} fill="none"
          strokeLinecap="round" strokeLinejoin="round" opacity={s.opacity} />;
      }
      case 'arrow': {
        if (s.points.length < 2) return null;
        const [p1, p2] = s.points;
        const id = `ah-${k}`;
        return (
          <g key={k}>
            <defs>
              <marker id={id} markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill={s.color} />
              </marker>
            </defs>
            <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
              stroke={s.color} strokeWidth={s.width} strokeLinecap="round"
              markerEnd={`url(#${id})`} />
          </g>
        );
      }
      case 'rect': {
        if (s.points.length < 2) return null;
        const [p1, p2] = s.points;
        return <rect key={k} x={Math.min(p1.x, p2.x)} y={Math.min(p1.y, p2.y)}
          width={Math.abs(p2.x - p1.x)} height={Math.abs(p2.y - p1.y)}
          stroke={s.color} strokeWidth={s.width} fill="none" opacity={s.opacity} />;
      }
      case 'circle': {
        if (s.points.length < 2) return null;
        const [p1, p2] = s.points;
        return <circle key={k} cx={p1.x} cy={p1.y}
          r={Math.hypot(p2.x - p1.x, p2.y - p1.y)}
          stroke={s.color} strokeWidth={s.width} fill="none" opacity={s.opacity} />;
      }
      case 'text': {
        if (!s.points[0]) return null;
        return <text key={k} x={s.points[0].x} y={s.points[0].y}
          fill={s.color} fontSize={`${s.width + 12}px`}
          fontFamily="Inter, sans-serif" fontWeight={600} alignmentBaseline="hanging">
          {s.text}
        </text>;
      }
      default: return null;
    }
  };

  // ======================== MEASUREMENT HELPERS ========================
  const getMeasureCoords = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const div = measureDivRef.current;
    if (!div) return { x: e.clientX, y: e.clientY };
    const rect = div.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, []);

  const handleMeasureMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const coords = getMeasureCoords(e);
    if (!measureStart) {
      // Place start point
      setMeasureStart(coords);
    } else {
      // Place end point → save measurement
      const dx = Math.abs(coords.x - measureStart.x);
      const dy = Math.abs(coords.y - measureStart.y);
      if (dx > 2 || dy > 2) {
        setSavedMeasurements((prev) => [...prev, { 
          start: measureStart, 
          end: coords,
          color: measureColor,
          width: measureWidth
        }]);
      }
      setMeasureStart(null);
    }
  };

  const handleMeasureMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const coords = getMeasureCoords(e);
    setMousePos(coords);
    if (showMagnifier) {
      updateMagnifier(coords.x, coords.y);
    }
  };

  const handleMeasureRightClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setMeasureStart(null); // Cancel current measurement on right click
  };

  // Distance label helper
  const distLabel = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const dx = Math.round(Math.abs(b.x - a.x));
    const dy = Math.round(Math.abs(b.y - a.y));
    const d = Math.round(Math.hypot(dx, dy));
    return { dx, dy, d };
  };

  if (!isOverlayActive) return null;

  return (
    <div className="fullscreen-overlay-container active">

      {/* ===== DRAWING LAYER ===== */}
      {isDrawMode && (
        <>
          <svg
            ref={svgRef}
            className="svg-drawing-canvas"
            onMouseDown={handleSVGMouseDown}
            onMouseMove={handleSVGMouseMove}
            onMouseUp={handleSVGMouseUp}
            onMouseLeave={handleSVGMouseUp}
          >
            {/* Saved shapes */}
            {shapes.map(renderShape)}

            {/* Live preview */}
            {isDrawing && currentPoints.length > 0 && (() => {
              const col = activeColor;
              const w = brushSize;
              switch (activeTool) {
                case 'pencil':
                case 'highlighter':
                  return <path
                    d={currentPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')}
                    stroke={col} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round"
                    opacity={activeTool === 'highlighter' ? 0.4 : 1}
                  />;
                case 'arrow':
                  return currentPoints.length >= 2 ? <line
                    x1={currentPoints[0].x} y1={currentPoints[0].y}
                    x2={currentPoints[1].x} y2={currentPoints[1].y}
                    stroke={col} strokeWidth={w} strokeLinecap="round" strokeDasharray="6 3"
                  /> : null;
                case 'rect':
                  return currentPoints.length >= 2 ? <rect
                    x={Math.min(currentPoints[0].x, currentPoints[1].x)}
                    y={Math.min(currentPoints[0].y, currentPoints[1].y)}
                    width={Math.abs(currentPoints[1].x - currentPoints[0].x)}
                    height={Math.abs(currentPoints[1].y - currentPoints[0].y)}
                    stroke={col} strokeWidth={w} fill="none" strokeDasharray="6 3"
                  /> : null;
                case 'circle':
                  return currentPoints.length >= 2 ? <circle
                    cx={currentPoints[0].x} cy={currentPoints[0].y}
                    r={Math.hypot(currentPoints[1].x - currentPoints[0].x, currentPoints[1].y - currentPoints[0].y)}
                    stroke={col} strokeWidth={w} fill="none" strokeDasharray="6 3"
                  /> : null;
                default: return null;
              }
            })()}
          </svg>

          {/* Text input overlay */}
          {activeTextInput && (
            <div
              style={{
                position: 'fixed',
                left: activeTextInput.x,
                top: activeTextInput.y,
                zIndex: 9995,
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                pointerEvents: 'auto',
                transform: 'translateY(-2px)',
              }}
            >
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(5, 8, 18, 0.95)',
                border: `1.5px solid ${activeColor}60`,
                borderRadius: '10px',
                padding: '4px 8px 4px 12px',
                boxShadow: `0 4px 24px rgba(0,0,0,0.6), 0 0 0 1px ${activeColor}25`,
                backdropFilter: 'blur(12px)',
              }}>
                {/* Color indicator */}
                <div style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  backgroundColor: activeColor,
                  flexShrink: 0,
                  border: '1px solid rgba(255,255,255,0.2)',
                }} />
                <input
                  ref={textInputRef}
                  type="text"
                  value={textVal}
                  onChange={(e) => setTextVal(e.target.value)}
                  onKeyDown={handleTextSubmit}
                  onBlur={handleTextBlur}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: activeColor,
                    fontSize: `${Math.max(14, brushSize + 8)}px`,
                    fontFamily: "'Inter', sans-serif",
                    fontWeight: 600,
                    minWidth: '160px',
                    maxWidth: '400px',
                    caretColor: activeColor,
                  }}
                  placeholder="Type here..."
                />
                <button
                  onMouseDown={(e) => {
                    e.preventDefault(); // prevent blur before mousedown is handled
                    suppressBlurRef.current = true;
                    const captured = activeTextInput;
                    const val = textVal;
                    setActiveTextInput(null);
                    setTextVal('');
                    setTimeout(() => {
                      suppressBlurRef.current = false;
                      commitText(captured!, val);
                    }, 10);
                  }}
                  style={{
                    background: `${activeColor}20`,
                    border: `1px solid ${activeColor}40`,
                    borderRadius: '6px',
                    color: activeColor,
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '3px 8px',
                    cursor: 'pointer',
                    fontFamily: "'Inter', sans-serif",
                    flexShrink: 0,
                    letterSpacing: '0.04em',
                  }}
                >
                  ↵
                </button>
              </div>
              <span style={{
                fontSize: '9px',
                color: 'rgba(148, 163, 184, 0.7)',
                fontFamily: "'Inter', sans-serif",
                fontWeight: 500,
                paddingLeft: '4px',
                letterSpacing: '0.03em',
              }}>
                Enter to save · Esc to cancel
              </span>
            </div>
          )}
        </>
      )}

      {/* ===== MEASUREMENT LAYER ===== */}
      {isMeasureMode && (
        <div
          ref={measureDivRef}
          className="measurement-canvas"
          onMouseDown={handleMeasureMouseDown}
          onMouseMove={handleMeasureMouseMove}
          onContextMenu={handleMeasureRightClick}
        >
          {/* Crosshairs */}
          <div className="crosshair-v" style={{ left: mousePos.x }} />
          <div className="crosshair-h" style={{ top: mousePos.y }} />

          {/* Cursor coords */}
          <div className="coord-tooltip" style={{ left: mousePos.x + 14, top: mousePos.y + 14 }}>
            {Math.round(mousePos.x)} · {Math.round(mousePos.y)}
          </div>

          {/* SVG layer for all lines */}
          <svg className="ruler-active-svg">
            <defs>
              <marker id="m-dot" markerWidth="6" markerHeight="6" refX="3" refY="3">
                <circle cx="3" cy="3" r="2.5" fill="#38bdf8" />
              </marker>
              <marker id="m-dot-saved" markerWidth="6" markerHeight="6" refX="3" refY="3">
                <circle cx="3" cy="3" r="2.5" fill="#22d3ee" />
              </marker>
            </defs>

            {/* Saved measurements */}
            {savedMeasurements.map((m, idx) => {
              const { dx, dy, d } = distLabel(m.start, m.end);
              const midX = (m.start.x + m.end.x) / 2;
              const midY = (m.start.y + m.end.y) / 2;
              const col = m.color || measureColor;
              const w = m.width || measureWidth;
              return (
                <g key={idx}>
                  {/* Dashed horizontal guide */}
                  <line x1={m.start.x} y1={m.start.y} x2={m.end.x} y2={m.start.y}
                    stroke={col} strokeWidth="1" strokeDasharray="4 3" opacity={0.4} />
                  {/* Dashed vertical guide */}
                  <line x1={m.end.x} y1={m.start.y} x2={m.end.x} y2={m.end.y}
                    stroke={col} strokeWidth="1" strokeDasharray="4 3" opacity={0.4} />
                  {/* Main diagonal */}
                  <line x1={m.start.x} y1={m.start.y} x2={m.end.x} y2={m.end.y}
                    stroke={col} strokeWidth={w} strokeDasharray="6 4" opacity={0.8} />
                  {/* Endpoint dots */}
                  <circle cx={m.start.x} cy={m.start.y} r={w + 2.5} fill={col} />
                  <circle cx={m.end.x} cy={m.end.y} r={w + 2.5} fill={col} />
                  {/* W label on horizontal guide */}
                  {dx > 30 && (
                    <text x={midX} y={m.start.y - 8}
                      fill={col} fontSize="9" textAnchor="middle"
                      fontFamily="Inter, sans-serif" fontWeight="700" opacity={0.9}>
                      {dx}px
                    </text>
                  )}
                  {/* H label on vertical guide */}
                  {dy > 30 && (
                    <text x={m.end.x + 8} y={(m.start.y + m.end.y) / 2}
                      fill={col} fontSize="9" textAnchor="start"
                      fontFamily="Inter, sans-serif" fontWeight="700" opacity={0.9}>
                      {dy}px
                    </text>
                  )}
                  {/* Diagonal label */}
                  <text x={midX} y={midY - 8}
                    fill="#fff" fontSize="9" textAnchor="middle"
                    fontFamily="Inter, sans-serif" fontWeight="700" opacity={0.6}>
                    {d}px
                  </text>
                </g>
              );
            })}

            {/* Active: line from placed start point to current mouse */}
            {measureStart && (() => {
              const { dx, dy, d } = distLabel(measureStart, mousePos);
              const midX = (measureStart.x + mousePos.x) / 2;
              const midY = (measureStart.y + mousePos.y) / 2;
              return (
                <g>
                  {/* Horizontal guide */}
                  <line x1={measureStart.x} y1={measureStart.y} x2={mousePos.x} y2={measureStart.y}
                    stroke={measureColor} strokeWidth="1" strokeDasharray="4 3" opacity={0.5} />
                  {/* Vertical guide */}
                  <line x1={mousePos.x} y1={measureStart.y} x2={mousePos.x} y2={mousePos.y}
                    stroke={measureColor} strokeWidth="1" strokeDasharray="4 3" opacity={0.5} />
                  {/* Main diagonal */}
                  <line x1={measureStart.x} y1={measureStart.y} x2={mousePos.x} y2={mousePos.y}
                    stroke={measureColor} strokeWidth={measureWidth} />
                  {/* Start dot (already placed) */}
                  <circle cx={measureStart.x} cy={measureStart.y} r={measureWidth + 3.5} fill={measureColor}
                    stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" />
                  {/* End dot (follows mouse) */}
                  <circle cx={mousePos.x} cy={mousePos.y} r={measureWidth + 2.5} fill={measureColor} opacity={0.7} />
                  {/* W label */}
                  {dx > 20 && (
                    <text x={(measureStart.x + mousePos.x) / 2} y={measureStart.y - 8}
                      fill={measureColor} fontSize="10" textAnchor="middle"
                      fontFamily="Inter, sans-serif" fontWeight="700">
                      {dx}px
                    </text>
                  )}
                  {/* H label */}
                  {dy > 20 && (
                    <text x={mousePos.x + 8} y={midY}
                      fill={measureColor} fontSize="10" textAnchor="start"
                      fontFamily="Inter, sans-serif" fontWeight="700">
                      {dy}px
                    </text>
                  )}
                  {/* Distance label on diagonal */}
                  <rect x={midX - 38} y={midY - 20} width="76" height="18" rx="5"
                    fill="rgba(6,10,20,0.88)" />
                  <text x={midX} y={midY - 8}
                    fill={measureColor} fontSize="10" textAnchor="middle"
                    fontFamily="Inter, sans-serif" fontWeight="800">
                    W:{dx} H:{dy} D:{d}
                  </text>
                </g>
              );
            })()}
          </svg>

          {/* Instruction hint */}
          {!measureStart && savedMeasurements.length === 0 && (
            <div className="draw-hint-overlay">
              Click to place first point · Click again to complete · Right-click to cancel
            </div>
          )}


        </div>
      )}

      {/* ── ALIGNMENT GUIDES (X/Y Crosshair) ── */}
      {showGuides && isMeasureMode && (
        <svg className="ruler-active-svg" style={{ zIndex: 9986 }}>
          <line x1="0" y1={mousePos.y} x2="100%" y2={mousePos.y} stroke="rgba(34, 211, 238, 0.22)" strokeWidth="1" strokeDasharray="3 3" />
          <line x1={mousePos.x} y1="0" x2={mousePos.x} y2="100%" stroke="rgba(34, 211, 238, 0.22)" strokeWidth="1" strokeDasharray="3 3" />
        </svg>
      )}

      {/* ── MARGIN GUIDES ── */}
      {showMargins && isMeasureMode && (
        <svg className="ruler-active-svg" style={{ zIndex: 9987 }}>
          {/* Top Margin */}
          <line x1={mousePos.x} y1="0" x2={mousePos.x} y2={mousePos.y} stroke="rgba(244, 63, 94, 0.32)" strokeWidth="1" />
          <text x={mousePos.x + 8} y={mousePos.y > 20 ? mousePos.y / 2 : 12} fill="#fb7185" fontSize="9" fontWeight="700" fontFamily="monospace">
            {Math.round(mousePos.y)}px
          </text>
 
          {/* Bottom Margin */}
          <line x1={mousePos.x} y1={mousePos.y} x2={mousePos.x} y2={window.innerHeight} stroke="rgba(244, 63, 94, 0.32)" strokeWidth="1" />
          <text x={mousePos.x + 8} y={mousePos.y + (window.innerHeight - mousePos.y) / 2} fill="#fb7185" fontSize="9" fontWeight="700" fontFamily="monospace">
            {Math.round(window.innerHeight - mousePos.y)}px
          </text>
 
          {/* Left Margin */}
          <line x1="0" y1={mousePos.y} x2={mousePos.x} y2={mousePos.y} stroke="rgba(244, 63, 94, 0.32)" strokeWidth="1" />
          <text x={mousePos.x / 2} y={mousePos.y - 8} fill="#fb7185" fontSize="9" fontWeight="700" fontFamily="monospace" textAnchor="middle">
            {Math.round(mousePos.x)}px
          </text>
 
          {/* Right Margin */}
          <line x1={mousePos.x} y1={mousePos.y} x2={window.innerWidth} y2={mousePos.y} stroke="rgba(244, 63, 94, 0.32)" strokeWidth="1" />
          <text x={mousePos.x + (window.innerWidth - mousePos.x) / 2} y={mousePos.y - 8} fill="#fb7185" fontSize="9" fontWeight="700" fontFamily="monospace" textAnchor="middle">
            {Math.round(window.innerWidth - mousePos.x)}px
          </text>
        </svg>
      )}

      {/* ── PIXEL MAGNIFIER (Bubble overlay) ── */}
      {showMagnifier && screenImage && isMeasureMode && (
        <div
          className="magnifier-bubble"
          style={{
            position: 'absolute',
            left: mousePos.x + 20,
            top: mousePos.y + 20,
            width: '120px',
            height: '120px',
            borderRadius: '50%',
            border: '3px solid rgba(255, 255, 255, 0.8)',
            boxShadow: '0 8px 30px rgba(0, 0, 0, 0.5), inset 0 0 10px rgba(0,0,0,0.3)',
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: 9999,
            background: '#000',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <canvas
            ref={magnifierCanvasRef}
            width={120}
            height={120}
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
          <div
            className="magnifier-label"
            style={{
              position: 'absolute',
              bottom: '8px',
              background: 'rgba(0, 0, 0, 0.75)',
              color: '#22d3ee',
              fontSize: '8px',
              fontWeight: 700,
              fontFamily: 'monospace',
              padding: '2px 6px',
              borderRadius: '4px',
              border: '1px solid rgba(34, 211, 238, 0.3)',
              letterSpacing: '0.05em'
            }}
          >
            {magnifierColor}
          </div>
        </div>
      )}

      {/* ── DRAWING LAYERS PANEL ── */}
      {isDrawMode && showDrawPanel && (
        <div
          className="overlay-floating-panel"
          style={{
            position: 'absolute',
            left: `${drawPanelPos.x}px`,
            top: `${drawPanelPos.y}px`,
            width: '240px',
            backgroundColor: '#000000',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '16px',
            padding: '14px',
            boxShadow: '0 12px 36px rgba(0,0,0,0.5)',
            color: '#fff',
            fontFamily: 'Inter, sans-serif',
            pointerEvents: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            zIndex: 9990
          }}
        >
          <div 
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'grab', userSelect: 'none' }}
            onMouseDown={(e) => startDrag(e, 'draw')}
          >
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#a78bfa', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Drawing Layers
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {shapes.length > 0 && (
                <button
                  onClick={clearDrawing}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#ef4444',
                    cursor: 'pointer',
                    fontSize: '10px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    backgroundColor: 'rgba(239, 68, 68, 0.15)',
                    transition: 'all 0.15s'
                  }}
                  title="Sıfırla"
                >
                  <Trash size={10} />
                  Sıfırla
                </button>
              )}
              <button
                onClick={() => setShowDrawPanel(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '4px',
                  transition: 'all 0.15s'
                }}
                title="Close Panel"
              >
                <X size={12} />
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '10px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8' }}>Layers ({shapes.length})</span>
            <div
              style={{
                maxHeight: '160px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                paddingRight: '4px'
              }}
              className="custom-scrollbar"
            >
              {shapes.length === 0 ? (
                <span style={{ fontSize: '10px', color: '#6b7280', textAlign: 'center', padding: '10px 0' }}>No drawings yet</span>
              ) : (
                shapes.map((s, idx) => (
                  <div
                    key={s.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid rgba(255, 255, 255, 0.05)',
                      padding: '6px 8px',
                      borderRadius: '8px',
                      gap: '6px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                      <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: s.color, border: '1px solid rgba(255,255,255,0.2)', flexShrink: 0 }} />
                      <span style={{ fontSize: '10px', color: '#e2e8f0', textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.type} {idx + 1}
                      </span>
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <button
                        onClick={() => moveLayer(idx, 'up')}
                        disabled={idx === shapes.length - 1}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: idx === shapes.length - 1 ? '#4b5563' : '#a78bfa',
                          cursor: idx === shapes.length - 1 ? 'not-allowed' : 'pointer',
                          padding: '2px',
                          display: 'flex',
                          opacity: idx === shapes.length - 1 ? 0.4 : 1
                        }}
                        title="Move Up"
                      >
                        <ChevronUp size={12} />
                      </button>

                      <button
                        onClick={() => moveLayer(idx, 'down')}
                        disabled={idx === 0}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: idx === 0 ? '#4b5563' : '#a78bfa',
                          cursor: idx === 0 ? 'not-allowed' : 'pointer',
                          padding: '2px',
                          display: 'flex',
                          opacity: idx === 0 ? 0.4 : 1
                        }}
                        title="Move Down"
                      >
                        <ChevronDown size={12} />
                      </button>

                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.1"
                        value={s.opacity}
                        title="Layer Opacity"
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setShapes((prev) => prev.map((item) => item.id === s.id ? { ...item, opacity: val } : item));
                        }}
                        style={{ width: '40px', height: '3px', accentColor: '#a78bfa', cursor: 'pointer' }}
                      />

                      <button
                        onClick={() => {
                          setShapes((prev) => prev.map((item) => item.id === s.id ? { ...item, visible: !item.visible } : item));
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: s.visible ? '#a78bfa' : '#4b5563',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'flex'
                        }}
                        title={s.visible ? 'Hide Layer' : 'Show Layer'}
                      >
                        {s.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                      </button>

                      <button
                        onClick={() => {
                          setShapes((prev) => prev.filter((item) => item.id !== s.id));
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#6b7280',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'flex'
                        }}
                        title="Delete Layer"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {/* ── MEASUREMENT SETTINGS PANEL ── */}
      {isMeasureMode && showMeasurePanel && (
        <div
          className="overlay-floating-panel"
          style={{
            position: 'absolute',
            left: `${measurePanelPos.x}px`,
            top: `${measurePanelPos.y}px`,
            width: '240px',
            backgroundColor: '#000000',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '16px',
            padding: '14px',
            boxShadow: '0 12px 36px rgba(0,0,0,0.5)',
            color: '#fff',
            fontFamily: 'Inter, sans-serif',
            pointerEvents: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            zIndex: 9990
          }}
        >
          <div 
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'grab', userSelect: 'none' }}
            onMouseDown={(e) => startDrag(e, 'measure')}
          >
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#22d3ee', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Measurement Settings
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {savedMeasurements.length > 0 && (
                <button
                  onClick={() => setSavedMeasurements([])}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#ef4444',
                    cursor: 'pointer',
                    fontSize: '10px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    backgroundColor: 'rgba(239, 68, 68, 0.15)',
                    transition: 'all 0.15s'
                  }}
                  title="Sıfırla"
                >
                  <Trash size={10} />
                  Sıfırla
                </button>
              )}
              <button
                onClick={() => setShowMeasurePanel(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '4px',
                  transition: 'all 0.15s'
                }}
                title="Close Panel"
              >
                <X size={12} />
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#cbd5e1', cursor: 'pointer' }}>
              <input type="checkbox" checked={showGuides} onChange={(e) => setShowGuides(e.target.checked)} style={{ accentColor: '#38bdf8' }} />
              Alignment Guides
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#cbd5e1', cursor: 'pointer' }}>
              <input type="checkbox" checked={showMargins} onChange={(e) => setShowMargins(e.target.checked)} style={{ accentColor: '#38bdf8' }} />
              Screen Margins
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#cbd5e1', cursor: 'pointer' }}>
              <input type="checkbox" checked={showMagnifier} onChange={(e) => setShowMagnifier(e.target.checked)} style={{ accentColor: '#38bdf8' }} disabled={!screenImage} />
              Magnifier Glass
            </label>
          </div>

          <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8' }}>Line Style</span>
            
            {/* Color swatches for measurement line */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '10px', color: '#cbd5e1', width: '50px' }}>Color:</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                {['#38bdf8', '#ec4899', '#eab308', '#ffffff'].map((col) => (
                  <button
                    key={col}
                    onClick={() => setMeasureColor(col)}
                    style={{
                      width: '14px',
                      height: '14px',
                      borderRadius: '50%',
                      backgroundColor: col,
                      border: measureColor === col ? '1.5px solid #fff' : '1px solid rgba(255,255,255,0.2)',
                      padding: 0,
                      cursor: 'pointer',
                      boxShadow: measureColor === col ? '0 0 4px rgba(255,255,255,0.5)' : 'none',
                      transition: 'all 0.15s'
                    }}
                    title={col}
                  />
                ))}
              </div>
            </div>

            {/* Thickness buttons for measurement line */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '10px', color: '#cbd5e1', width: '50px' }}>Width:</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  onClick={() => setMeasureWidth(Math.max(1, measureWidth - 0.5))}
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '4px',
                    backgroundColor: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    fontSize: '10px',
                    fontWeight: 'bold',
                    padding: 0
                  }}
                  title="Decrease Thickness"
                >
                  -
                </button>
                <span style={{ fontSize: '10px', color: '#fff', minWidth: '32px', textAlign: 'center', fontWeight: 600 }}>
                  {measureWidth}px
                </span>
                <button
                  onClick={() => setMeasureWidth(Math.min(8, measureWidth + 0.5))}
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '4px',
                    backgroundColor: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    fontSize: '10px',
                    fontWeight: 'bold',
                    padding: 0
                  }}
                  title="Increase Thickness"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Measurements History List */}
          <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8' }}>
              Measurements ({savedMeasurements.length})
            </span>
            <div
              style={{
                maxHeight: '120px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                paddingRight: '4px'
              }}
              className="custom-scrollbar"
            >
              {savedMeasurements.length === 0 ? (
                <span style={{ fontSize: '10px', color: '#6b7280', textAlign: 'center', padding: '10px 0' }}>No measurements yet</span>
              ) : (
                savedMeasurements.map((m, idx) => {
                  const { dx, dy, d } = distLabel(m.start, m.end);
                  return (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid rgba(255, 255, 255, 0.05)',
                        padding: '6px 8px',
                        borderRadius: '8px',
                        gap: '6px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: m.color || measureColor, flexShrink: 0 }} />
                        <span style={{ fontSize: '10px', color: '#e2e8f0', fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {dx}x{dy}px (d:{d}px)
                        </span>
                      </div>
                      
                      <button
                        onClick={() => {
                          setSavedMeasurements((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#6b7280',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'flex'
                        }}
                        title="Delete Measurement"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
