import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { DeviceManager } from './components/DeviceManager';
import { RemoteControl } from './components/RemoteControl';
import { TouchpadMouse } from './components/TouchpadMouse';
import { KeyboardInput } from './components/KeyboardInput';
import { DiagnosticsPanel } from './components/DiagnosticsPanel';
import { api } from './services/api';
import { FireDevice, InputMode } from './types';
import { Tv, AlertCircle, CheckCircle, Wifi, Monitor } from 'lucide-react';

export default function App() {
  const [activeDevice, setActiveDevice] = useState<FireDevice | null>(null);
  const [discoveredDevices, setDiscoveredDevices] = useState<FireDevice[]>([]);
  const [savedDevices, setSavedDevices] = useState<FireDevice[]>(() => {
    try {
      const stored = localStorage.getItem('fire_remote_saved_devices');
      if (stored) return JSON.parse(stored);
    } catch {}
    return [];
  });
  const [activeMode, setActiveMode] = useState<InputMode>('remote');
  const [isScanning, setIsScanning] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  // Sync saved devices to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('fire_remote_saved_devices', JSON.stringify(savedDevices));
    } catch {}
  }, [savedDevices]);

  // Initial network scan & state check on mount
  useEffect(() => {
    const init = async () => {
      try {
        const status = await api.getStatus();
        if (status.activeDevice) {
          setActiveDevice(status.activeDevice);
        }
      } catch (err) {
        console.warn('Initial status fetch:', err);
      }
      runDiscovery();
    };
    init();
  }, []);

  // Run discovery
  const runDiscovery = useCallback(async () => {
    setIsScanning(true);
    try {
      const data = await api.discoverDevices();
      setDiscoveredDevices(data.devices || []);
      if (data.devices && data.devices.length > 0) {
        showToast(`Discovered ${data.devices.length} Fire TV device(s) on network`, 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'Discovery scan failed', 'error');
    } finally {
      setIsScanning(false);
    }
  }, [showToast]);

  // Connect to target device
  const handleConnect = async (ip: string, port = 5555, name?: string) => {
    try {
      const res = await api.connectDevice(ip, port, name);
      if (res.device) {
        setActiveDevice(res.device);

        // Save to remembered devices list
        setSavedDevices((prev) => {
          const filtered = prev.filter((d) => d.ip !== ip);
          return [res.device, ...filtered].slice(0, 6);
        });

        if (res.needsAuth) {
          showToast('Please accept the ADB prompt on your Fire TV screen', 'info');
        } else {
          showToast(`Connected to ${res.device.name} (${ip})`, 'success');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Connection failed', 'error');
      throw err;
    }
  };

  // Disconnect active device
  const handleDisconnect = async () => {
    try {
      await api.disconnectDevice();
      setActiveDevice(null);
      showToast('Device disconnected', 'info');
    } catch (err: any) {
      showToast(err.message || 'Error disconnecting', 'error');
    }
  };

  // Forget remembered device
  const handleForgetDevice = (ip: string) => {
    setSavedDevices((prev) => prev.filter((d) => d.ip !== ip));
    showToast(`Removed device ${ip} from memory`, 'info');
  };

  // Remote key dispatcher
  const handleSendKey = async (keycode: string) => {
    try {
      await api.sendKey(keycode);
    } catch (err: any) {
      showToast(err.message || `Failed to dispatch ${keycode}`, 'error');
    }
  };

  // Mouse action dispatcher
  const handleSendMouseAction = async (
    action: 'click' | 'right_click' | 'move' | 'scroll',
    x: number,
    y: number,
    deltaX = 0,
    deltaY = 0
  ) => {
    try {
      await api.sendMouseAction(action, x, y, deltaX, deltaY);
    } catch (err: any) {
      showToast(err.message || 'Mouse action failed', 'error');
    }
  };

  // Keyboard text dispatcher
  const handleSendText = async (text: string, sendEnter = false) => {
    try {
      await api.sendKeyboardText(text, sendEnter);
      showToast(`Typed text sent to Fire TV`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to send text', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-blue-100">
      {/* Top Application Header */}
      <Header
        activeDevice={activeDevice}
        activeMode={activeMode}
        onSelectMode={setActiveMode}
        onSendKey={handleSendKey}
        onOpenTroubleshoot={() => setActiveMode('diagnostics')}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        {/* Toast alert */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
            <div
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-lg border text-xs font-medium ${
                toast.type === 'success'
                  ? 'bg-emerald-900 text-emerald-50 border-emerald-700'
                  : toast.type === 'error'
                  ? 'bg-rose-900 text-rose-50 border-rose-700'
                  : 'bg-slate-900 text-slate-50 border-slate-700'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
          </div>
        )}

        {/* Workspace Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Device Manager & Quick Details (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <DeviceManager
              discoveredDevices={discoveredDevices}
              savedDevices={savedDevices}
              activeDevice={activeDevice}
              isScanning={isScanning}
              onScan={runDiscovery}
              onConnect={handleConnect}
              onDisconnect={handleDisconnect}
              onForgetDevice={handleForgetDevice}
              onOpenDiagnostics={() => setActiveMode('diagnostics')}
            />

            {/* Active Device Specs Card */}
            {activeDevice && (
              <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-4 text-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Monitor className="w-4 h-4 text-blue-600" />
                    <span className="font-semibold text-slate-800">Fire TV Session Details</span>
                  </div>
                  <span className="font-mono text-[11px] text-emerald-600 font-medium">Active</span>
                </div>

                <div className="mt-3 space-y-2 text-slate-600">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Device Name:</span>
                    <span className="font-medium text-slate-800">{activeDevice.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Target Address:</span>
                    <span className="font-mono tabular-nums text-slate-800">{activeDevice.ip}:{activeDevice.port}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Screen Resolution:</span>
                    <span className="font-mono tabular-nums text-slate-800">
                      {activeDevice.resolution?.width || 1920} × {activeDevice.resolution?.height || 1080}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Connection Mode:</span>
                    <span className="capitalize text-slate-800">{activeDevice.method.replace('_', ' ')}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Active Interactive Controller View (7 cols) */}
          <div className="lg:col-span-7">
            {activeMode === 'remote' && (
              <RemoteControl
                activeDevice={activeDevice}
                onSendKey={handleSendKey}
                enableKeyboardListener={true}
              />
            )}

            {activeMode === 'mouse' && (
              <TouchpadMouse
                activeDevice={activeDevice}
                onSendMouseAction={handleSendMouseAction}
                onSendKey={handleSendKey}
              />
            )}

            {activeMode === 'keyboard' && (
              <KeyboardInput
                activeDevice={activeDevice}
                onSendText={handleSendText}
                onSendKey={handleSendKey}
              />
            )}

            {activeMode === 'diagnostics' && (
              <DiagnosticsPanel
                activeDevice={activeDevice}
                onConnect={handleConnect}
              />
            )}
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white/70 py-4 px-6 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
          <div className="flex items-center gap-2">
            <span>Fire Remote</span>
            <span aria-hidden="true">·</span>
            <span>Windows Desktop Companion for Amazon Fire TV</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveMode('diagnostics')}
              className="hover:text-blue-600 transition-colors"
            >
              Fire TV ADB Setup Guide
            </button>
            <span aria-hidden="true">·</span>
            <a
              href="/api/bridge/download"
              className="text-blue-600 hover:underline font-medium"
            >
              Get Windows .bat Runner
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
