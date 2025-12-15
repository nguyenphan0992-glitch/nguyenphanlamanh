export type AspectRatio = '1:1' | '9:16' | '16:9' | '4:3' | '3:4';

export enum StyleCategory {
  ELEGANT = 'Elegant & Serif',
  PLAYFUL = 'Playful & Handwritten',
  BOLD = 'Bold & Display',
  MODERN = 'Modern & Sans-serif',
  RETRO = 'Retro & Vintage',
  IMPACT = 'High Impact',
  AUTO = 'Auto Detect'
}

export interface ImageAsset {
  id: string;
  data: string; // Base64
  mimeType: string;
  source: 'upload' | 'clipboard';
}

export interface GeneratedBanner {
  id: string;
  imageUrl: string;
  promptUsed: string;
  timestamp: number;
  settings: GenerationSettings;
}

export interface GenerationSettings {
  brandName: string;
  productName: string;
  contextDesc: string;
  generatedTagline: string;
  generatedCTA: string;
  globalPrompt: string;
  styleCategory: StyleCategory;
  aspectRatio: AspectRatio;
  variantCount: number;
  fontFamily: string; // New field for Font selection
}

export interface AppState {
  referenceImages: ImageAsset[];
  productImages: ImageAsset[];
  settings: GenerationSettings;
  generatedBanners: GeneratedBanner[];
  isGenerating: boolean;
  isAnalyzing: boolean; // For smart copywriter
}

export const DEFAULT_SETTINGS: GenerationSettings = {
  brandName: '',
  productName: '',
  contextDesc: '',
  generatedTagline: '',
  generatedCTA: '',
  globalPrompt: '',
  styleCategory: StyleCategory.AUTO,
  aspectRatio: '1:1',
  variantCount: 1,
  fontFamily: 'Auto', // Default
};

export const INITIAL_STATE: AppState = {
  referenceImages: [],
  productImages: [],
  settings: DEFAULT_SETTINGS,
  generatedBanners: [],
  isGenerating: false,
  isAnalyzing: false,
};