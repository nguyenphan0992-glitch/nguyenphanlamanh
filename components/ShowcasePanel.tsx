import React, { useRef, useState } from 'react';
import { AppState, GeneratedBanner, StyleCategory, GenerationSettings } from '../types';
import { Icons } from '../constants';
import { Button } from './UI/Button';

interface ShowcasePanelProps {
  state: AppState;
  updateState: (updates: Partial<AppState>) => void;
  onRegenerateSingle: (id: string, customPrompt: string) => void;
}

// Helper to determine overlay styles based on category
const getOverlayStyle = (category: StyleCategory, fontFamily: string) => {
  const font = fontFamily !== 'Auto' ? fontFamily : 'Inter';
  
  const baseStyle: React.CSSProperties = {
    fontFamily: font,
    position: 'absolute',
    padding: '20px',
    boxSizing: 'border-box',
    width: '100%',
    height: '100%',
    top: 0,
    left: 0,
    display: 'flex',
    flexDirection: 'column',
    pointerEvents: 'none', // Allow clicks to pass through to image/controls if needed
  };

  switch (category) {
    case StyleCategory.ELEGANT:
      return {
        ...baseStyle,
        justifyContent: 'flex-end',
        alignItems: 'center',
        textAlign: 'center' as const,
        paddingBottom: '40px',
        color: '#fff',
        textShadow: '0 2px 10px rgba(0,0,0,0.5)',
      };
    case StyleCategory.PLAYFUL:
      return {
        ...baseStyle,
        justifyContent: 'center',
        alignItems: 'flex-start',
        textAlign: 'left' as const,
        paddingLeft: '30px',
        color: '#fff',
        transform: 'rotate(-2deg)',
      };
    case StyleCategory.BOLD:
      return {
        ...baseStyle,
        justifyContent: 'center',
        alignItems: 'center',
        textAlign: 'center' as const,
        color: '#fff',
        textTransform: 'uppercase' as const,
      };
    case StyleCategory.MODERN:
      return {
        ...baseStyle,
        justifyContent: 'flex-end',
        alignItems: 'flex-start',
        textAlign: 'left' as const,
        padding: '30px',
        color: '#fff',
      };
    case StyleCategory.RETRO:
        return {
          ...baseStyle,
          justifyContent: 'center',
          alignItems: 'center',
          textAlign: 'center' as const,
          color: '#fef3c7', // amber-100
        };
    case StyleCategory.IMPACT:
      return {
        ...baseStyle,
        justifyContent: 'center',
        alignItems: 'center',
        textAlign: 'center' as const,
        color: '#fff',
        textTransform: 'uppercase' as const,
        letterSpacing: '2px',
      };
    default: // AUTO
      return {
        ...baseStyle,
        justifyContent: 'flex-end',
        alignItems: 'flex-start',
        textAlign: 'left' as const,
        padding: '30px',
        color: '#fff',
      };
  }
};

