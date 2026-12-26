import React, { useState } from 'react';
import { Search, RefreshCw, Plus, Check, AlertCircle, Wifi, Shield, ArrowRight, X } from 'lucide-react';
import { FireDevice } from '../types';

interface DeviceManagerProps {
  discoveredDevices: FireDevice[];
  savedDevices: FireDevice[];
  activeDevice: FireDevice | null;
  isScanning: boolean;
  onScan: () => void;
  onConnect: (ip: string, port?: number, name?: string) => Promise<void>;
  onDisconnect: () => void;
  onForgetDevice: (ip: string) => void;
  onOpenDiagnostics: () => void;
}

export const DeviceManager: React.FC<DeviceManagerProps> = ({
  discoveredDevices,
  savedDevices,
  activeDevice,
  isScanning,
  onScan,
  onConnect,
  onDisconnect,
  onForgetDevice,
  onOpenDiagnostics
}) => {
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualIp, setManualIp] = useState('');
  const [manualPort, setManualPort] = useState('5555');
  const [manualName, setManualName] = useState('');
  const [connectingIp, setConnectingIp] = useState<string | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError(null);
    if (!manualIp.trim()) {
      setManualError('Please enter a valid IP address.');
      return;
    }
    const port = parseInt(manualPort, 10) || 5555;
    try {
      setConnectingIp(manualIp.trim());
      await onConnect(manualIp.trim(), port, manualName.trim() || undefined);
      setShowManualModal(false);
      setManualIp('');
      setManualName('');
    } catch (err: any) {
      setManualError(err.message || 'Failed to connect');
    } finally {
      setConnectingIp(null);
    }
  };

  const handleQuickConnect = async (dev: FireDevice) => {
    setConnectingIp(dev.ip);
    try {
      await onConnect(dev.ip, dev.port, dev.name);
    } finally {
      setConnectingIp(null);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-5">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 tracking-tight">
            Fire TV Devices
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Auto-discovered on local subnet via SSDP & port probe
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onScan}
            disabled={isScanning}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin text-blue-600' : ''}`} />
            <span>{isScanning ? 'Scanning...' : 'Scan Network'}</span>
          </button>
          <button
            onClick={() => setShowManualModal(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Manual IP</span>
          </button>
        </div>
      </div>

      {/* Authorization Alert Banner if active device needs auth */}
      {activeDevice?.status === 'unauthorized' && (
        <div className="mt-4 p-3.5 rounded-lg bg-amber-50 border border-amber-200/80 text-amber-900 text-xs">
          <div className="flex items-start gap-2.5">
            <Shield className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold text-amber-900">
                Authorization Needed on Fire TV Screen
              </p>
              <p className="mt-0.5 text-amber-800 leading-relaxed">
                Amazon Fire OS has displayed an "Allow USB debugging?" dialog on your TV. Use your physical remote to check <strong>"Always allow from this computer"</strong> and click <strong>OK</strong>.
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  onClick={() => handleQuickConnect(activeDevice)}
                  className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-md text-xs transition-colors"
                >
                  Retry Connection
                </button>
                <button
                  onClick={onOpenDiagnostics}
                  className="px-2.5 py-1 text-amber-800 hover:bg-amber-100 font-medium rounded-md text-xs transition-colors"
                >
                  View Setup Guide
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Discovered Devices List */}
      <div className="mt-4 space-y-2">
        <div className="text-xs font-medium text-slate-500 uppercase tracking-wider px-1">
          Discovered on Local Network ({discoveredDevices.length})
        </div>

        {discoveredDevices.length === 0 && !isScanning ? (
          <div className="p-6 text-center border border-dashed border-slate-200 rounded-lg">
            <Wifi className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-medium text-slate-700">No Fire TV devices found yet</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 leading-normal">
              Make sure your Fire TV is on the same Wi-Fi network and has ADB Debugging turned ON in Developer Options.
            </p>
            <div className="mt-3 flex items-center justify-center gap-2">
              <button
                onClick={onScan}
                className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
              >
                Scan Again
              </button>
              <button
                onClick={() => setShowManualModal(true)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
              >
                Connect by IP
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {discoveredDevices.map((dev) => {
              const isActive = activeDevice?.ip === dev.ip && (activeDevice.status === 'connected' || activeDevice.status === 'available');
              const isConnecting = connectingIp === dev.ip;

              return (
                <div
                  key={dev.id}
                  className={`p-3 rounded-lg border transition-all flex items-center justify-between gap-3 ${
                    isActive
                      ? 'bg-blue-50/70 border-blue-200 shadow-xs'
                      : 'bg-white hover:bg-slate-50/80 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Wifi className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {dev.name}
                        </span>
                        {isActive && (
                          <span className="text-[10px] font-medium text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                        <span className="font-mono tabular-nums">{dev.ip}:{dev.port}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="capitalize">{dev.method.replace('_', ' ')}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isActive ? (
                      <button
                        onClick={onDisconnect}
                        className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                      >
                        Disconnect
                      </button>
                    ) : (
                      <button
                        onClick={() => handleQuickConnect(dev)}
                        disabled={isConnecting}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-md shadow-xs transition-colors flex items-center gap-1.5"
                      >
                        {isConnecting ? (
                          <>
                            <RefreshCw className="w-3 h-3 animate-spin" />
                            <span>Connecting...</span>
                          </>
                        ) : (
                          <>
                            <span>Connect</span>
                            <ArrowRight className="w-3 h-3" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Saved / Remembered Devices */}
      {savedDevices.length > 0 && (
        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider px-1 mb-2">
            Remembered Devices ({savedDevices.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {savedDevices.map((dev) => (
              <div
                key={dev.ip}
                className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs"
              >
                <div className="min-w-0 pr-2">
                  <p className="font-medium text-slate-800 truncate">{dev.name}</p>
                  <p className="font-mono text-slate-500 text-[11px] mt-0.5 tabular-nums">
                    {dev.ip}:{dev.port}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleQuickConnect(dev)}
                    disabled={activeDevice?.ip === dev.ip}
                    className="px-2 py-1 text-[11px] font-medium text-blue-600 hover:bg-blue-50 rounded disabled:opacity-40"
                  >
                    {activeDevice?.ip === dev.ip ? 'Connected' : 'Reconnect'}
                  </button>
                  <button
                    onClick={() => onForgetDevice(dev.ip)}
                    title="Forget Device"
                    className="p-1 text-slate-400 hover:text-rose-600 rounded"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Manual Connection Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900 text-sm">
                Connect Fire TV Manually
              </h3>
              <button
                onClick={() => setShowManualModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleManualSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Fire TV IP Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 192.168.1.105"
                  value={manualIp}
                  onChange={(e) => setManualIp(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Find on TV: Settings → My Fire TV → About → Network.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ADB Port
                  </label>
                  <input
                    type="number"
                    value={manualPort}
                    onChange={(e) => setManualPort(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Friendly Name (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Bedroom Fire TV"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {manualError && (
                <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{manualError}</span>
                </div>
              )}

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={connectingIp !== null}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
                >
                  {connectingIp ? (
                    <>
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      <span>Connecting...</span>
                    </>
                  ) : (
                    <span>Connect Device</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
