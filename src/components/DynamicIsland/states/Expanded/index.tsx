import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sliders,
  FolderHeart,
  Pencil,
  Ruler,
  Search,
  Minimize2,
  Copy,
  Check,
  Plus,
  Trash2,
  Star,
  FileCode,
  ArrowLeft,
  Pipette,
  X,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import type { AppState } from '../../../../App';
import kallorLogo from '../../../../assets/kallor.jpg';
import { useElectron } from '../../../../hooks/useElectron';
import {
  hexToRgb,
  rgbToHsl,
  hslToRgb,
  rgbToOklch,
  rgbToHex,
  generateHarmonizedPalette,
  calculateContrast,
} from '../../../../utils/colorUtils';
import './styles.css';

interface Palette {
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
  savedPalettes: Palette[];
  setSavedPalettes: React.Dispatch<React.SetStateAction<Palette[]>>;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isDraggable: boolean;
  setIsDraggable: (drag: boolean) => void;
  position: string;
  setPosition: (pos: any) => void;
}

const getReadabilityScore = (ratio: number): number => {
  if (ratio >= 7) {
    return Math.min(100, Math.round(90 + ((ratio - 7) / 14) * 10));
  } else if (ratio >= 4.5) {
    return Math.min(89, Math.round(70 + ((ratio - 4.5) / 2.5) * 19));
  } else if (ratio >= 3) {
    return Math.min(69, Math.round(40 + ((ratio - 3) / 1.5) * 29));
  } else {
    return Math.max(0, Math.min(39, Math.round(((ratio - 1) / 2) * 39)));
  }
};

const getReadabilityLabel = (score: number) => {
  if (score >= 90) return { text: 'Excellent', color: '#10b981', desc: 'Highly readable.' };
  if (score >= 70) return { text: 'Good', color: '#3b82f6', desc: 'Comfortable to read.' };
  if (score >= 40) return { text: 'Fair', color: '#f59e0b', desc: 'Best for large text.' };
  return { text: 'Poor', color: '#ef4444', desc: 'Hard to read.' };
};

