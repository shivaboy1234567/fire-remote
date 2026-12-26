export interface FireDevice {
  id: string;
  name: string;
  ip: string;
  port: number;
  status: 'connected' | 'available' | 'authorizing' | 'unauthorized' | 'disconnected' | 'error';
  model?: string;
  method: 'ssdp' | 'port_probe' | 'adb_daemon' | 'manual';
  connectedAt?: string;
  resolution?: { width: number; height: number };
  lastError?: string;
}

export type InputMode = 'remote' | 'mouse' | 'keyboard' | 'diagnostics';

export interface MouseSettings {
  sensitivity: number; // 0.5 to 3.0
  acceleration: boolean;
  invertScroll: boolean;
  tvWidth: number;
  tvHeight: number;
  showPointerGuide: boolean;
}

export interface RecentPhrase {
  id: string;
  text: string;
  timestamp: number;
}
