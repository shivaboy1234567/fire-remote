import React, { useEffect, useState } from 'react';
import {
  ChevronUp, ChevronDown, ChevronLeft, ChevronRight,
  RotateCcw, Home, Menu, Play, Pause, FastForward, Rewind,
  Volume2, Volume1, VolumeX, Power, Settings, Layers, Keyboard
} from 'lucide-react';
import { FireDevice } from '../types';

interface RemoteControlProps {
  activeDevice: FireDevice | null;
  onSendKey: (keycode: string) => Promise<void>;
  enableKeyboardListener?: boolean;
}

export const RemoteControl: React.FC<RemoteControlProps> = ({
  activeDevice,
  onSendKey,
  enableKeyboardListener = true
}) => {
  const [activePressedKey, setActivePressedKey] = useState<string | null>(null);
  const [lastDispatched, setLastDispatched] = useState<string | null>(null);
  const isConnected = !!activeDevice;

  const triggerKey = async (keycode: string, label: string) => {
    setActivePressedKey(keycode);
    setLastDispatched(label);
    try {
      await onSendKey(keycode);
    } finally {
      setTimeout(() => setActivePressedKey(null), 180);
    }
  };

  // Physical Desktop Keyboard listener
  useEffect(() => {
    if (!enableKeyboardListener || !isConnected) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if typing in an input field or textarea
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
        return;
      }

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          triggerKey('KEYCODE_DPAD_UP', 'Up (↑)');
          break;
        case 'ArrowDown':
          e.preventDefault();
          triggerKey('KEYCODE_DPAD_DOWN', 'Down (↓)');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          triggerKey('KEYCODE_DPAD_LEFT', 'Left (←)');
          break;
        case 'ArrowRight':
          e.preventDefault();
          triggerKey('KEYCODE_DPAD_RIGHT', 'Right (→)');
          break;
        case 'Enter':
          e.preventDefault();
          triggerKey('KEYCODE_DPAD_CENTER', 'Select (Enter)');
          break;
        case 'Escape':
        case 'Backspace':
          e.preventDefault();
          triggerKey('KEYCODE_BACK', 'Back (Esc)');
          break;
        case 'h':
        case 'H':
        case 'Home':
          e.preventDefault();
          triggerKey('KEYCODE_HOME', 'Home (H)');
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          triggerKey('KEYCODE_MENU', 'Menu (M)');
          break;
        case ' ':
          e.preventDefault();
          triggerKey('KEYCODE_MEDIA_PLAY_PAUSE', 'Play/Pause (Space)');
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableKeyboardListener, isConnected]);

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-6 flex flex-col items-center">
      {/* Remote Header / Keyboard Passthrough status */}
      <div className="w-full flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 tracking-tight">
            Navigation Remote
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Precision directional pad and standard Fire TV control buttons
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-100/80 px-2.5 py-1 rounded-md border border-slate-200/60">
          <Keyboard className="w-3.5 h-3.5 text-blue-600" />
          <span>PC Keyboard Control Active</span>
        </div>
      </div>

      {/* Dispatched feedback pill */}
      {lastDispatched && (
        <div className="mb-4 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200/80 px-3 py-1 rounded-full animate-in fade-in duration-100">
          Dispatched: {lastDispatched}
        </div>
      )}

      {/* Main Remote Shell */}
      <div className="w-full max-w-xs flex flex-col items-center">
        {/* Top Control Row: Back, Home, Menu */}
        <div className="w-full grid grid-cols-3 gap-3 mb-6">
          <button
            onClick={() => triggerKey('KEYCODE_BACK', 'Back')}
            disabled={!isConnected}
            className={`flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 hover:bg-slate-50 active:scale-95 transition-all text-slate-700 disabled:opacity-40 shadow-2xs ${
              activePressedKey === 'KEYCODE_BACK' ? 'bg-blue-100 border-blue-400 text-blue-700 scale-95' : 'bg-slate-50/50'
            }`}
          >
            <RotateCcw className="w-5 h-5 mb-1 text-slate-600" />
            <span className="text-[11px] font-medium">Back</span>
            <span className="text-[9px] text-slate-400 font-mono">Esc</span>
          </button>

          <button
            onClick={() => triggerKey('KEYCODE_HOME', 'Home')}
            disabled={!isConnected}
            className={`flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 hover:bg-slate-50 active:scale-95 transition-all text-slate-700 disabled:opacity-40 shadow-2xs ${
              activePressedKey === 'KEYCODE_HOME' ? 'bg-blue-100 border-blue-400 text-blue-700 scale-95' : 'bg-slate-50/50'
            }`}
          >
            <Home className="w-5 h-5 mb-1 text-slate-600" />
            <span className="text-[11px] font-medium">Home</span>
            <span className="text-[9px] text-slate-400 font-mono">H</span>
          </button>

          <button
            onClick={() => triggerKey('KEYCODE_MENU', 'Menu')}
            disabled={!isConnected}
            className={`flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 hover:bg-slate-50 active:scale-95 transition-all text-slate-700 disabled:opacity-40 shadow-2xs ${
              activePressedKey === 'KEYCODE_MENU' ? 'bg-blue-100 border-blue-400 text-blue-700 scale-95' : 'bg-slate-50/50'
            }`}
          >
            <Menu className="w-5 h-5 mb-1 text-slate-600" />
            <span className="text-[11px] font-medium">Menu</span>
            <span className="text-[9px] text-slate-400 font-mono">M</span>
          </button>
        </div>

        {/* Circular D-Pad */}
        <div className="relative w-56 h-56 rounded-full bg-slate-100/90 border border-slate-300/80 shadow-inner flex items-center justify-center p-2 mb-6">
          {/* UP Button */}
          <button
            onClick={() => triggerKey('KEYCODE_DPAD_UP', 'Up')}
            disabled={!isConnected}
            title="Up Arrow (↑)"
            className={`absolute top-2 left-1/2 -translate-x-1/2 w-16 h-12 flex items-center justify-center rounded-t-2xl text-slate-700 hover:bg-slate-200/80 active:scale-95 transition-all disabled:opacity-40 ${
              activePressedKey === 'KEYCODE_DPAD_UP' ? 'bg-blue-200 text-blue-800 scale-95' : ''
            }`}
          >
            <ChevronUp className="w-7 h-7" />
          </button>

          {/* DOWN Button */}
          <button
            onClick={() => triggerKey('KEYCODE_DPAD_DOWN', 'Down')}
            disabled={!isConnected}
            title="Down Arrow (↓)"
            className={`absolute bottom-2 left-1/2 -translate-x-1/2 w-16 h-12 flex items-center justify-center rounded-b-2xl text-slate-700 hover:bg-slate-200/80 active:scale-95 transition-all disabled:opacity-40 ${
              activePressedKey === 'KEYCODE_DPAD_DOWN' ? 'bg-blue-200 text-blue-800 scale-95' : ''
            }`}
          >
            <ChevronDown className="w-7 h-7" />
          </button>

          {/* LEFT Button */}
          <button
            onClick={() => triggerKey('KEYCODE_DPAD_LEFT', 'Left')}
            disabled={!isConnected}
            title="Left Arrow (←)"
            className={`absolute left-2 top-1/2 -translate-y-1/2 w-12 h-16 flex items-center justify-center rounded-l-2xl text-slate-700 hover:bg-slate-200/80 active:scale-95 transition-all disabled:opacity-40 ${
              activePressedKey === 'KEYCODE_DPAD_LEFT' ? 'bg-blue-200 text-blue-800 scale-95' : ''
            }`}
          >
            <ChevronLeft className="w-7 h-7" />
          </button>

          {/* RIGHT Button */}
          <button
            onClick={() => triggerKey('KEYCODE_DPAD_RIGHT', 'Right')}
            disabled={!isConnected}
            title="Right Arrow (→)"
            className={`absolute right-2 top-1/2 -translate-y-1/2 w-12 h-16 flex items-center justify-center rounded-r-2xl text-slate-700 hover:bg-slate-200/80 active:scale-95 transition-all disabled:opacity-40 ${
              activePressedKey === 'KEYCODE_DPAD_RIGHT' ? 'bg-blue-200 text-blue-800 scale-95' : ''
            }`}
          >
            <ChevronRight className="w-7 h-7" />
          </button>

          {/* Center SELECT Button */}
          <button
            onClick={() => triggerKey('KEYCODE_DPAD_CENTER', 'Select / OK')}
            disabled={!isConnected}
            title="Select (Enter)"
            className={`w-24 h-24 rounded-full bg-white border border-slate-300 text-slate-800 font-bold text-xs uppercase tracking-wider flex items-center justify-center shadow-xs hover:bg-slate-50 active:scale-90 transition-all disabled:opacity-40 ${
              activePressedKey === 'KEYCODE_DPAD_CENTER' ? 'bg-blue-600 text-white border-blue-600 scale-90 shadow-md' : ''
            }`}
          >
            Select
          </button>
        </div>

        {/* Media Controls Row */}
        <div className="w-full bg-slate-50/80 rounded-xl border border-slate-200 p-2.5 flex items-center justify-around mb-5">
          <button
            onClick={() => triggerKey('KEYCODE_MEDIA_REWIND', 'Rewind')}
            disabled={!isConnected}
            title="Rewind (10s)"
            className="p-2.5 text-slate-700 hover:text-slate-900 hover:bg-white rounded-lg active:scale-95 transition-all disabled:opacity-40"
          >
            <Rewind className="w-5 h-5" />
          </button>

          <button
            onClick={() => triggerKey('KEYCODE_MEDIA_PLAY_PAUSE', 'Play / Pause')}
            disabled={!isConnected}
            title="Play / Pause (Spacebar)"
            className="p-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-xs active:scale-90 transition-all disabled:opacity-40"
          >
            <Play className="w-5 h-5 fill-white" />
          </button>

          <button
            onClick={() => triggerKey('KEYCODE_MEDIA_FAST_FORWARD', 'Fast Forward')}
            disabled={!isConnected}
            title="Fast Forward (10s)"
            className="p-2.5 text-slate-700 hover:text-slate-900 hover:bg-white rounded-lg active:scale-95 transition-all disabled:opacity-40"
          >
            <FastForward className="w-5 h-5" />
          </button>
        </div>

        {/* Keyboard Shortcuts Quick Reference Banner */}
        <div className="w-full p-3 rounded-lg bg-slate-50 border border-slate-200/60 text-xs text-slate-600">
          <div className="font-semibold text-slate-800 mb-1 flex items-center gap-1.5">
            <span>Physical Windows PC Key Mappings</span>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
            <div><kbd className="font-mono bg-white px-1 py-0.5 border border-slate-300 rounded text-[10px]">Arrow Keys</kbd> = D-Pad</div>
            <div><kbd className="font-mono bg-white px-1 py-0.5 border border-slate-300 rounded text-[10px]">Enter</kbd> = Select / OK</div>
            <div><kbd className="font-mono bg-white px-1 py-0.5 border border-slate-300 rounded text-[10px]">Esc / Backspace</kbd> = Back</div>
            <div><kbd className="font-mono bg-white px-1 py-0.5 border border-slate-300 rounded text-[10px]">Space</kbd> = Play / Pause</div>
            <div><kbd className="font-mono bg-white px-1 py-0.5 border border-slate-300 rounded text-[10px]">H</kbd> = Fire TV Home</div>
            <div><kbd className="font-mono bg-white px-1 py-0.5 border border-slate-300 rounded text-[10px]">M</kbd> = Menu / Options</div>
          </div>
        </div>
      </div>
    </div>
  );
};
