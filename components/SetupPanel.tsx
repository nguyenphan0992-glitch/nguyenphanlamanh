import React, { useCallback } from 'react';
import { AppState, ImageAsset, StyleCategory, AspectRatio, GenerationSettings } from '../types';
import { Icons } from '../constants';
import { Button } from './UI/Button';
import { generateSmartCopy } from '../services/geminiService';

interface SetupPanelProps {
  state: AppState;
  updateState: (updates: Partial<AppState>) => void;
  onGenerate: () => void;
  onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExport: () => void;
}

// List of Vietnamese-safe fonts to suggest to AI
const VIETNAMESE_FONTS = [
    { value: 'Auto', label: 'Tự động (AI chọn font đẹp)' },
    { value: 'Roboto', label: 'Roboto (Hiện đại, An toàn)' },
    { value: 'Montserrat', label: 'Montserrat (Tròn trịa, Hình học)' },
    { value: 'Playfair Display', label: 'Playfair Display (Sang trọng, Serif)' },
    { value: 'Merriweather', label: 'Merriweather (Cổ điển, Dễ đọc)' },
    { value: 'Dancing Script', label: 'Dancing Script (Viết tay, Mềm mại)' },
    { value: 'Anton', label: 'Anton (Đậm, Ấn tượng mạnh)' },
    { value: 'Oswald', label: 'Oswald (Cao, Hiện đại)' },
    { value: 'Comfortaa', label: 'Comfortaa (Bo tròn, Dễ thương)' }
];

// Helper to optimize image: Resize to max 1024px & Compress to JPEG
const processFileToAsset = (file: File): Promise<ImageAsset> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const MAX_DIM = 1024; // Limit dimension to reduce payload size significantly

        // Calculate new dimensions
        if (width > height) {
          if (width > MAX_DIM) {
            height *= MAX_DIM / width;
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width *= MAX_DIM / height;
            height = MAX_DIM;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            // Convert to JPEG with 0.85 quality for optimal balance of size/quality
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            resolve({
                id: crypto.randomUUID(),
                data: dataUrl.split(',')[1], // Remove 'data:image/jpeg;base64,'
                mimeType: 'image/jpeg',
                source: 'upload'
            });
        } else {
            // Fallback if canvas context fails (rare)
             resolve({
                id: crypto.randomUUID(),
                data: (e.target?.result as string).split(',')[1],
                mimeType: file.type,
                source: 'upload'
            });
        }
      };
    };
    reader.readAsDataURL(file);
  });
};

