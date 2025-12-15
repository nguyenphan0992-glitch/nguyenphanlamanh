import React, { useState, useEffect } from 'react';
import { SetupPanel } from './components/SetupPanel';
import { ShowcasePanel } from './components/ShowcasePanel';
import { AppState, INITIAL_STATE, GeneratedBanner } from './types';
import { generateBannerImage } from './services/geminiService';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(INITIAL_STATE);

  const updateState = (updates: Partial<AppState>) => {
    setState(prev => ({ ...prev, ...updates }));
  };

  // Check for API Key on mount
  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio && window.aistudio.hasSelectedApiKey) {
        try {
          const hasKey = await window.aistudio.hasSelectedApiKey();
          if (!hasKey && window.aistudio.openSelectKey) {
            await window.aistudio.openSelectKey();
          }
        } catch (e) {
          console.error("Key selection check failed", e);
        }
      }
    };
    checkKey();
  }, []);

  // Optimized Image Processor for Paste
  const processBlobToAsset = (blob: File | Blob): Promise<{data: string, mimeType: string}> => {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new Image();
          img.src = e.target?.result as string;
          img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;
            const MAX_DIM = 1024; // Limit to 1024px
    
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
                // Compress to JPEG 0.85
                const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
                resolve({
                    data: dataUrl.split(',')[1],
                    mimeType: 'image/jpeg'
                });
            } else {
                resolve({
                    data: (e.target?.result as string).split(',')[1],
                    mimeType: blob.type
                });
            }
          };
        };
        reader.readAsDataURL(blob);
    });
  };

  // Global Clipboard Paste Handler
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
        const items = e.clipboardData?.items;
        if (!items) return;

        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                const blob = items[i].getAsFile();
                if (blob) {
                    const optimized = await processBlobToAsset(blob);
                    const newAsset = {
                        id: crypto.randomUUID(),
                        data: optimized.data,
                        mimeType: optimized.mimeType,
                        source: 'clipboard' as const
                    };
                    updateState({ referenceImages: [...state.referenceImages, newAsset] });
                }
            }
        }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [state.referenceImages]);

  const handleGenerate = async () => {
    if (state.referenceImages.length === 0 && state.productImages.length === 0) return;

    // Ensure valid key before starting
    if (window.aistudio && window.aistudio.hasSelectedApiKey) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        if(!hasKey) {
             await window.aistudio.openSelectKey();
        }
    }

    updateState({ isGenerating: true });
    
    const count = state.settings.variantCount;
    
    try {
        const newBanners: GeneratedBanner[] = [];
        
        // Loop for variants
        for(let i=0; i<count; i++) {
             const base64Image = await generateBannerImage(state, `Variation ${i+1}`);
             
             newBanners.push({
                 id: crypto.randomUUID(),
                 imageUrl: base64Image,
                 promptUsed: state.settings.globalPrompt,
                 timestamp: Date.now(),
                 settings: state.settings
             });
        }

        updateState({ 
            generatedBanners: [...newBanners, ...state.generatedBanners],
            isGenerating: false 
        });

    } catch (error: any) {
        console.error("Generation failed", error);
        updateState({ isGenerating: false });

        // Robust handling for Permission (403) and Not Found (404) errors
        const errString = JSON.stringify(error);
        const errMessage = error.message || "";
        
        const isPermissionDenied = errMessage.includes("PERMISSION_DENIED") || 
                                   errString.includes("PERMISSION_DENIED") || 
                                   error.status === 403 || 
                                   error.code === 403;

        const isNotFound = errMessage.includes("Requested entity was not found");

        if (isPermissionDenied || isNotFound) {
             alert("Lỗi quyền truy cập (Access Denied) hoặc Model không tìm thấy.\n\nVui lòng đảm bảo bạn đã chọn một API Key hợp lệ và có quyền truy cập model.");
             if(window.aistudio && window.aistudio.openSelectKey) {
                 await window.aistudio.openSelectKey();
             }
        } else {
             alert(`Quá trình tạo ảnh thất bại: ${errMessage}.\nVui lòng kiểm tra lại đầu vào và thử lại.`);
        }
    }
  };

  const handleRegenerateSingle = async (id: string, customPrompt: string) => {
    const original = state.generatedBanners.find(b => b.id === id);
    if (!original) return;

    try {
        const base64Image = await generateBannerImage(state, customPrompt);
        
        const newBanner: GeneratedBanner = {
            id: crypto.randomUUID(),
            imageUrl: base64Image,
            promptUsed: customPrompt,
            timestamp: Date.now(),
            settings: state.settings
        };
        
        updateState({ generatedBanners: [newBanner, ...state.generatedBanners] });
    } catch (error: any) {
        console.error("Regeneration failed", error);
        
        const errString = JSON.stringify(error);
        const errMessage = error.message || "";
        const isPermissionDenied = errMessage.includes("PERMISSION_DENIED") || errString.includes("PERMISSION_DENIED") || error.code === 403;

        if (isPermissionDenied) {
             alert("Lỗi quyền truy cập (Permission Denied). Vui lòng kiểm tra API Key.");
             if(window.aistudio && window.aistudio.openSelectKey) {
                 await window.aistudio.openSelectKey();
             }
        } else {
            alert("Không thể chỉnh sửa ảnh. Vui lòng xem console để biết chi tiết.");
        }
    }
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(state);
    const blob = new Blob([dataStr], {type: "application/json"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nguyenphanmkt-session-${new Date().toISOString()}.json`;
    link.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const json = JSON.parse(event.target?.result as string);
            if (json.settings && json.referenceImages) {
                setState(json);
            } else {
                alert("File JSON không hợp lệ");
            }
        } catch (err) {
            alert("Không thể đọc file JSON");
        }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden text-zinc-200 font-sans">
        <SetupPanel 
            state={state} 
            updateState={updateState} 
            onGenerate={handleGenerate}
            onImport={handleImport}
            onExport={handleExport}
        />
        <ShowcasePanel 
            state={state} 
            updateState={updateState} 
            onRegenerateSingle={handleRegenerateSingle}
        />
        
        {/* Warning if no key environment is detected (useful for dev) */}
        {!process.env.API_KEY && !window.aistudio && (
             <div className="fixed bottom-4 right-4 bg-red-900/80 p-4 rounded text-xs max-w-sm border border-red-500 z-50">
                Cảnh báo: Chưa tìm thấy API_KEY trong môi trường.
             </div>
        )}
    </div>
  );
};

export default App;