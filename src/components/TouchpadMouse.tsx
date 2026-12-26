import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  MousePointer, Sliders, Info, CheckCircle2, AlertTriangle,
  Move, CornerDownLeft, RotateCcw, Crosshair
} from 'lucide-react';
import { FireDevice, MouseSettings } from '../types';

interface TouchpadMouseProps {
  activeDevice: FireDevice | null;
  onSendMouseAction: (action: 'click' | 'right_click' | 'move' | 'scroll', x: number, y: number, deltaX?: number, deltaY?: number) => Promise<void>;
  onSendKey: (keycode: string) => Promise<void>;
}

export const TouchpadMouse: React.FC<TouchpadMouseProps> = ({
  activeDevice,
  onSendMouseAction,
  onSendKey
}) => {
  // Screen coordinate resolution (default 1080p Fire TV)
  const tvWidth = activeDevice?.resolution?.width || 1920;
  const tvHeight = activeDevice?.resolution?.height || 1080;

  // Virtual cursor coordinates
  const [cursorPos, setCursorPos] = useState({ x: tvWidth / 2, y: tvHeight / 2 });
  const [isDragging, setIsDragging] = useState(false);
  const [sensitivity, setSensitivity] = useState(1.4);
  const [acceleration, setAcceleration] = useState(true);
  const [showCompatibility, setShowCompatibility] = useState(false);
  const [lastActionStatus, setLastActionStatus] = useState<string | null>(null);

  const trackpadRef = useRef<HTMLDivElement>(null);
  const lastMousePos = useRef<{ x: number; y: number } | null>(null);
  const dragDistance = useRef(0);

  const isConnected = !!activeDevice;

  // Bounded cursor update
  const updateCursorDelta = useCallback((dx: number, dy: number) => {
    setCursorPos((prev) => {
      let speed = sensitivity;
      if (acceleration) {
        const mag = Math.sqrt(dx * dx + dy * dy);
        if (mag > 15) speed *= 1.35;
      }
      const nextX = Math.max(0, Math.min(tvWidth, Math.round(prev.x + dx * speed)));
      const nextY = Math.max(0, Math.min(tvHeight, Math.round(prev.y + dy * speed)));
      return { x: nextX, y: nextY };
    });
  }, [sensitivity, acceleration, tvWidth, tvHeight]);

  // Handle Trackpad Mouse Down
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!isConnected) return;
    setIsDragging(true);
    dragDistance.current = 0;
    lastMousePos.current = { x: e.clientX, y: e.clientY };
  };

  // Handle Trackpad Mouse Move
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !lastMousePos.current) return;
    const dx = e.clientX - lastMousePos.current.x;
    const dy = e.clientY - lastMousePos.current.y;
    dragDistance.current += Math.abs(dx) + Math.abs(dy);

    updateCursorDelta(dx * 2.2, dy * 2.2);
    lastMousePos.current = { x: e.clientX, y: e.clientY };
  };

  // Handle Trackpad Mouse Up
  const handleMouseUp = async (e: React.MouseEvent) => {
    if (!isDragging) return;
    setIsDragging(false);
    lastMousePos.current = null;

    // If mouse was tapped with minimal movement, treat as Left Click
    if (dragDistance.current < 6) {
      await handleLeftClick();
    }
  };

  // Handle Trackpad Scroll Wheel
  const handleWheel = async (e: React.WheelEvent) => {
    e.preventDefault();
    if (!isConnected) return;

    const deltaY = e.deltaY;
    const deltaX = e.deltaX;

    setLastActionStatus(`Scrolling (ΔY: ${Math.round(deltaY)})`);
    try {
      await onSendMouseAction('scroll', cursorPos.x, cursorPos.y, deltaX, deltaY);
    } finally {
      setTimeout(() => setLastActionStatus(null), 700);
    }
  };

  // Direct Left Click
  const handleLeftClick = async () => {
    if (!isConnected) return;
    setLastActionStatus(`Tap at (${cursorPos.x}, ${cursorPos.y})`);
    try {
      await onSendMouseAction('click', cursorPos.x, cursorPos.y);
    } finally {
      setTimeout(() => setLastActionStatus(null), 800);
    }
  };

  // Direct Right Click (Context Menu / Back)
  const handleRightClick = async (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!isConnected) return;
    setLastActionStatus('Right Click (Back/Context)');
    try {
      await onSendMouseAction('right_click', cursorPos.x, cursorPos.y);
    } finally {
      setTimeout(() => setLastActionStatus(null), 800);
    }
  };

  // Direct Double Click
  const handleDoubleClick = async () => {
    if (!isConnected) return;
    setLastActionStatus(`Double Tap at (${cursorPos.x}, ${cursorPos.y})`);
    try {
      await onSendMouseAction('click', cursorPos.x, cursorPos.y);
      await new Promise(r => setTimeout(r, 90));
      await onSendMouseAction('click', cursorPos.x, cursorPos.y);
    } finally {
      setTimeout(() => setLastActionStatus(null), 800);
    }
  };

  // Direct Screen Click on Mini TV
  const handleMiniTvClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isConnected) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickXPercent = (e.clientX - rect.left) / rect.width;
    const clickYPercent = (e.clientY - rect.top) / rect.height;

    const targetX = Math.round(clickXPercent * tvWidth);
    const targetY = Math.round(clickYPercent * tvHeight);

    setCursorPos({ x: targetX, y: targetY });
    setLastActionStatus(`Direct Tap at (${targetX}, ${targetY})`);
    await onSendMouseAction('click', targetX, targetY);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-6">
      {/* Header and status banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900 tracking-tight">
              Touchpad Mouse Control
            </h2>
            <span className="text-xs text-blue-600 bg-blue-50 font-medium px-2 py-0.5 rounded">
              High Priority Mode
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Coordinate-mapped trackpad, scroll gestures, and Fire TV pointer emulation
          </p>
        </div>

        <button
          onClick={() => setShowCompatibility(!showCompatibility)}
          className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 bg-slate-100/80 hover:bg-slate-200/60 px-3 py-1.5 rounded-lg transition-colors shrink-0"
        >
          <Info className="w-3.5 h-3.5 text-blue-600" />
          <span>{showCompatibility ? 'Hide Info' : 'Fire OS Pointer Compatibility'}</span>
        </button>
      </div>

      {/* Honest Fire OS Pointer Architecture Note */}
      {showCompatibility && (
        <div className="mb-5 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed animate-in fade-in duration-150">
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
            <div className="space-y-2">
              <p className="font-semibold text-slate-900">
                Honest Fire OS Pointer Investigation & Verified Architecture
              </p>
              <p>
                <strong>How Android & Fire OS handle input:</strong> When mouse actions are sent via ADB, commands like <code className="bg-white px-1 py-0.5 rounded border border-slate-300 font-mono text-[11px]">input tap X Y</code> and <code className="bg-white px-1 py-0.5 rounded border border-slate-300 font-mono text-[11px]">input swipe</code> dispatch real pointer input events directly to the foreground application.
              </p>
              <ul className="list-disc pl-4 space-y-1 text-slate-600">
                <li>
                  <strong>Supported Apps:</strong> Web browsers (Amazon Silk), side-loaded media apps, APK webviews, and games receive taps and drag-scrolls reliably.
                </li>
                <li>
                  <strong>System Cursor Visibility:</strong> Fire OS stock launcher does not show a persistent desktop-like cursor arrow by default without a virtual cursor app (such as <em>Mouse Toggle for Fire TV</em>) installed on the TV.
                </li>
                <li>
                  <strong>Our Coordinate Guide:</strong> The interactive TV layout preview below tracks exact pixel coordinates (<code className="font-mono tabular-nums">{cursorPos.x} × {cursorPos.y}</code>) so you can tap precise links and UI elements.
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Main Touchpad Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Touchpad Surface & Click Controls (7 cols) */}
        <div className="lg:col-span-7 flex flex-col space-y-4">
          {/* Trackpad Canvas */}
          <div
            ref={trackpadRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onContextMenu={(e) => handleRightClick(e)}
            onWheel={handleWheel}
            className={`relative h-64 sm:h-72 w-full rounded-2xl border-2 transition-all select-none cursor-crosshair flex flex-col items-center justify-center p-4 ${
              isDragging
                ? 'bg-blue-50/40 border-blue-400 shadow-md'
                : 'bg-slate-50/70 hover:bg-slate-50 border-slate-300 hover:border-slate-400 shadow-inner'
            }`}
          >
            {/* Trackpad grid dots pattern */}
            <div className="absolute inset-0 opacity-15 pointer-events-none bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:16px_16px]" />

            <div className="z-10 text-center pointer-events-none">
              <div className="w-12 h-12 rounded-full bg-white/90 border border-slate-200 text-slate-700 mx-auto flex items-center justify-center shadow-xs mb-2">
                <Move className="w-5 h-5 text-blue-600" />
              </div>
              <p className="text-xs font-semibold text-slate-800">
                {isDragging ? 'Dragging Pointer...' : 'Touchpad Active'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Click & drag to move · Tap to click · Mouse wheel to scroll
              </p>
            </div>

            {/* Current Position Coordinates Badge */}
            <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-md border border-slate-200 text-[11px] font-mono text-slate-600 shadow-2xs tabular-nums">
              TV Target: X={cursorPos.x}, Y={cursorPos.y}
            </div>

            {/* Action Feedback Badge */}
            {lastActionStatus && (
              <div className="absolute top-3 right-3 bg-blue-600 text-white px-2.5 py-1 rounded-md text-[11px] font-medium shadow-xs animate-in fade-in duration-100">
                {lastActionStatus}
              </div>
            )}
          </div>

          {/* Mouse Buttons: Left Click, Right Click, Double Click */}
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={handleLeftClick}
              disabled={!isConnected}
              className="py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs active:scale-95 transition-all disabled:opacity-40 flex items-center justify-center gap-1.5"
            >
              <MousePointer className="w-3.5 h-3.5" />
              <span>Left Click</span>
            </button>

            <button
              onClick={handleDoubleClick}
              disabled={!isConnected}
              className="py-3 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold shadow-xs active:scale-95 transition-all disabled:opacity-40 flex items-center justify-center gap-1.5"
            >
              <CornerDownLeft className="w-3.5 h-3.5" />
              <span>Double Click</span>
            </button>

            <button
              onClick={() => handleRightClick()}
              disabled={!isConnected}
              className="py-3 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold shadow-xs active:scale-95 transition-all disabled:opacity-40 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Right Click (Back)</span>
            </button>
          </div>

          {/* Trackpad Sensitivity & Acceleration controls */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-blue-600" />
                <span>Pointer Sensitivity</span>
              </span>
              <span className="font-mono tabular-nums text-slate-600 font-semibold">
                {sensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="3.0"
              step="0.1"
              value={sensitivity}
              onChange={(e) => setSensitivity(parseFloat(e.target.value))}
              className="w-full accent-blue-600"
            />

            <div className="flex items-center justify-between pt-1 text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                <input
                  type="checkbox"
                  checked={acceleration}
                  onChange={(e) => setAcceleration(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span>Pointer Acceleration (Smooth flick detection)</span>
              </label>

              <button
                onClick={() => setCursorPos({ x: tvWidth / 2, y: tvHeight / 2 })}
                className="text-blue-600 hover:underline text-[11px]"
              >
                Recenter to (960, 540)
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive TV Screen Pointer Guide (5 cols) */}
        <div className="lg:col-span-5 flex flex-col space-y-4">
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-blue-600" />
                <span>Fire TV Screen Target Guide</span>
              </span>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                {tvWidth}×{tvHeight}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mb-3">
              Click anywhere on this TV screen to immediately tap that location on your TV.
            </p>

            {/* 16:9 Mini TV Screen */}
            <div
              onClick={handleMiniTvClick}
              className="relative w-full aspect-video bg-slate-900 rounded-lg border-2 border-slate-700 shadow-md cursor-crosshair overflow-hidden group"
            >
              {/* TV Screen Mock content & grid */}
              <div className="absolute inset-0 bg-gradient-to-tr from-slate-900 to-slate-800 opacity-90" />
              
              {/* Subtle TV App Row Guides */}
              <div className="absolute top-3 left-4 right-4 h-6 border-b border-slate-700/60 flex items-center text-[9px] text-slate-500 tracking-wider">
                FIRE TV HOME SCREEN / APP MATRIX
              </div>
              <div className="absolute top-12 left-4 right-4 grid grid-cols-4 gap-2 opacity-30">
                <div className="h-8 rounded bg-slate-700 border border-slate-600" />
                <div className="h-8 rounded bg-slate-700 border border-slate-600" />
                <div className="h-8 rounded bg-slate-700 border border-slate-600" />
                <div className="h-8 rounded bg-slate-700 border border-slate-600" />
              </div>

              {/* Cursor Target Reticle */}
              <div
                className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-all duration-75"
                style={{
                  left: `${(cursorPos.x / tvWidth) * 100}%`,
                  top: `${(cursorPos.y / tvHeight) * 100}%`
                }}
              >
                <div className="w-full h-full rounded-full border-2 border-amber-400 bg-amber-400/30 flex items-center justify-center animate-pulse">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                </div>
              </div>

              {/* Coordinates Overlay */}
              <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/70 text-[10px] font-mono text-amber-300 tabular-nums">
                ({cursorPos.x}, {cursorPos.y})
              </div>
            </div>

            {/* Quick Screen Preset Taps */}
            <div className="mt-4 pt-3 border-t border-slate-200/80">
              <span className="text-[11px] font-medium text-slate-600 block mb-2">
                Quick Screen Targets:
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  onClick={() => {
                    setCursorPos({ x: 960, y: 150 });
                    onSendMouseAction('click', 960, 150);
                  }}
                  className="p-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded text-[11px] text-slate-700 text-left font-medium"
                >
                  Top Search Bar (960, 150)
                </button>
                <button
                  onClick={() => {
                    setCursorPos({ x: 960, y: 540 });
                    onSendMouseAction('click', 960, 540);
                  }}
                  className="p-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded text-[11px] text-slate-700 text-left font-medium"
                >
                  Center Content (960, 540)
                </button>
                <button
                  onClick={() => {
                    setCursorPos({ x: 1800, y: 100 });
                    onSendMouseAction('click', 1800, 100);
                  }}
                  className="p-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded text-[11px] text-slate-700 text-left font-medium"
                >
                  Settings Gear (1800, 100)
                </button>
                <button
                  onClick={() => {
                    setCursorPos({ x: 960, y: 950 });
                    onSendMouseAction('click', 960, 950);
                  }}
                  className="p-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded text-[11px] text-slate-700 text-left font-medium"
                >
                  Bottom Row (960, 950)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
