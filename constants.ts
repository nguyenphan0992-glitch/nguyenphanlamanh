import { LucideIcon, Image, Type, Palette, Layout, Settings, Wand2, Download, Upload, Trash2, Maximize2, ZoomIn, ZoomOut, Save, FolderOpen, Copy, Check } from 'lucide-react';

// Using lucide-react icons
export const Icons = {
  Image,
  Type,
  Palette,
  Layout,
  Settings,
  Wand2,
  Download,
  Upload,
  Trash2,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Save,
  FolderOpen,
  Copy,
  Check
};

export const GENERATION_MODEL = 'gemini-3-pro-image-preview'; // High quality. Requires valid PAID API Key (billing enabled).
export const FALLBACK_MODEL = 'gemini-2.5-flash-image'; // Standard model, used if Pro is permission-denied
export const ANALYSIS_MODEL = 'gemini-2.5-flash'; // For copywriter