import React, { useState } from 'react';
import {
  HelpCircle, CheckCircle2, AlertTriangle, Download, Terminal,
  Cpu, Wifi, ExternalLink, RefreshCw, Shield, Play
} from 'lucide-react';
import { api } from '../services/api';
import { FireDevice } from '../types';

interface DiagnosticsPanelProps {
  activeDevice: FireDevice | null;
  onConnect: (ip: string, port?: number) => Promise<void>;
}

export const DiagnosticsPanel: React.FC<DiagnosticsPanelProps> = ({
  activeDevice,
  onConnect
}) => {
  const [probeIp, setProbeIp] = useState(activeDevice?.ip || '192.168.1.100');
  const [probePort, setProbePort] = useState('5555');
  const [isProbing, setIsProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<any>(null);

  const handleRunProbe = async () => {
    setIsProbing(true);
    setProbeResult(null);
    try {
      const port = parseInt(probePort, 10) || 5555;
      const res = await api.probeDevice(probeIp.trim(), port);
      setProbeResult(res);
    } catch (err: any) {
      setProbeResult({ error: err.message || 'Probe failed' });
    } finally {
      setIsProbing(false);
    }
  };

  const handleDownloadWindowsLauncher = () => {
    window.location.href = '/api/bridge/download';
  };

  return (
    <div className="space-y-6">
      {/* Windows Local Bridge Callout */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-xl shadow-xs p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Terminal className="w-5 h-5 text-blue-300" />
              <h3 className="font-semibold text-base tracking-tight">
                Windows Desktop Bridge Helper
              </h3>
              <span className="text-[11px] bg-blue-500/30 text-blue-200 border border-blue-400/30 px-2 py-0.5 rounded">
                Official Windows Runner
              </span>
            </div>
            <p className="text-xs text-blue-100 max-w-xl leading-relaxed">
              When running locally on Windows, our launcher automatically detects system ADB or downloads portable Google platform-tools, launches the bridge on port 3000, and enables seamless mouse & keyboard control.
            </p>
          </div>

          <button
            onClick={handleDownloadWindowsLauncher}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-blue-950 hover:bg-blue-50 rounded-lg text-xs font-semibold shadow-sm transition-colors shrink-0"
          >
            <Download className="w-4 h-4 text-blue-600" />
            <span>Download Windows .bat Launcher</span>
          </button>
        </div>
      </div>

      {/* 3-Step Setup Guide */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-6">
        <h3 className="text-sm font-semibold text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
          <Shield className="w-4 h-4 text-blue-600" />
          <span>Fire TV Setup Checklist (One-Time Setup)</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Step 1 */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
            <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
              1
            </div>
            <h4 className="text-xs font-semibold text-slate-800">
              Unlock Developer Options
            </h4>
            <p className="text-xs text-slate-600 leading-normal">
              On your Fire TV, go to <strong>Settings → My Fire TV → About</strong>. Highlight your Fire TV's name and press the remote's center button <strong>7 times</strong> until you see "No need, you are already a developer."
            </p>
          </div>

          {/* Step 2 */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
            <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
              2
            </div>
            <h4 className="text-xs font-semibold text-slate-800">
              Turn ON "ADB Debugging"
            </h4>
            <p className="text-xs text-slate-600 leading-normal">
              Press Back, open <strong>Developer Options</strong>, and toggle <strong>ADB Debugging</strong> to <strong>ON</strong>. This opens port 5555 so your Windows PC can connect over Wi-Fi.
            </p>
          </div>

          {/* Step 3 */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
            <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
              3
            </div>
            <h4 className="text-xs font-semibold text-slate-800">
              Allow PC Authorization
            </h4>
            <p className="text-xs text-slate-600 leading-normal">
              When connecting for the first time, look at your TV screen for the dialog: <em>"Allow USB debugging?"</em>. Check <strong>"Always allow from this computer"</strong> and click <strong>OK</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* Live Diagnostic Probe Tool */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-6">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
              Live Network & Port 5555 Probe
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Verify TCP socket reachability and ADB authorization on your local subnet
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-end gap-3 max-w-xl mb-4">
          <div className="flex-1 w-full">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Fire TV IP Address
            </label>
            <input
              type="text"
              value={probeIp}
              onChange={(e) => setProbeIp(e.target.value)}
              placeholder="e.g. 192.168.1.100"
              className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="w-24">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Port
            </label>
            <input
              type="number"
              value={probePort}
              onChange={(e) => setProbePort(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            onClick={handleRunProbe}
            disabled={isProbing || !probeIp.trim()}
            className="w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium shadow-xs disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 shrink-0"
          >
            {isProbing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Testing...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Test Reachability</span>
              </>
            )}
          </button>
        </div>

        {/* Diagnostic Results Box */}
        {probeResult && (
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 text-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
              <span className="font-semibold text-slate-800">
                Diagnostic Results for {probeResult.ip}:{probeResult.port}
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                {new Date(probeResult.timestamp).toLocaleTimeString()}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center gap-2">
                {probeResult.portOpen ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <div>
                  <span className="font-medium text-slate-800">TCP Port 5555: </span>
                  <span className={probeResult.portOpen ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                    {probeResult.portOpen ? 'OPEN (Responding)' : 'CLOSED (Unreachable)'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {probeResult.adbState === 'authorized' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <Shield className="w-4 h-4 text-blue-600 shrink-0" />
                )}
                <div>
                  <span className="font-medium text-slate-800">ADB State: </span>
                  <span className="text-slate-700 font-mono">
                    {probeResult.adbState}
                  </span>
                </div>
              </div>
            </div>

            {probeResult.rawAdbOutput && (
              <div className="pt-2">
                <span className="text-[11px] font-medium text-slate-500 block mb-1">
                  Raw Output:
                </span>
                <pre className="font-mono text-[11px] bg-white p-2.5 rounded border border-slate-200 text-slate-700 overflow-x-auto">
                  {probeResult.rawAdbOutput}
                </pre>
              </div>
            )}

            {probeResult.portOpen && (
              <div className="pt-2">
                <button
                  onClick={() => onConnect(probeResult.ip, probeResult.port)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium text-xs shadow-xs transition-colors"
                >
                  Connect to this Device Now
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
