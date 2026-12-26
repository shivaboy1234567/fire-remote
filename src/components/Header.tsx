import React from 'react';
import { Tv, Power, Volume2, VolumeX, Volume1, Wifi, WifiOff, HelpCircle } from 'lucide-react';
import { FireDevice, InputMode } from '../types';

interface HeaderProps {
  activeDevice: FireDevice | null;
  activeMode: InputMode;
  onSelectMode: (mode: InputMode) => void;
  onSendKey: (keycode: string) => void;
  onOpenTroubleshoot: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeDevice,
  activeMode,
  onSelectMode,
  onSendKey,
  onOpenTroubleshoot
}) => {
  const isConnected = activeDevice && (activeDevice.status === 'connected' || activeDevice.status === 'available');

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand & Connection Tag */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <Tv className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900 tracking-tight text-base">
                Fire Remote
              </span>
              <span className="text-xs text-slate-400 font-normal">v1.2</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              {isConnected ? (
                <>
                  <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span className="font-medium text-slate-700 truncate max-w-[140px] sm:max-w-[200px]">
                    {activeDevice.name}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono tabular-nums text-slate-500">{activeDevice.ip}</span>
                </>
              ) : (
                <>
                  <span className="inline-block w-2 h-2 rounded-full bg-slate-300 shrink-0" />
                  <span className="text-slate-500">No device connected</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Mode Navigation Bar */}
        <nav className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200/60 text-xs font-medium">
          <button
            onClick={() => onSelectMode('remote')}
            className={`px-3 py-1.5 rounded-md transition-all whitespace-nowrap ${
              activeMode === 'remote'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Remote Navigation
          </button>
          <button
            onClick={() => onSelectMode('mouse')}
            className={`px-3 py-1.5 rounded-md transition-all whitespace-nowrap ${
              activeMode === 'mouse'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Touchpad Mouse
          </button>
          <button
            onClick={() => onSelectMode('keyboard')}
            className={`px-3 py-1.5 rounded-md transition-all whitespace-nowrap ${
              activeMode === 'keyboard'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Direct Keyboard
          </button>
          <button
            onClick={() => onSelectMode('diagnostics')}
            className={`px-3 py-1.5 rounded-md transition-all whitespace-nowrap hidden sm:inline-block ${
              activeMode === 'diagnostics'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Diagnostics & Setup
          </button>
        </nav>

        {/* Quick Power & Volume strip */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => onSendKey('KEYCODE_VOLUME_DOWN')}
            disabled={!isConnected}
            title="Volume Down"
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg disabled:opacity-40 transition-colors"
          >
            <Volume1 className="w-4 h-4" />
          </button>
          <button
            onClick={() => onSendKey('KEYCODE_VOLUME_UP')}
            disabled={!isConnected}
            title="Volume Up"
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg disabled:opacity-40 transition-colors"
          >
            <Volume2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => onSendKey('KEYCODE_VOLUME_MUTE')}
            disabled={!isConnected}
            title="Mute Audio"
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg disabled:opacity-40 transition-colors"
          >
            <VolumeX className="w-4 h-4" />
          </button>
          <div className="h-4 w-px bg-slate-200 mx-1 hidden sm:block" />
          <button
            onClick={() => onSendKey('KEYCODE_POWER')}
            disabled={!isConnected}
            title="Power Toggle / Sleep"
            className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg disabled:opacity-40 transition-colors"
          >
            <Power className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