export const SetupPanel: React.FC<SetupPanelProps> = ({ state, updateState, onGenerate, onImport, onExport }) => {
  
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'reference' | 'product') => {
    if (e.target.files) {
      const files = Array.from(e.target.files) as File[];
      const newAssets: ImageAsset[] = [];
      
      // Process images sequentially to avoid browser lag
      for (const file of files) {
          const asset = await processFileToAsset(file);
          newAssets.push(asset);
      }
          
      if (target === 'reference') {
        updateState({ referenceImages: [...state.referenceImages, ...newAssets] });
      } else {
        updateState({ productImages: [...state.productImages, ...newAssets] });
      }
    }
  };

  const removeImage = (id: string, target: 'reference' | 'product') => {
    if (target === 'reference') {
      updateState({ referenceImages: state.referenceImages.filter(img => img.id !== id) });
    } else {
      updateState({ productImages: state.productImages.filter(img => img.id !== id) });
    }
  };

  const handlePaste = useCallback((e: ClipboardEvent) => {
    // This would be attached to window, implemented in App.tsx typically, 
    // but here we can add a paste button or area if needed.
    // For now, reliance on file upload input is safer for this scoped component.
  }, []);

  const handleSmartCopy = async () => {
    if (state.productImages.length === 0 && !state.settings.productName) {
      alert("Vui lòng cung cấp ít nhất một ảnh sản phẩm hoặc tên sản phẩm để AI phân tích.");
      return;
    }
    updateState({ isAnalyzing: true });
    try {
      const copy = await generateSmartCopy(
        state.productImages,
        state.settings.brandName,
        state.settings.productName,
        state.settings.contextDesc
      );
      updateState({
        settings: {
          ...state.settings,
          generatedTagline: copy.tagline,
          generatedCTA: copy.cta
        }
      });
    } finally {
      updateState({ isAnalyzing: false });
    }
  };

  const updateSetting = (key: keyof GenerationSettings, value: any) => {
    updateState({
      settings: { ...state.settings, [key]: value }
    });
  };

  return (
    <div className="w-[400px] h-full bg-zinc-900 border-r border-zinc-800 flex flex-col shrink-0">
      {/* Header */}
      <div className="p-4 border-b border-zinc-800 bg-zinc-950 flex justify-between items-center">
        <h1 className="text-xl font-bold text-red-600 flex items-center gap-2">
          <Icons.Layout className="w-5 h-5" />
          Nguyên Phan MKT
        </h1>
        <div className="flex gap-2">
            <label className="cursor-pointer text-zinc-400 hover:text-white" title="Import JSON">
                <Icons.FolderOpen className="w-5 h-5" />
                <input type="file" accept=".json" onChange={onImport} className="hidden" />
            </label>
            <button onClick={onExport} className="text-zinc-400 hover:text-white" title="Export JSON">
                <Icons.Save className="w-5 h-5" />
            </button>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        
        {/* 1. Reference Section */}
        <section>
          <h2 className="text-sm font-semibold text-zinc-400 mb-3 uppercase tracking-wider flex items-center gap-2">
            <Icons.Image className="w-4 h-4" /> References (Style)
          </h2>
          <div className="grid grid-cols-3 gap-2 mb-2">
            {state.referenceImages.map(img => (
              <div key={img.id} className="relative group aspect-square bg-zinc-800 rounded-md overflow-hidden border border-zinc-700">
                <img src={`data:${img.mimeType};base64,${img.data}`} className="w-full h-full object-cover" />
                <button onClick={() => removeImage(img.id, 'reference')} className="absolute top-1 right-1 bg-black/70 p-1 rounded-full text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Icons.Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            <label className="aspect-square bg-zinc-950 border border-dashed border-zinc-700 rounded-md flex flex-col items-center justify-center text-zinc-500 hover:border-red-500 hover:text-red-500 cursor-pointer transition-colors">
              <Icons.Upload className="w-5 h-5 mb-1" />
              <span className="text-[10px]">Upload</span>
              <input type="file" multiple onChange={(e) => handleFileUpload(e, 'reference')} className="hidden" />
            </label>
          </div>
          <p className="text-xs text-zinc-500">Hỗ trợ Paste ảnh (Ctrl+V) trực tiếp.</p>
        </section>

        {/* 2. Product Assets */}
        <section>
          <h2 className="text-sm font-semibold text-zinc-400 mb-3 uppercase tracking-wider flex items-center gap-2">
            <Icons.Settings className="w-4 h-4" /> Product Assets
          </h2>
          <div className="grid grid-cols-3 gap-2 mb-2">
            {state.productImages.map(img => (
              <div key={img.id} className="relative group aspect-square bg-zinc-800 rounded-md overflow-hidden border border-zinc-700">
                <img src={`data:${img.mimeType};base64,${img.data}`} className="w-full h-full object-contain" />
                <button onClick={() => removeImage(img.id, 'product')} className="absolute top-1 right-1 bg-black/70 p-1 rounded-full text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Icons.Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            <label className="aspect-square bg-zinc-950 border border-dashed border-zinc-700 rounded-md flex flex-col items-center justify-center text-zinc-500 hover:border-red-500 hover:text-red-500 cursor-pointer transition-colors">
              <Icons.Upload className="w-5 h-5 mb-1" />
              <span className="text-[10px]">Asset</span>
              <input type="file" multiple onChange={(e) => handleFileUpload(e, 'product')} className="hidden" />
            </label>
          </div>
        </section>

        {/* 3. Context & Copy */}
        <section className="space-y-3">
            <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                <Icons.Type className="w-4 h-4" /> Context & Copy
            </h2>
            <div className="space-y-2">
                <input 
                    type="text" 
                    placeholder="Tên Thương Hiệu (Brand Name)"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm focus:border-red-600 focus:outline-none"
                    value={state.settings.brandName}
                    onChange={e => updateSetting('brandName', e.target.value)}
                />
                <input 
                    type="text" 
                    placeholder="Tên Sản Phẩm (Product Name)"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm focus:border-red-600 focus:outline-none"
                    value={state.settings.productName}
                    onChange={e => updateSetting('productName', e.target.value)}
                />
                <textarea 
                    placeholder="Mô tả bối cảnh (Ví dụ: Khuyến mãi mùa hè, sang trọng, ấm cúng...)"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm focus:border-red-600 focus:outline-none h-20 resize-none"
                    value={state.settings.contextDesc}
                    onChange={e => updateSetting('contextDesc', e.target.value)}
                />
                
                <div className="relative">
                    <Button 
                        size="sm" 
                        variant="outline" 
                        className="w-full mb-2" 
                        onClick={handleSmartCopy}
                        isLoading={state.isAnalyzing}
                        leftIcon={<Icons.Wand2 className="w-3 h-3" />}
                    >
                        Tự Động Tạo Nội Dung (AI)
                    </Button>
                </div>

                <div className="grid grid-cols-1 gap-2">
                    <input 
                        type="text" 
                        placeholder="Tagline (Tự tạo hoặc nhập tay)"
                        className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm text-red-400 placeholder-zinc-600 focus:border-red-600 focus:outline-none"
                        value={state.settings.generatedTagline}
                        onChange={e => updateSetting('generatedTagline', e.target.value)}
                    />
                    <input 
                        type="text" 
                        placeholder="CTA (Tự tạo hoặc nhập tay)"
                        className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm text-red-400 placeholder-zinc-600 focus:border-red-600 focus:outline-none"
                        value={state.settings.generatedCTA}
                        onChange={e => updateSetting('generatedCTA', e.target.value)}
                    />
                </div>
            </div>
        </section>

        {/* 4. Configuration */}
        <section className="space-y-3">
            <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                <Icons.Settings className="w-4 h-4" /> Configuration
            </h2>
            
            <div className="space-y-2">
                <div>
                    <label className="text-xs text-zinc-500 mb-1 block">Global Prompt Tweaks</label>
                    <input 
                        type="text" 
                        placeholder="VD: Thêm ánh sáng neon, làm tối nền..."
                        className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm focus:border-red-600 focus:outline-none"
                        value={state.settings.globalPrompt}
                        onChange={e => updateSetting('globalPrompt', e.target.value)}
                    />
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label className="text-xs text-zinc-500 mb-1 block">Style</label>
                        <select 
                            className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-2 text-sm focus:border-red-600 focus:outline-none"
                            value={state.settings.styleCategory}
                            onChange={e => updateSetting('styleCategory', e.target.value)}
                        >
                            {Object.values(StyleCategory).map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs text-zinc-500 mb-1 block">Font (Hỗ trợ tiếng Việt)</label>
                        <select 
                            className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-2 text-sm focus:border-red-600 focus:outline-none"
                            value={state.settings.fontFamily || 'Auto'}
                            onChange={e => updateSetting('fontFamily', e.target.value)}
                        >
                            {VIETNAMESE_FONTS.map(font => (
                                <option key={font.value} value={font.value}>{font.label}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div>
                    <label className="text-xs text-zinc-500 mb-1 block">Tỉ lệ (Aspect Ratio)</label>
                    <select 
                        className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-2 text-sm focus:border-red-600 focus:outline-none"
                        value={state.settings.aspectRatio}
                        onChange={e => updateSetting('aspectRatio', e.target.value)}
                    >
                            <option value="1:1">1:1 Vuông</option>
                            <option value="9:16">9:16 Story</option>
                            <option value="16:9">16:9 Ngang</option>
                            <option value="4:3">4:3 Chuẩn</option>
                    </select>
                </div>
                
                <div>
                    <label className="text-xs text-zinc-500 mb-1 block">Số lượng biến thể: {state.settings.variantCount}</label>
                    <input 
                        type="range" 
                        min="1" 
                        max="5" 
                        step="1"
                        className="w-full accent-red-600 h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                        value={state.settings.variantCount}
                        onChange={e => updateSetting('variantCount', parseInt(e.target.value))}
                    />
                </div>
            </div>
        </section>

      </div>

      {/* Footer Action */}
      <div className="p-4 border-t border-zinc-800 bg-zinc-950">
        <Button 
            className="w-full py-3 text-lg font-bold shadow-lg shadow-red-900/20" 
            onClick={onGenerate}
            isLoading={state.isGenerating}
            disabled={state.referenceImages.length === 0 && state.productImages.length === 0}
            leftIcon={<Icons.Wand2 className="w-5 h-5" />}
        >
            TẠO BANNER
        </Button>
      </div>
    </div>
  );
};
