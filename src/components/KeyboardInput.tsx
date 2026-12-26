import React, { useState, useEffect } from 'react';
import {
  Send, CornerDownLeft, Delete, Space, X, History,
  Check, ArrowRight, ShieldCheck, Sparkles
} from 'lucide-react';
import { FireDevice, RecentPhrase } from '../types';

interface KeyboardInputProps {
  activeDevice: FireDevice | null;
  onSendText: (text: string, sendEnter?: boolean) => Promise<void>;
  onSendKey: (keycode: string) => Promise<void>;
}

export const KeyboardInput: React.FC<KeyboardInputProps> = ({
  activeDevice,
  onSendText,
  onSendKey
}) => {
  const [inputText, setInputText] = useState('');
  const [sendOnEnter, setSendOnEnter] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [recentPhrases, setRecentPhrases] = useState<RecentPhrase[]>(() => {
    try {
      const stored = localStorage.getItem('fire_remote_recent_phrases');
      if (stored) return JSON.parse(stored);
    } catch {}
    return [
      { id: '1', text: 'YouTube', timestamp: Date.now() - 3600000 },
      { id: '2', text: 'https://', timestamp: Date.now() - 7200000 },
      { id: '3', text: 'Netflix', timestamp: Date.now() - 10800000 }
    ];
  });
  const [lastSentFeedback, setLastSentFeedback] = useState<string | null>(null);

  const isConnected = !!activeDevice;

  // Save recent phrases to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('fire_remote_recent_phrases', JSON.stringify(recentPhrases));
    } catch {}
  }, [recentPhrases]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || isSending || !isConnected) return;

    setIsSending(true);
    const textToSend = inputText;
    try {
      await onSendText(textToSend, sendOnEnter);
      setLastSentFeedback(`Sent "${textToSend}" to Fire TV`);

      // Add to recent phrases if new
      setRecentPhrases((prev) => {
        const filtered = prev.filter((p) => p.text.toLowerCase() !== textToSend.toLowerCase());
        return [{ id: Date.now().toString(), text: textToSend, timestamp: Date.now() }, ...filtered].slice(0, 8);
      });

      setInputText('');
    } finally {
      setIsSending(false);
      setTimeout(() => setLastSentFeedback(null), 2500);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleQuickKey = async (keycode: string, label: string) => {
    setLastSentFeedback(`Dispatched ${label}`);
    try {
      await onSendKey(keycode);
    } finally {
      setTimeout(() => setLastSentFeedback(null), 1500);
    }
  };

  const removePhrase = (id: string) => {
    setRecentPhrases((prev) => prev.filter((p) => p.id !== id));
  };

  // Preview sanitized text string (spaces replaced by %s, quotes escaped)
  const escapedPreview = inputText
    .replace(/\\/g, '\\\\')
    .replace(/\s/g, '%s')
    .replace(/([&;()<>"'`$|!*?~])/g, '\\$1');

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 tracking-tight">
            Direct Keyboard Text Entry
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Type with your physical Windows keyboard directly into Fire TV search bars and input fields
          </p>
        </div>

        {lastSentFeedback && (
          <div className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-md animate-in fade-in duration-150">
            {lastSentFeedback}
          </div>
        )}
      </div>

      {/* Main Input Form */}
      <form onSubmit={handleSend} className="space-y-4">
        <div>
          <div className="relative">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={!isConnected}
              placeholder={
                isConnected
                  ? 'Type text, URLs, passwords, or search queries here...'
                  : 'Connect to a Fire TV to enable keyboard input'
              }
              className="w-full px-4 py-3 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 pr-24 disabled:bg-slate-50 disabled:text-slate-400 font-sans"
              autoFocus
            />

            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {inputText && (
                <button
                  type="button"
                  onClick={() => setInputText('')}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
                  title="Clear Input"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                disabled={!inputText.trim() || isSending || !isConnected}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs disabled:opacity-40 transition-colors flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 px-1">
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sendOnEnter}
                onChange={(e) => setSendOnEnter(e.target.checked)}
                className="rounded text-blue-600 focus:ring-blue-500"
              />
              <span>Send Enter / Submit key after typing</span>
            </label>

            <span className="font-mono tabular-nums text-slate-400">
              {inputText.length} characters
            </span>
          </div>
        </div>

        {/* Character Escaping Visualizer */}
        {inputText.length > 0 && (
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
            <div className="flex items-center gap-1.5 text-slate-700 font-medium mb-1">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>Sanitized ADB Shell Payload</span>
            </div>
            <code className="block font-mono text-[11px] text-slate-600 bg-white p-2 rounded border border-slate-200/80 break-all select-all">
              input text "{escapedPreview}"
            </code>
            <p className="text-[10px] text-slate-400 mt-1">
              Spaces are encoded as %s; quotes, ampersands, and shell symbols are protected from corruption.
            </p>
          </div>
        )}

        {/* Dedicated Editing & Shortcut Keys */}
        <div className="pt-2">
          <div className="text-xs font-medium text-slate-600 uppercase tracking-wider mb-2">
            Text Navigation & Editing Keys
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <button
              type="button"
              onClick={() => handleQuickKey('KEYCODE_DEL', 'Backspace')}
              disabled={!isConnected}
              className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-2xs disabled:opacity-40"
            >
              <Delete className="w-4 h-4 text-slate-500" />
              <span>Backspace / Del</span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickKey('KEYCODE_ENTER', 'Enter')}
              disabled={!isConnected}
              className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-2xs disabled:opacity-40"
            >
              <CornerDownLeft className="w-4 h-4 text-blue-600" />
              <span>Enter / Search</span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickKey('KEYCODE_SPACE', 'Space')}
              disabled={!isConnected}
              className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-2xs disabled:opacity-40"
            >
              <Space className="w-4 h-4 text-slate-500" />
              <span>Spacebar</span>
            </button>

            <button
              type="button"
              onClick={() => handleQuickKey('KEYCODE_TAB', 'Tab')}
              disabled={!isConnected}
              className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-2xs disabled:opacity-40"
            >
              <ArrowRight className="w-4 h-4 text-slate-500" />
              <span>Tab Next Field</span>
            </button>
          </div>
        </div>

        {/* Recent & Quick Phrases */}
        {recentPhrases.length > 0 && (
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-600 uppercase tracking-wider flex items-center gap-1">
                <History className="w-3.5 h-3.5 text-slate-400" />
                <span>Recent Phrases & Quick Clips</span>
              </span>
              <button
                type="button"
                onClick={() => setRecentPhrases([])}
                className="text-[11px] text-slate-400 hover:text-rose-600"
              >
                Clear History
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {recentPhrases.map((phrase) => (
                <div
                  key={phrase.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700 group transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setInputText(phrase.text);
                    }}
                    className="font-medium hover:text-blue-600 truncate max-w-[200px]"
                    title="Load into input"
                  >
                    {phrase.text}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (isConnected) {
                        await onSendText(phrase.text, sendOnEnter);
                        setLastSentFeedback(`Sent "${phrase.text}"`);
                      }
                    }}
                    className="p-0.5 text-blue-600 hover:bg-blue-100 rounded"
                    title="Send directly"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removePhrase(phrase.id)}
                    className="p-0.5 text-slate-400 hover:text-rose-600 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Remove"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
