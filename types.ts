
export enum MediaType {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  AUDIO = 'AUDIO'
}

export interface GeneratedContent {
  id: string;
  type: MediaType;
  url: string;
  prompt: string;
  timestamp: number;
}

export interface GenerationSettings {
  quality: 'standard' | 'high';
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
  includeAudio: boolean;
}

// Define the global AIStudio interface and update the Window interface.
// Using 'readonly' and the named 'AIStudio' type ensures compatibility with pre-existing global declarations.
declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }

  interface Window {
    readonly aistudio: AIStudio;
    webkitAudioContext: typeof AudioContext;
  }
}
