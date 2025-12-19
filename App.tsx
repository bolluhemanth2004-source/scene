
import React, { useState, useEffect, useRef } from 'react';
import { geminiService, decodeAudioData } from './services/geminiService';
import { GeneratedContent, MediaType, GenerationSettings } from './types';
import { DEFAULT_PROMPT, PEACEFUL_SUGGESTIONS, ASPECT_RATIOS } from './constants';
import LoadingOverlay from './components/LoadingOverlay';

const App: React.FC = () => {
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [settings, setSettings] = useState<GenerationSettings>({
    quality: 'standard',
    aspectRatio: '16:9',
    includeAudio: false,
  });
  const [gallery, setGallery] = useState<GeneratedContent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'image' | 'video'>('image');
  const [showKeyModal, setShowKeyModal] = useState(false);
  
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    // Initial setup or loading local gallery
    const saved = localStorage.getItem('serenity_gallery');
    if (saved) setGallery(JSON.parse(saved));
  }, []);

  const saveToGallery = (type: MediaType, url: string, promptUsed: string) => {
    const newItem: GeneratedContent = {
      id: Date.now().toString(),
      type,
      url,
      prompt: promptUsed,
      timestamp: Date.now(),
    };
    const newGallery = [newItem, ...gallery];
    setGallery(newGallery);
    localStorage.setItem('serenity_gallery', JSON.stringify(newGallery));
  };

  const checkAndOpenKeyModal = async () => {
    if (typeof window.aistudio !== 'undefined') {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      if (!hasKey) {
        await window.aistudio.openSelectKey();
        return true;
      }
    }
    return true;
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setIsLoading(true);

    try {
      if (settings.quality === 'high' || activeTab === 'video') {
        await checkAndOpenKeyModal();
      }

      let generatedUrl = '';
      if (activeTab === 'image') {
        generatedUrl = await geminiService.generateImage(prompt, settings.quality, settings.aspectRatio);
        saveToGallery(MediaType.IMAGE, generatedUrl, prompt);
      } else {
        // Video only supports 16:9 or 9:16
        const videoRatio = settings.aspectRatio === '9:16' ? '9:16' : '16:9';
        generatedUrl = await geminiService.generateVideo(prompt, videoRatio);
        saveToGallery(MediaType.VIDEO, generatedUrl, prompt);
      }

      if (settings.includeAudio) {
        handlePlayNarration();
      }
    } catch (error: any) {
      console.error("Generation failed", error);
      if (error.message === "KEY_RESET_REQUIRED") {
        await window.aistudio.openSelectKey();
      } else {
        alert("Something went wrong during generation. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlayNarration = async () => {
    try {
      const audioBytes = await geminiService.generateNarration(prompt);
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
      }
      const ctx = audioContextRef.current;
      const buffer = await decodeAudioData(audioBytes, ctx, 24000, 1);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
    } catch (err) {
      console.error("Audio playback error", err);
    }
  };

  const removeFromGallery = (id: string) => {
    const newGallery = gallery.filter(item => item.id !== id);
    setGallery(newGallery);
    localStorage.setItem('serenity_gallery', JSON.stringify(newGallery));
  };

  return (
    <div className="min-h-screen flex flex-col font-sans">
      <LoadingOverlay isLoading={isLoading} />

      {/* Hero Header */}
      <header className="relative py-16 px-4 bg-gradient-to-b from-slate-800 to-slate-900 text-center overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500 rounded-full blur-[120px] animate-pulse"></div>
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-teal-500 rounded-full blur-[120px] animate-pulse delay-700"></div>
        </div>
        
        <div className="relative z-10 max-w-4xl mx-auto">
          <h1 className="text-5xl md:text-7xl font-serif font-bold mb-4 tracking-tight">
            Serenity <span className="text-indigo-400">Scape</span>
          </h1>
          <p className="text-slate-400 text-lg md:text-xl font-light max-w-2xl mx-auto italic">
            "In every walk with nature one receives far more than he seeks."
          </p>
        </div>
      </header>

      {/* Main Controls */}
      <main className="flex-grow max-w-5xl w-full mx-auto px-4 py-12 -mt-12 relative z-20">
        <div className="bg-slate-800/50 backdrop-blur-xl border border-slate-700 rounded-3xl p-6 md:p-10 shadow-2xl">
          <div className="flex flex-col md:flex-row gap-8">
            {/* Input Side */}
            <div className="flex-1 space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <i className="fas fa-pen-nib text-xs"></i> Visualize Your Peace
                </label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe your peaceful sanctuary..."
                  className="w-full h-32 bg-slate-900/50 border border-slate-700 rounded-2xl p-4 text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all text-lg resize-none"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {PEACEFUL_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => setPrompt(suggestion)}
                    className="px-3 py-1.5 bg-slate-700/30 hover:bg-slate-700 border border-slate-700 rounded-full text-xs text-slate-300 transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            {/* Settings Side */}
            <div className="w-full md:w-80 space-y-6 bg-slate-900/40 p-6 rounded-2xl border border-slate-700/50">
              <div className="flex bg-slate-900 p-1 rounded-xl">
                <button
                  onClick={() => setActiveTab('image')}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'image' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
                >
                  <i className="fas fa-image mr-2"></i> Image
                </button>
                <button
                  onClick={() => setActiveTab('video')}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'video' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
                >
                  <i className="fas fa-video mr-2"></i> Video
                </button>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-400">Quality</span>
                  <select
                    value={settings.quality}
                    onChange={(e) => setSettings({ ...settings, quality: e.target.value as any })}
                    className="bg-slate-800 border border-slate-700 text-xs text-slate-200 rounded-md px-2 py-1 focus:outline-none"
                  >
                    <option value="standard">Standard (Fast)</option>
                    <option value="high">Cinematic (Pro)</option>
                  </select>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-400">Aspect Ratio</span>
                  <select
                    value={settings.aspectRatio}
                    onChange={(e) => setSettings({ ...settings, aspectRatio: e.target.value as any })}
                    className="bg-slate-800 border border-slate-700 text-xs text-slate-200 rounded-md px-2 py-1 focus:outline-none"
                  >
                    {ASPECT_RATIOS.map(ratio => (
                      <option key={ratio} value={ratio}>{ratio}</option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-400">Ambient Narration</span>
                  <button
                    onClick={() => setSettings({ ...settings, includeAudio: !settings.includeAudio })}
                    className={`w-10 h-5 rounded-full relative transition-colors ${settings.includeAudio ? 'bg-indigo-500' : 'bg-slate-700'}`}
                  >
                    <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${settings.includeAudio ? 'left-6' : 'left-1'}`}></div>
                  </button>
                </div>
              </div>

              <button
                onClick={handleGenerate}
                disabled={isLoading}
                className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold rounded-xl shadow-lg shadow-indigo-500/20 transform hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <i className="fas fa-circle-notch animate-spin"></i>
                ) : (
                  <>
                    <i className="fas fa-wand-magic-sparkles"></i>
                    Manifest Scene
                  </>
                )}
              </button>
              
              { (settings.quality === 'high' || activeTab === 'video') && (
                <p className="text-[10px] text-center text-slate-500 leading-tight">
                   Pro features require a paid Gemini API key. <br/>
                   <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="underline hover:text-indigo-400">Billing details</a>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Gallery Section */}
        <section className="mt-16">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-serif font-bold text-slate-200">Your Sanctuary</h2>
            {gallery.length > 0 && (
              <button 
                onClick={() => { setGallery([]); localStorage.removeItem('serenity_gallery'); }}
                className="text-sm text-slate-500 hover:text-red-400 transition-colors"
              >
                Clear All
              </button>
            )}
          </div>

          {gallery.length === 0 ? (
            <div className="bg-slate-800/20 border border-dashed border-slate-700 rounded-3xl py-24 flex flex-col items-center justify-center text-slate-500">
              <i className="fas fa-mountain-sun text-5xl mb-4 opacity-20"></i>
              <p className="text-lg">No peaceful scenes manifested yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {gallery.map((item) => (
                <div 
                  key={item.id} 
                  className="group bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden hover:shadow-2xl hover:shadow-indigo-500/10 transition-all duration-300"
                >
                  <div className="relative aspect-video bg-slate-900 flex items-center justify-center">
                    {item.type === MediaType.IMAGE ? (
                      <img 
                        src={item.url} 
                        alt={item.prompt} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
                      />
                    ) : (
                      <video 
                        src={item.url} 
                        className="w-full h-full object-cover" 
                        controls 
                      />
                    )}
                    <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => removeFromGallery(item.id)}
                        className="w-8 h-8 bg-black/50 backdrop-blur-md rounded-full flex items-center justify-center text-red-400 hover:bg-red-500 hover:text-white transition-all"
                      >
                        <i className="fas fa-trash-can text-xs"></i>
                      </button>
                    </div>
                  </div>
                  <div className="p-4">
                    <p className="text-sm text-slate-300 line-clamp-2 italic font-light">"{item.prompt}"</p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-[10px] text-slate-500 uppercase tracking-tighter">
                        {new Date(item.timestamp).toLocaleDateString()}
                      </span>
                      <a 
                        href={item.url} 
                        download={`serenity-${item.id}`}
                        className="text-[10px] text-indigo-400 font-bold uppercase hover:text-indigo-300"
                        onClick={(e) => {
                          // Allow standard browser download for data URLs or direct links
                          if (item.url.startsWith('blob:')) {
                            // Blob download handling
                          }
                        }}
                      >
                        Download
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Sticky Call to Action for Mobile */}
      <div className="md:hidden fixed bottom-6 right-6 z-40">
        <button 
          onClick={handleGenerate}
          disabled={isLoading}
          className="w-14 h-14 bg-indigo-600 text-white rounded-full shadow-2xl flex items-center justify-center text-xl animate-bounce"
        >
          <i className="fas fa-plus"></i>
        </button>
      </div>

      <footer className="py-12 border-t border-slate-800 bg-slate-900 mt-20">
        <div className="max-w-5xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6 text-slate-500 text-sm">
          <div className="flex items-center gap-2">
            <i className="fas fa-leaf text-indigo-500"></i>
            <span className="font-serif italic">Serenity Scape</span>
          </div>
          <p>© 2024 AI Meditation Sanctuary. All rights reserved.</p>
          <div className="flex gap-6">
            <a href="#" className="hover:text-slate-300">Privacy</a>
            <a href="#" className="hover:text-slate-300">Terms</a>
            <a href="https://ai.google.dev" target="_blank" className="hover:text-indigo-400">Powered by Gemini</a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
