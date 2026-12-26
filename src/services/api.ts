import { FireDevice } from '../types';

export const api = {
  async getStatus() {
    const res = await fetch('/api/status');
    if (!res.ok) throw new Error('Failed to fetch system status');
    return res.json();
  },

  async discoverDevices(): Promise<{ devices: FireDevice[]; scannedSubnets: string[]; count: number }> {
    const res = await fetch('/api/discovery');
    if (!res.ok) throw new Error('Device discovery failed');
    return res.json();
  },

  async connectDevice(ip: string, port = 5555, name?: string): Promise<{ success: boolean; device: FireDevice; needsAuth?: boolean; message?: string }> {
    const res = await fetch('/api/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip, port, name })
    });
    return res.json();
  },

  async disconnectDevice(): Promise<{ success: boolean; message?: string }> {
    const res = await fetch('/api/disconnect', { method: 'POST' });
    return res.json();
  },

  async sendKey(keycode: string): Promise<{ success: boolean; latencyMs?: number; keycode: string }> {
    const res = await fetch('/api/remote/key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keycode })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to dispatch keyevent');
    }
    return res.json();
  },

  async sendMouseAction(action: 'click' | 'right_click' | 'move' | 'scroll', x: number, y: number, deltaX = 0, deltaY = 0) {
    const res = await fetch('/api/mouse/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, x, y, deltaX, deltaY })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to dispatch mouse action');
    }
    return res.json();
  },

  async sendKeyboardText(text: string, sendEnter = false): Promise<{ success: boolean; textLength: number; latencyMs?: number }> {
    const res = await fetch('/api/keyboard/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, sendEnter })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to send keyboard text');
    }
    return res.json();
  },

  async probeDevice(ip: string, port = 5555) {
    const res = await fetch('/api/diagnostics/probe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip, port })
    });
    return res.json();
  }
};