export default function Expanded({
  setAppState,
  activeColor,
  setActiveColor,
  savedPalettes,
  setSavedPalettes,
  activeTab,
  setActiveTab,
}: Props) {
  const { writeToClipboard } = useElectron();

  // UI States
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [contrastBg, setContrastBg] = useState('#FFFFFF');
  const [exportingPalette, setExportingPalette] = useState<Palette | null>(null);
  const [exportFormat, setExportFormat] = useState<'css' | 'tailwind' | 'scss' | 'json'>('css');
  const [paletteFilter, setPaletteFilter] = useState<'all' | 'favorites'>('all');
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);
  const [draggedColor, setDraggedColor] = useState<{ paletteId: string; index: number } | null>(null);

  // Quick save widget
  const [selectedPaletteId, setSelectedPaletteId] = useState<string>(
    savedPalettes.length > 0 ? savedPalettes[0].id : ''
  );
  const [showCreateNew, setShowCreateNew] = useState(false);
  const [newPalName, setNewPalName] = useState('');

  // Derived colors
  const rgb = hexToRgb(activeColor);
  const hsl = rgbToHsl(rgb);
  const oklch = rgbToOklch(rgb);

  const handleCopy = (text: string, type: string) => {
    writeToClipboard({ text });
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const handleHslChange = (changes: Partial<typeof hsl>) => {
    const u = { ...hsl, ...changes };
    setActiveColor(rgbToHex(hslToRgb(u)));
  };

  const [harmonyType, setHarmonyType] = useState<'complementary' | 'analogous' | 'triadic' | 'monochromatic'>('complementary');
  const generatedHarmonyColors = generateHarmonizedPalette(activeColor, harmonyType);

  const triggerEyedropper = async () => {
    if (typeof window !== 'undefined' && 'EyeDropper' in window) {
      try {
        const picker = new (window as any).EyeDropper();
        const result = await picker.open();
        setActiveColor(result.sRGBHex);
      } catch { }
    }
  };

  const handleAddToPalette = () => {
    const id = selectedPaletteId || (savedPalettes[0]?.id ?? '');
    if (!id) return;
    setSavedPalettes((prev) =>
      prev.map((p) => p.id !== id ? p : p.colors.includes(activeColor) ? p : { ...p, colors: [...p.colors, activeColor] })
    );
    setCopiedType('added');
    setTimeout(() => setCopiedType(null), 1500);
  };

  const handleCreateNewAndAdd = () => {
    if (!newPalName.trim()) return;
    const np: Palette = {
      id: Math.random().toString(36).substr(2, 9),
      name: newPalName.trim(),
      colors: [activeColor],
      tags: [],
      isFavorite: false,
    };
    setSavedPalettes((prev) => [np, ...prev]);
    setSelectedPaletteId(np.id);
    setNewPalName('');
    setShowCreateNew(false);
    setCopiedType('created');
    setTimeout(() => setCopiedType(null), 1500);
  };

  const handleDeletePalette = (id: string) => setSavedPalettes((prev) => prev.filter((p) => p.id !== id));
  const toggleFavorite = (id: string) => setSavedPalettes((prev) => prev.map((p) => p.id === id ? { ...p, isFavorite: !p.isFavorite } : p));

  const handleRenamePalette = (id: string, newName: string) => {
    setSavedPalettes((prev) => prev.map((p) => p.id === id ? { ...p, name: newName } : p));
  };

  const handleCreateTag = (paletteId: string, tag: string) => {
    setSavedPalettes((prev) =>
      prev.map((p) => {
        if (p.id !== paletteId) return p;
        const currentTags = p.tags || [];
        if (currentTags.includes(tag)) return p;
        return { ...p, tags: [...currentTags, tag] };
      })
    );
  };

  const handleRemoveTag = (paletteId: string, tag: string) => {
    setSavedPalettes((prev) =>
      prev.map((p) => {
        if (p.id !== paletteId) return p;
        return { ...p, tags: (p.tags || []).filter((t) => t !== tag) };
      })
    );
  };

  const handleDragStart = (paletteId: string, index: number) => {
    setDraggedColor({ paletteId, index });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (paletteId: string, targetIndex: number) => {
    if (!draggedColor || draggedColor.paletteId !== paletteId) return;
    const sourceIndex = draggedColor.index;
    if (sourceIndex === targetIndex) return;

    setSavedPalettes((prev) =>
      prev.map((p) => {
        if (p.id !== paletteId) return p;
        const nextColors = [...p.colors];
        const [removed] = nextColors.splice(sourceIndex, 1);
        nextColors.splice(targetIndex, 0, removed);
        return { ...p, colors: nextColors };
      })
    );
    setDraggedColor(null);
  };

  const contrastRatio = calculateContrast(activeColor, contrastBg);
  const readabilityScore = getReadabilityScore(contrastRatio);
  const readability = getReadabilityLabel(readabilityScore);

  const getExportCode = () => {
    if (!exportingPalette) return '';
    const kebab = exportingPalette.name.toLowerCase().replace(/\s+/g, '-');
    switch (exportFormat) {
      case 'css': return `:root {\n${exportingPalette.colors.map((c, i) => `  --color-${kebab}-${i + 1}: ${c};`).join('\n')}\n}`;
      case 'tailwind': return `colors: {\n  '${kebab}': {\n${exportingPalette.colors.map((c, i) => `    ${i + 1}00: '${c}',`).join('\n')}\n  }\n}`;
      case 'scss': return exportingPalette.colors.map((c, i) => `$color-${kebab}-${i + 1}: ${c};`).join('\n');
      case 'json': return JSON.stringify({ name: exportingPalette.name, colors: exportingPalette.colors.reduce((a: any, c, i) => ({ ...a, [`color-${i + 1}`]: c }), {}) }, null, 2);
    }
  };

  // Filtered palettes
  const visiblePalettes = savedPalettes
    .filter((p) => {
      if (paletteFilter === 'favorites') return p.isFavorite;
      return true;
    })
    .filter((p) => {
      if (activeTagFilter) return (p.tags || []).includes(activeTagFilter);
      return true;
    })
    .filter((p) => {
      const q = searchQuery.toLowerCase().trim();
      return !q || p.name.toLowerCase().includes(q) || (p.tags && p.tags.some((t) => t.includes(q))) || p.colors.some((c) => c.toLowerCase().includes(q));
    })
    .sort((a, b) => {
      // Favorites always on top
      if (a.isFavorite && !b.isFavorite) return -1;
      if (!a.isFavorite && b.isFavorite) return 1;
      return 0;
    });

  const allUniqueTags = Array.from(new Set(savedPalettes.flatMap((p) => p.tags || [])));

  const NAV = [
    { id: 'colors',   icon: Sliders,     label: 'Colors' },
    { id: 'palettes', icon: FolderHeart, label: 'Palettes' },
    { id: 'draw',     icon: Pencil,      label: 'Draw' },
    { id: 'measure',  icon: Ruler,       label: 'Measure' },
  ];

  return (
    <div className="expanded-container">
      {/* ── Sidebar ── */}
      <div className="sidebar">
        <div className="sidebar-logo">
          <img src={kallorLogo} className="sidebar-logo-img" alt="Kallor" />
        </div>

        <div className="sidebar-menu">
          {NAV.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              onClick={() => { setExportingPalette(null); setActiveTab(id); }}
              className={`sidebar-btn ${activeTab === id ? 'active' : ''}`}
              title={label}
            >
              <Icon size={17} />
              <span className="sidebar-tooltip">{label}</span>
            </button>
          ))}
        </div>

        <button onClick={() => setAppState('COLLAPSED')} className="sidebar-btn collapse-btn" title="Minimize">
          <Minimize2 size={15} />
        </button>
      </div>

      {/* ── Content Area ── */}
      <div className="content-area">
        {/* Top bar */}
        {activeTab === 'palettes' && (
          <div className="top-bar">
            <div className="search-wrapper">
              <Search size={13} className="search-icon" />
              <input
                type="text"
                placeholder="Search palettes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input"
              />
              {searchQuery && (
                <button className="search-clear" onClick={() => setSearchQuery('')}>
                  <X size={11} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tab content */}
        <div className="tab-scroll-container">
          <AnimatePresence mode="wait">

            {/* ─── DEVELOPER EXPORT ─── */}
            {exportingPalette ? (
              <motion.div key="export" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} className="tab-panel">
                <button onClick={() => setExportingPalette(null)} className="back-btn">
                  <ArrowLeft size={13} /> Back
                </button>
                <h3 className="section-title">Export · {exportingPalette.name}</h3>
                <div className="export-format-selector">
                  {(['css', 'tailwind', 'scss', 'json'] as const).map((fmt) => (
                    <button key={fmt} onClick={() => setExportFormat(fmt)} className={`format-btn ${exportFormat === fmt ? 'active' : ''}`}>
                      {fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div className="code-block-wrapper">
                  <pre className="code-block"><code>{getExportCode()}</code></pre>
                  <button onClick={() => handleCopy(getExportCode(), 'export')} className="copy-code-btn">
                    {copiedType === 'export' ? <Check size={13} /> : <Copy size={13} />} Copy
                  </button>
                </div>
              </motion.div>

            ) : activeTab === 'colors' ? (
              /* ─── COLORS ─── */
              <motion.div key="colors" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="tab-panel">

                {/* Hero color card — click to open OS picker */}
                <div className="color-hero-card" style={{ backgroundColor: activeColor }}>
                  <label className="hero-native-picker" title="Click to open color picker">
                    <input type="color" value={activeColor} onChange={(e) => setActiveColor(e.target.value)}
                      style={{ position: 'absolute', opacity: 0, width: '100%', height: '100%', cursor: 'pointer', top: 0, left: 0 }} />
                  </label>
                  <span className="color-hero-hex">{activeColor.toUpperCase()}</span>
                  <button onClick={() => handleCopy(activeColor, 'hero')} className="hero-copy-btn">
                    {copiedType === 'hero' ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                </div>

                {/* Integrated Eyedropper Button */}
                <button onClick={triggerEyedropper} className="integrated-eyedropper-btn">
                  <Pipette size={13} />
                  <span>Pick color from screen</span>
                </button>

                {/* Color values */}
                <div className="color-value-grid">
                  {[
                    { label: 'HEX', value: activeColor.toUpperCase(), key: 'hex' },
                    { label: 'RGB', value: `${rgb.r}, ${rgb.g}, ${rgb.b}`, key: 'rgb' },
                    { label: 'HSL', value: `${hsl.h}° ${hsl.s}% ${hsl.l}%`, key: 'hsl' },
                    { label: 'OKLCH', value: `${oklch.l} ${oklch.c} ${oklch.h}`, key: 'oklch' },
                  ].map(({ label, value, key }) => (
                    <div key={key} className="value-box" onClick={() => handleCopy(value, key)}>
                      <span className="value-label">{label}</span>
                      <span className="value-text">{value}</span>
                      <span className="value-copy-hint">{copiedType === key ? <Check size={10} /> : <Copy size={9} />}</span>
                    </div>
                  ))}
                </div>

                {/* Quick save widget */}
                <div className="quick-save-section">
                  <div className="section-header">
                    <span className="section-label">Save to Palette</span>
                    <button className="toggle-link" onClick={() => setShowCreateNew(!showCreateNew)}>
                      {showCreateNew ? 'Cancel' : '+ New Palette'}
                    </button>
                  </div>

                  <AnimatePresence mode="wait">
                    {!showCreateNew ? (
                      <motion.div key="add" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="save-row">
                        <div className="save-color-dot" style={{ backgroundColor: activeColor }} />
                        <select className="apple-select" value={selectedPaletteId} onChange={(e) => setSelectedPaletteId(e.target.value)}>
                          {savedPalettes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                        <button onClick={handleAddToPalette} disabled={savedPalettes.length === 0} className="save-btn">
                          {copiedType === 'added' ? <Check size={13} /> : <Plus size={13} />}
                          {copiedType === 'added' ? 'Saved' : 'Add'}
                        </button>
                      </motion.div>
                    ) : (
                      <motion.div key="create" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="save-row">
                        <div className="save-color-dot" style={{ backgroundColor: activeColor }} />
                        <input
                          type="text"
                          placeholder="Palette name..."
                          value={newPalName}
                          onChange={(e) => setNewPalName(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleCreateNewAndAdd()}
                          className="apple-input"
                          autoFocus
                        />
                        <button onClick={handleCreateNewAndAdd} disabled={!newPalName.trim()} className="save-btn indigo">
                          {copiedType === 'created' ? <Check size={13} /> : <Plus size={13} />}
                          Create
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* HSL Sliders */}
                <div className="sliders-section">
                  <span className="section-label">Adjust (HSL)</span>
                  <div className="slider-group">
                    <div className="slider-row">
                      <span className="slider-label">Hue</span>
                      <span className="slider-val">{hsl.h}°</span>
                    </div>
                    <input type="range" min="0" max="360" value={hsl.h}
                      onChange={(e) => handleHslChange({ h: +e.target.value })}
                      className="color-slider hue-slider" />
                  </div>
                  <div className="slider-group">
                    <div className="slider-row">
                      <span className="slider-label">Saturation</span>
                      <span className="slider-val">{hsl.s}%</span>
                    </div>
                    <input type="range" min="0" max="100" value={hsl.s}
                      onChange={(e) => handleHslChange({ s: +e.target.value })}
                      className="color-slider"
                      style={{ background: `linear-gradient(to right, ${rgbToHex(hslToRgb({ h: hsl.h, s: 0, l: 50 }))}, ${rgbToHex(hslToRgb({ h: hsl.h, s: 100, l: 50 }))})` }} />
                  </div>
                  <div className="slider-group">
                    <div className="slider-row">
                      <span className="slider-label">Lightness</span>
                      <span className="slider-val">{hsl.l}%</span>
                    </div>
                    <input type="range" min="0" max="100" value={hsl.l}
                      onChange={(e) => handleHslChange({ l: +e.target.value })}
                      className="color-slider"
                      style={{ background: `linear-gradient(to right, #000, ${rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l: 50 }))}, #fff)` }} />
                  </div>
                </div>

                {/* Harmony */}
                <div className="harmony-section">
                  <div className="section-header">
                    <span className="section-label">Color Harmony</span>
                    <select value={harmonyType} onChange={(e) => setHarmonyType(e.target.value as any)} className="apple-select-sm">
                      <option value="complementary">Complementary</option>
                      <option value="analogous">Analogous</option>
                      <option value="triadic">Triadic</option>
                      <option value="monochromatic">Mono</option>
                    </select>
                  </div>
                  <div className="harmony-strip">
                    {generatedHarmonyColors.map((col, i) => (
                      <div key={i} className="harmony-chip" style={{ backgroundColor: col }}
                        onClick={() => setActiveColor(col)} title={col}>
                        <span className="harmony-chip-hex">{col}</span>
                      </div>
                    ))}
                  </div>
                </div>

                 {/* Contrast & Accessibility Checker */}
                <div className="contrast-section">
                  <div className="section-header">
                    <span className="section-label">Accessibility (WCAG)</span>
                    <div className="contrast-controls">
                      <input type="color" value={contrastBg} onChange={(e) => setContrastBg(e.target.value)} className="mini-color-input" title="Background color" />
                      <span className="contrast-ratio">{contrastRatio.toFixed(2)}:1</span>
                    </div>
                  </div>
                  <div className="contrast-preview-row" style={{ backgroundColor: contrastBg }}>
                    <span style={{ color: activeColor, fontSize: '13px', fontWeight: 700 }}>Aa Header (Bold)</span>
                    <span style={{ color: activeColor, fontSize: '10px', opacity: 0.8 }}>Regular body text sample</span>
                  </div>

                  {/* Readability Score Gauge */}
                  <div className="readability-score-container">
                    <div className="readability-header">
                      <span>Readability Score</span>
                      <span className="readability-score-badge" style={{ color: readability.color }}>
                        {readabilityScore}/100 · {readability.text}
                      </span>
                    </div>
                    <div className="readability-track">
                      <div
                        className="readability-bar"
                        style={{
                          width: `${readabilityScore}%`,
                          backgroundColor: readability.color,
                          boxShadow: `0 0 8px ${readability.color}40`
                        }}
                      />
                    </div>
                    <span className="readability-desc">
                      {readability.desc}
                    </span>
                  </div>
                  
                  <div className="wcag-checklist">
                    <div className="wcag-item">
                      <div className="wcag-label">
                        <span>Normal Text (AA)</span>
                        <span className="wcag-desc">Requires 4.5:1 ratio</span>
                      </div>
                      <span className={`wcag-status ${contrastRatio >= 4.5 ? 'pass' : 'fail'}`}>
                        {contrastRatio >= 4.5 ? <CheckCircle size={10} /> : <XCircle size={10} />}
                        {contrastRatio >= 4.5 ? 'Pass' : 'Fail'}
                      </span>
                    </div>
                    <div className="wcag-item">
                      <div className="wcag-label">
                        <span>Normal Text (AAA)</span>
                        <span className="wcag-desc">Requires 7.0:1 ratio</span>
                      </div>
                      <span className={`wcag-status ${contrastRatio >= 7.0 ? 'pass' : 'fail'}`}>
                        {contrastRatio >= 7.0 ? <CheckCircle size={10} /> : <XCircle size={10} />}
                        {contrastRatio >= 7.0 ? 'Pass' : 'Fail'}
                      </span>
                    </div>
                    <div className="wcag-item">
                      <div className="wcag-label">
                        <span>Large Text (AA)</span>
                        <span className="wcag-desc">Requires 3.0:1 ratio</span>
                      </div>
                      <span className={`wcag-status ${contrastRatio >= 3.0 ? 'pass' : 'fail'}`}>
                        {contrastRatio >= 3.0 ? <CheckCircle size={10} /> : <XCircle size={10} />}
                        {contrastRatio >= 3.0 ? 'Pass' : 'Fail'}
                      </span>
                    </div>
                    <div className="wcag-item">
                      <div className="wcag-label">
                        <span>Large Text (AAA)</span>
                        <span className="wcag-desc">Requires 4.5:1 ratio</span>
                      </div>
                      <span className={`wcag-status ${contrastRatio >= 4.5 ? 'pass' : 'fail'}`}>
                        {contrastRatio >= 4.5 ? <CheckCircle size={10} /> : <XCircle size={10} />}
                        {contrastRatio >= 4.5 ? 'Pass' : 'Fail'}
                      </span>
                    </div>
                    <div className="wcag-item">
                      <div className="wcag-label">
                        <span>UI Components (AA)</span>
                        <span className="wcag-desc">Requires 3.0:1 ratio</span>
                      </div>
                      <span className={`wcag-status ${contrastRatio >= 3.0 ? 'pass' : 'fail'}`}>
                        {contrastRatio >= 3.0 ? <CheckCircle size={10} /> : <XCircle size={10} />}
                        {contrastRatio >= 3.0 ? 'Pass' : 'Fail'}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>

            ) : activeTab === 'palettes' ? (
              /* ─── PALETTES ─── */
              <motion.div key="palettes" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="tab-panel">

                {/* Filter tabs */}
                <div className="palette-filter-row">
                  <button className={`filter-tab ${paletteFilter === 'all' ? 'active' : ''}`} onClick={() => setPaletteFilter('all')}>
                    All ({savedPalettes.length})
                  </button>
                  <button className={`filter-tab ${paletteFilter === 'favorites' ? 'active' : ''}`} onClick={() => setPaletteFilter('favorites')}>
                    <Star size={11} /> Favorites ({savedPalettes.filter((p) => p.isFavorite).length})
                  </button>
                </div>

                {/* Tag Filter Bar */}
                {allUniqueTags.length > 0 && (
                  <div className="tag-filter-bar">
                    <button
                      className={`tag-filter-btn ${activeTagFilter === null ? 'active' : ''}`}
                      onClick={() => setActiveTagFilter(null)}
                    >
                      All Tags
                    </button>
                    {allUniqueTags.map((tag) => (
                      <button
                        key={tag}
                        className={`tag-filter-btn ${activeTagFilter === tag ? 'active' : ''}`}
                        onClick={() => setActiveTagFilter(activeTagFilter === tag ? null : tag)}
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}

                {visiblePalettes.length === 0 ? (
                  <div className="empty-state">
                    {paletteFilter === 'favorites' ? 'No favorites yet. Star a palette to save it here.' : 'No palettes found.'}
                  </div>
                ) : (
                  <div className="palettes-list">
                    {visiblePalettes.map((pal) => (
                      <div key={pal.id} className={`palette-card ${pal.isFavorite ? 'is-favorite' : ''}`}>
                        <div className="palette-header">
                          <div style={{ flex: 1 }}>
                            <div className="palette-name-row">
                              {pal.isFavorite && <Star size={11} className="fav-star-inline" />}
                              <input
                                type="text"
                                value={pal.name}
                                onChange={(e) => handleRenamePalette(pal.id, e.target.value)}
                                className="palette-name-input"
                                placeholder="Palette name..."
                              />
                            </div>
                            <span className="palette-count">{pal.colors.length} colors</span>
                          </div>
                          <div className="palette-actions">
                            <button onClick={() => toggleFavorite(pal.id)} className={`icon-btn ${pal.isFavorite ? 'active-fav' : ''}`} title="Favorite">
                              <Star size={13} />
                            </button>
                            <button onClick={() => setExportingPalette(pal)} className="icon-btn" title="Export">
                              <FileCode size={13} />
                            </button>
                            <button onClick={() => handleDeletePalette(pal.id)} className="icon-btn danger" title="Delete">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {/* Tag Editor */}
                        <div className="tag-container">
                          {(pal.tags || []).map((tag, tIdx) => (
                            <span key={tIdx} className="tag-chip">
                              #{tag}
                              <button onClick={() => handleRemoveTag(pal.id, tag)} className="tag-delete-btn" title={`Remove tag #${tag}`}>
                                <X size={8} />
                              </button>
                            </span>
                          ))}
                          <input
                            type="text"
                            placeholder="+ Tag"
                            className="add-tag-input"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const input = e.currentTarget;
                                const val = input.value.trim().toLowerCase();
                                if (val) {
                                  handleCreateTag(pal.id, val);
                                  input.value = '';
                                }
                              }
                            }}
                          />
                        </div>

                        {/* Drag and Drop Colors Row */}
                        <div className="palette-color-row" onDragOver={handleDragOver}>
                          {pal.colors.map((col, cIdx) => (
                            <div
                              key={cIdx}
                              className="palette-color-block"
                              style={{
                                backgroundColor: col,
                                cursor: 'grab',
                                opacity: draggedColor && draggedColor.paletteId === pal.id && draggedColor.index === cIdx ? 0.35 : 1
                              }}
                              draggable={true}
                              onDragStart={() => handleDragStart(pal.id, cIdx)}
                              onDrop={() => handleDrop(pal.id, cIdx)}
                            >
                              <div className="color-block-hover">
                                <span onClick={() => { setActiveColor(col); handleCopy(col, `c-${pal.id}-${cIdx}`); }} className="color-hex-text" style={{ cursor: 'pointer' }}>
                                  {copiedType === `c-${pal.id}-${cIdx}` ? <Check size={8} /> : col}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>

            ) : activeTab === 'draw' ? (
              /* ─── DRAW ─── */
              <motion.div key="draw" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="tab-panel">
                <div className="utility-intro">
                  <div className="intro-icon bg-purple">
                    <Pencil size={22} />
                  </div>
                  <h3>Screen Drawing</h3>
                  <p>Draw, highlight, and annotate directly over your screen workspace.</p>
                  <div className="features-list">
                    <div className="feature-item"><span className="feature-dot" />Freehand pencil &amp; highlighter</div>
                    <div className="feature-item"><span className="feature-dot" />Arrows, rectangles, circles</div>
                    <div className="feature-item"><span className="feature-dot" />Text labels · Eraser · Undo/Redo</div>
                  </div>
                  <button onClick={() => setAppState('DRAW_MODE')} className="primary-action-btn bg-purple-btn">
                    Start Drawing
                  </button>
                </div>
              </motion.div>

            ) : (
              /* ─── MEASURE ─── */
              <motion.div key="measure" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="tab-panel">
                <div className="utility-intro">
                  <div className="intro-icon bg-cyan">
                    <Ruler size={22} />
                  </div>
                  <h3>Pixel Ruler</h3>
                  <p>Measure distances between any two points on screen with precision guides.</p>
                  <div className="features-list">
                    <div className="feature-item"><span className="feature-dot" />Click to place first point</div>
                    <div className="feature-item"><span className="feature-dot" />Click again to complete measurement</div>
                    <div className="feature-item"><span className="feature-dot" />Shows W · H · Diagonal distance</div>
                    <div className="feature-item"><span className="feature-dot" />Right-click to cancel · Save multiple</div>
                  </div>
                  <button onClick={() => setAppState('MEASURE_MODE')} className="primary-action-btn bg-cyan-btn">
                    Start Measuring
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