export const ShowcasePanel: React.FC<ShowcasePanelProps> = ({ state, updateState, onRegenerateSingle }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Viewport State
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });

  // Pan/Zoom Handlers
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const s = Math.exp(-e.deltaY * 0.001);
      setScale(prev => Math.min(Math.max(prev * s, 0.1), 5));
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 1 || e.shiftKey || (e.buttons === 1)) {
        setIsPanning(true);
        setLastMousePos({ x: e.clientX, y: e.clientY });
        containerRef.current?.style.setProperty('cursor', 'grabbing');
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    const deltaX = e.clientX - lastMousePos.x;
    const deltaY = e.clientY - lastMousePos.y;
    setPan(prev => ({ x: prev.x + deltaX, y: prev.y + deltaY }));
    setLastMousePos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    containerRef.current?.style.removeProperty('cursor');
  };

  const resetView = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  // Regeneration state per card
  const [regenPrompt, setRegenPrompt] = useState<{[key: string]: string}>({});
  const [regenLoading, setRegenLoading] = useState<{[key: string]: boolean}>({});

  const handleRegenClick = async (banner: GeneratedBanner) => {
    const prompt = regenPrompt[banner.id] || "Improve details";
    setRegenLoading(prev => ({ ...prev, [banner.id]: true }));
    try {
        await onRegenerateSingle(banner.id, prompt);
    } finally {
        setRegenLoading(prev => ({ ...prev, [banner.id]: false }));
    }
  };

  /**
   * Composites the image and text onto a canvas for download.
   */
  const downloadImage = async (banner: GeneratedBanner, filename: string) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = banner.imageUrl;

    img.onload = () => {
        // Set canvas to match image size
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;

        // 1. Draw Background
        ctx.drawImage(img, 0, 0);

        // 2. Draw Text (Simple approximation of CSS styles)
        // Note: Replicating exact CSS in Canvas is complex. This is a robust approximation.
        const settings = banner.settings;
        const fontName = settings.fontFamily !== 'Auto' ? settings.fontFamily : 'Arial';
        
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // Shadow for readability
        ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
        ctx.shadowBlur = 15;

        const w = canvas.width;
        const h = canvas.height;
        const cx = w / 2;
        const cy = h / 2;

        // Font sizes scaled to image width
        const brandSize = w * 0.04;
        const tagSize = w * 0.08;
        const ctaSize = w * 0.035;

        // Position Logic based on Style
        let textY = cy; // Default center
        if (settings.styleCategory === StyleCategory.ELEGANT || settings.styleCategory === StyleCategory.MODERN) {
            textY = h * 0.8; // Bottom
        } else if (settings.styleCategory === StyleCategory.IMPACT) {
            textY = cy; // Center
        }

        // Draw Brand
        ctx.font = `bold ${brandSize}px "${fontName}"`;
        if (settings.styleCategory === StyleCategory.MODERN) {
            ctx.textAlign = 'left';
            ctx.fillText(settings.brandName.toUpperCase(), w * 0.05, h * 0.08);
        } else {
             ctx.textAlign = 'center';
             ctx.fillText(settings.brandName.toUpperCase(), cx, textY - tagSize * 1.5);
        }
        
        // Draw Tagline
        ctx.font = `800 ${tagSize}px "${fontName}"`;
        if (settings.styleCategory === StyleCategory.MODERN) {
            ctx.textAlign = 'left';
            ctx.fillText(settings.generatedTagline, w * 0.05, textY);
        } else {
             ctx.textAlign = 'center';
             ctx.fillText(settings.generatedTagline, cx, textY);
        }

        // Draw CTA
        ctx.font = `bold ${ctaSize}px "${fontName}"`;
        // Draw Button Box
        const textMetrics = ctx.measureText(settings.generatedCTA);
        const padding = 20;
        const bw = textMetrics.width + padding * 2;
        const bh = ctaSize * 1.8;
        
        let bx = cx - bw/2;
        let by = textY + tagSize;
        
        if (settings.styleCategory === StyleCategory.MODERN) {
             bx = w * 0.05;
             ctx.textAlign = 'left';
        }

        ctx.fillStyle = '#dc2626'; // Red-600
        ctx.shadowBlur = 0; // Remove shadow for box
        ctx.fillRect(bx, by, bw, bh);

        ctx.fillStyle = 'white';
        if (settings.styleCategory === StyleCategory.MODERN) {
             ctx.fillText(settings.generatedCTA, bx + padding, by + bh/2);
        } else {
             ctx.fillText(settings.generatedCTA, cx, by + bh/2);
        }

        // Trigger Download
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
  };

  return (
    <div className="flex-1 h-full relative bg-[#121214] overflow-hidden flex flex-col">
      {/* Canvas Toolbar */}
      <div className="absolute top-4 left-4 z-10 flex gap-2 bg-zinc-900/90 backdrop-blur p-2 rounded-lg border border-zinc-700 shadow-xl">
        <button onClick={() => setScale(s => s + 0.1)} className="p-2 hover:bg-zinc-800 rounded text-zinc-300"><Icons.ZoomIn className="w-5 h-5"/></button>
        <span className="p-2 text-xs font-mono text-zinc-400 flex items-center">{Math.round(scale * 100)}%</span>
        <button onClick={() => setScale(s => s - 0.1)} className="p-2 hover:bg-zinc-800 rounded text-zinc-300"><Icons.ZoomOut className="w-5 h-5"/></button>
        <div className="w-px bg-zinc-700 mx-1"></div>
        <button onClick={resetView} className="p-2 hover:bg-zinc-800 rounded text-zinc-300"><Icons.Maximize2 className="w-5 h-5"/></button>
      </div>

      <div className="absolute top-4 right-4 z-10 text-zinc-500 text-xs pointer-events-none">
        Hold Click to Pan • Scroll to Zoom (w/ Ctrl)
      </div>

      {/* Infinite Canvas */}
      <div 
        ref={containerRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <div 
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: 'center center',
            transition: isPanning ? 'none' : 'transform 0.1s ease-out'
          }}
          className="w-full h-full flex items-center justify-center min-w-[200vw] min-h-[200vh] -ml-[50vw] -mt-[50vh]"
        >
          {state.generatedBanners.length === 0 ? (
            <div className="text-center text-zinc-600">
               <Icons.Layout className="w-24 h-24 mx-auto mb-4 opacity-20" />
               <p className="text-xl font-medium">Your Canvas is Empty</p>
               <p className="text-sm">Configure settings on the left to start generating.</p>
            </div>
          ) : (
            <div className="grid gap-8 p-20" style={{
                gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
                width: '80%', 
            }}>
                {state.generatedBanners.map((banner) => {
                    const overlayStyle = getOverlayStyle(banner.settings.styleCategory, banner.settings.fontFamily);
                    
                    return (
                        <div key={banner.id} className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl transition-all hover:border-zinc-600 group">
                            {/* Header info */}
                            <div className="px-4 py-2 border-b border-zinc-800 flex justify-between items-center bg-zinc-950">
                                <span className="text-xs text-zinc-500 font-mono">ID: {banner.id.slice(0, 8)}</span>
                                <div className="flex gap-1">
                                    <button onClick={() => downloadImage(banner, `nguyenphanmkt-${banner.id}.png`)} className="p-1.5 hover:bg-zinc-800 rounded text-zinc-400 hover:text-white" title="Download merged image">
                                        <Icons.Download className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Image Container + Overlay */}
                            <div className="relative overflow-hidden group-hover:shadow-2xl">
                                <img src={banner.imageUrl} alt="Generated Banner" className="w-full h-auto block" />
                                
                                {/* HTML Text Overlay */}
                                <div style={overlayStyle}>
                                    {banner.settings.brandName && (
                                        <div className="mb-2 text-sm font-bold tracking-widest opacity-90 drop-shadow-md">
                                            {banner.settings.brandName.toUpperCase()}
                                        </div>
                                    )}
                                    <div className="text-3xl font-extrabold leading-tight mb-4 drop-shadow-lg max-w-[90%]">
                                        {banner.settings.generatedTagline}
                                    </div>
                                    <div className="px-6 py-2 bg-red-600 text-white font-bold rounded-full shadow-lg text-sm tracking-wide">
                                        {banner.settings.generatedCTA}
                                    </div>
                                </div>
                            </div>

                            {/* Action / Regen */}
                            <div className="p-4 bg-zinc-950 space-y-3">
                                <div className="flex items-center gap-2">
                                    <input 
                                        type="text" 
                                        placeholder="Regenerate background (e.g. Darker)"
                                        className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-300 focus:border-red-600 focus:outline-none"
                                        value={regenPrompt[banner.id] || ''}
                                        onChange={(e) => setRegenPrompt(prev => ({...prev, [banner.id]: e.target.value}))}
                                    />
                                    <Button 
                                        size="sm" 
                                        variant="secondary"
                                        isLoading={regenLoading[banner.id]}
                                        onClick={() => handleRegenClick(banner)}
                                        disabled={state.isGenerating}
                                    >
                                        <Icons.Wand2 className="w-3 h-3" />
                                    </Button>
                                </div>
                                <div className="flex flex-wrap gap-2 text-[10px] text-zinc-500">
                                    <span className="px-2 py-1 bg-zinc-900 rounded border border-zinc-800">{banner.settings.styleCategory}</span>
                                    <span className="px-2 py-1 bg-zinc-900 rounded border border-zinc-800">{banner.settings.fontFamily || 'Auto'}</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};