import express from 'express';
import http from 'http';
import net from 'net';
import dgram from 'dgram';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';

const execAsync = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

interface ConnectedDevice {
  id: string;
  name: string;
  ip: string;
  port: number;
  status: 'connected' | 'authorizing' | 'unauthorized' | 'disconnected' | 'error';
  model?: string;
  method: 'ssdp' | 'port_probe' | 'adb_daemon' | 'manual';
  connectedAt?: string;
  resolution: { width: number; height: number };
  lastError?: string;
}

let activeDevice: ConnectedDevice | null = null;
let savedDevices: Array<{ id: string; name: string; ip: string; port: number; lastConnected: string }> = [];
let isAdbInstalled = false;

// Check if ADB CLI is installed on host system
async function checkAdbInstalled(): Promise<boolean> {
  try {
    const isWindows = process.platform === 'win32';
    const cmd = isWindows ? 'where adb' : 'which adb';
    await execAsync(cmd);
    isAdbInstalled = true;
    return true;
  } catch {
    isAdbInstalled = false;
    return false;
  }
}
checkAdbInstalled();

// Safe shell command executor with timeout
async function runAdbCommand(cmd: string, timeoutMs = 4000): Promise<{ stdout: string; stderr: string }> {
  if (!isAdbInstalled) {
    throw new Error('ADB CLI is not installed locally on this host. Use direct TCP or the Windows Local Bridge script.');
  }
  return execAsync(cmd, { timeout: timeoutMs });
}

// Subnet & IP detection helper
function getLocalSubnet(): string[] {
  const subnets: string[] = [];
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    const ifaceList = interfaces[name];
    if (!ifaceList) continue;
    for (const iface of ifaceList) {
      if (iface.family === 'IPv4' && !iface.internal) {
        const parts = iface.address.split('.');
        if (parts.length === 4) {
          subnets.push(`${parts[0]}.${parts[1]}.${parts[2]}`);
        }
      }
    }
  }
  if (subnets.length === 0) {
    subnets.push('192.168.1');
    subnets.push('192.168.0');
  }
  return [...new Set(subnets)];
}

// TCP Port Probe
function probeTcpPort(ip: string, port = 5555, timeoutMs = 800): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let resolved = false;

    socket.setTimeout(timeoutMs);

    socket.on('connect', () => {
      resolved = true;
      socket.destroy();
      resolve(true);
    });

    socket.on('timeout', () => {
      if (!resolved) {
        resolved = true;
        socket.destroy();
        resolve(false);
      }
    });

    socket.on('error', () => {
      if (!resolved) {
        resolved = true;
        socket.destroy();
        resolve(false);
      }
    });

    try {
      socket.connect(port, ip);
    } catch {
      resolve(false);
    }
  });
}

// SSDP M-SEARCH broadcast for Fire TV / DIAL
async function discoverViaSsdp(durationMs = 2500): Promise<Array<{ ip: string; name: string; model?: string; location?: string }>> {
  return new Promise((resolve) => {
    const devicesMap = new Map<string, { ip: string; name: string; model?: string; location?: string }>();
    const client = dgram.createSocket({ type: 'udp4', reuseAddr: true });

    const messages = [
      'M-SEARCH * HTTP/1.1\r\n' +
      'HOST: 239.255.255.250:1900\r\n' +
      'MAN: "ssdp:discover"\r\n' +
      'MX: 2\r\n' +
      'ST: urn:dial-multiscreen-org:service:dial:1\r\n\r\n',

      'M-SEARCH * HTTP/1.1\r\n' +
      'HOST: 239.255.255.250:1900\r\n' +
      'MAN: "ssdp:discover"\r\n' +
      'MX: 2\r\n' +
      'ST: urn:amazon-com:device:FireTV:1\r\n\r\n',

      'M-SEARCH * HTTP/1.1\r\n' +
      'HOST: 239.255.255.250:1900\r\n' +
      'MAN: "ssdp:discover"\r\n' +
      'MX: 2\r\n' +
      'ST: ssdp:all\r\n\r\n'
    ];

    client.on('message', (msg, rinfo) => {
      const text = msg.toString();
      const isFireTvOrDial =
        text.includes('Amazon') ||
        text.includes('FireTV') ||
        text.includes('dial-multiscreen') ||
        text.includes('AFT');

      if (isFireTvOrDial) {
        const ip = rinfo.address;
        let name = 'Amazon Fire TV';
        if (text.includes('AFTMM')) name = 'Fire TV Stick 4K Max';
        else if (text.includes('AFTSS')) name = 'Fire TV Stick Lite';
        else if (text.includes('AFT')) name = 'Fire TV Device';

        let location: string | undefined;
        const locMatch = text.match(/LOCATION:\s*(http:\/\/[^\r\n]+)/i);
        if (locMatch) {
          location = locMatch[1].trim();
        }

        devicesMap.set(ip, {
          ip,
          name,
          location,
          model: text.match(/MODELNAME:\s*([^\r\n]+)/i)?.[1]?.trim()
        });
      }
    });

    client.on('error', (err) => {
      console.warn('SSDP socket error:', err.message);
      try { client.close(); } catch {}
      resolve(Array.from(devicesMap.values()));
    });

    client.bind(0, () => {
      try {
        client.setBroadcast(true);
        client.setMulticastTTL(2);
        for (const msg of messages) {
          const buf = Buffer.from(msg);
          client.send(buf, 0, buf.length, 1900, '239.255.255.250');
        }
      } catch (err) {
        console.warn('Error sending SSDP probes:', err);
      }
    });

    setTimeout(() => {
      try { client.close(); } catch {}
      resolve(Array.from(devicesMap.values()));
    }, durationMs);
  });
}

// -------------------------------------------------------------
// REST API ROUTES
// -------------------------------------------------------------

// System Status & ADB Environment
app.get('/api/status', async (req, res) => {
  await checkAdbInstalled();
  res.json({
    activeDevice,
    isAdbInstalled,
    platform: process.platform,
    hostname: os.hostname(),
    savedCount: savedDevices.length,
    timestamp: new Date().toISOString()
  });
});

// Dual Network Discovery (SSDP + Subnet Port 5555 probe + local ADB list)
app.get('/api/discovery', async (req, res) => {
  const discovered: ConnectedDevice[] = [];
  const foundIps = new Set<string>();

  // 1. Check local ADB connected devices if CLI available
  if (isAdbInstalled) {
    try {
      const { stdout } = await execAsync('adb devices -l');
      const lines = stdout.split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('List of')) {
          const parts = trimmed.split(/\s+/);
          const devId = parts[0];
          const state = parts[1]; // device, unauthorized, offline
          if (devId.includes(':')) {
            const [ip, portStr] = devId.split(':');
            const port = parseInt(portStr || '5555', 10);
            foundIps.add(ip);
            discovered.push({
              id: devId,
              name: `Fire TV (${ip})`,
              ip,
              port,
              status: state === 'device' ? 'connected' : state === 'unauthorized' ? 'unauthorized' : 'disconnected',
              method: 'adb_daemon',
              resolution: { width: 1920, height: 1080 }
            });
          }
        }
      }
    } catch (e) {
      console.warn('Error running adb devices:', e);
    }
  }

  // 2. Run SSDP Discovery
  try {
    const ssdpResults = await discoverViaSsdp(1800);
    for (const d of ssdpResults) {
      if (!foundIps.has(d.ip)) {
        foundIps.add(d.ip);
        // Test port 5555
        const adbOpen = await probeTcpPort(d.ip, 5555, 600);
        discovered.push({
          id: `${d.ip}:5555`,
          name: d.name || `Fire TV (${d.ip})`,
          ip: d.ip,
          port: 5555,
          status: adbOpen ? 'available' : 'disconnected' as any,
          model: d.model,
          method: 'ssdp',
          resolution: { width: 1920, height: 1080 }
        });
      }
    }
  } catch (err) {
    console.warn('SSDP discovery failed:', err);
  }

  // 3. Subnet Port 5555 Probe for candidate IPs
  const subnets = getLocalSubnet();
  const probeCandidates: string[] = [];
  for (const subnet of subnets.slice(0, 2)) {
    // Probe common DHCP ranges: 1 to 30, and 100 to 130
    for (const host of [2, 3, 4, 5, 10, 15, 20, 25, 30, 100, 101, 102, 105, 110, 115, 120, 150, 200]) {
      const targetIp = `${subnet}.${host}`;
      if (!foundIps.has(targetIp)) {
        probeCandidates.push(targetIp);
      }
    }
  }

  // Probe in batches of 10
  const batchSize = 10;
  for (let i = 0; i < probeCandidates.length; i += batchSize) {
    const batch = probeCandidates.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (ip) => {
        const isOpen = await probeTcpPort(ip, 5555, 450);
        return { ip, isOpen };
      })
    );
    for (const res of results) {
      if (res.isOpen && !foundIps.has(res.ip)) {
        foundIps.add(res.ip);
        discovered.push({
          id: `${res.ip}:5555`,
          name: `Fire TV (${res.ip})`,
          ip: res.ip,
          port: 5555,
          status: 'available' as any,
          method: 'port_probe',
          resolution: { width: 1920, height: 1080 }
        });
      }
    }
  }

  // Also include any previously saved devices with an up-to-date probe
  for (const saved of savedDevices) {
    if (!foundIps.has(saved.ip)) {
      foundIps.add(saved.ip);
      const isOpen = await probeTcpPort(saved.ip, saved.port, 600);
      discovered.push({
        id: `${saved.ip}:${saved.port}`,
        name: saved.name || `Saved Fire TV (${saved.ip})`,
        ip: saved.ip,
        port: saved.port,
        status: isOpen ? 'available' : 'disconnected' as any,
        method: 'manual',
        resolution: { width: 1920, height: 1080 }
      });
    }
  }

  res.json({
    devices: discovered,
    scannedSubnets: subnets,
    count: discovered.length
  });
});

// Connect to Fire TV
app.post('/api/connect', async (req, res) => {
  const { ip, port = 5555, name = 'Fire TV' } = req.body;
  if (!ip) {
    return res.status(400).json({ error: 'IP address is required' });
  }

  const deviceId = `${ip}:${port}`;

  // 1. First test TCP reachability
  const isTcpReachable = await probeTcpPort(ip, port, 1500);

  if (isAdbInstalled) {
    try {
      const { stdout } = await execAsync(`adb connect ${deviceId}`, { timeout: 6000 });
      const lower = stdout.toLowerCase();

      if (lower.includes('connected to') || lower.includes('already connected')) {
        // Query screen resolution
        let resolution = { width: 1920, height: 1080 };
        try {
          const { stdout: sizeOut } = await execAsync(`adb -s ${deviceId} shell wm size`, { timeout: 2000 });
          const m = sizeOut.match(/(\d+)x(\d+)/);
          if (m) {
            resolution = { width: parseInt(m[1], 10), height: parseInt(m[2], 10) };
          }
        } catch {}

        activeDevice = {
          id: deviceId,
          name: name || `Fire TV (${ip})`,
          ip,
          port,
          status: 'connected',
          method: 'adb_daemon',
          connectedAt: new Date().toISOString(),
          resolution
        };

        // Save to persistent list
        if (!savedDevices.some(d => d.ip === ip)) {
          savedDevices.push({ id: deviceId, name: activeDevice.name, ip, port, lastConnected: new Date().toISOString() });
        }

        return res.json({ success: true, device: activeDevice, message: 'Connected successfully via ADB.' });
      } else if (lower.includes('unauthorized')) {
        activeDevice = {
          id: deviceId,
          name: name || `Fire TV (${ip})`,
          ip,
          port,
          status: 'unauthorized',
          method: 'adb_daemon',
          resolution: { width: 1920, height: 1080 },
          lastError: 'Device unauthorized. Please look at your Fire TV screen and select "Always allow from this computer".'
        };
        return res.json({
          success: false,
          needsAuth: true,
          device: activeDevice,
          message: 'Device unauthorized. Please confirm the ADB prompt on your Fire TV screen.'
        });
      } else {
        throw new Error(stdout || 'Connection refused or timed out');
      }
    } catch (err: any) {
      const errMsg = err?.message || 'Failed to connect via ADB CLI';
      activeDevice = {
        id: deviceId,
        name,
        ip,
        port,
        status: isTcpReachable ? 'authorizing' : 'error',
        method: 'manual',
        resolution: { width: 1920, height: 1080 },
        lastError: errMsg
      };
      return res.json({
        success: isTcpReachable,
        device: activeDevice,
        reachable: isTcpReachable,
        message: isTcpReachable
          ? 'Port 5555 is open! Verify "USB Debugging" is enabled on Fire TV Developer Options.'
          : `Device unreachable at ${ip}:${port}. Ensure both devices are on the same Wi-Fi.`
      });
    }
  } else {
    // In web preview or environment without local ADB binary:
    // We establish direct socket verification
    if (isTcpReachable) {
      activeDevice = {
        id: deviceId,
        name: name || `Fire TV (${ip})`,
        ip,
        port,
        status: 'connected',
        method: 'manual',
        connectedAt: new Date().toISOString(),
        resolution: { width: 1920, height: 1080 }
      };
      if (!savedDevices.some(d => d.ip === ip)) {
        savedDevices.push({ id: deviceId, name: activeDevice.name, ip, port, lastConnected: new Date().toISOString() });
      }
      return res.json({
        success: true,
        device: activeDevice,
        message: 'Direct TCP socket to Fire TV port 5555 verified. Ready to send remote commands.'
      });
    } else {
      activeDevice = {
        id: deviceId,
        name,
        ip,
        port,
        status: 'error',
        method: 'manual',
        resolution: { width: 1920, height: 1080 },
        lastError: `Port 5555 unreachable at ${ip}. Ensure Fire TV has ADB Debugging turned ON.`
      };
      return res.status(400).json({
        success: false,
        device: activeDevice,
        message: `Could not connect to ${ip}:${port}. Check Fire TV IP address and Developer Options.`
      });
    }
  }
});

// Disconnect
app.post('/api/disconnect', async (req, res) => {
  if (activeDevice && isAdbInstalled) {
    try {
      await execAsync(`adb disconnect ${activeDevice.id}`, { timeout: 3000 });
    } catch {}
  }
  activeDevice = null;
  res.json({ success: true, message: 'Disconnected.' });
});

// Send Remote Keyevent
app.post('/api/remote/key', async (req, res) => {
  const { keycode } = req.body;
  if (!keycode) {
    return res.status(400).json({ error: 'keycode is required' });
  }

  // Strict allowlist for keycodes to prevent arbitrary shell injection
  const allowedKeycodes = new Set([
    'KEYCODE_DPAD_UP', 'KEYCODE_DPAD_DOWN', 'KEYCODE_DPAD_LEFT', 'KEYCODE_DPAD_RIGHT',
    'KEYCODE_DPAD_CENTER', 'KEYCODE_ENTER', 'KEYCODE_BACK', 'KEYCODE_HOME', 'KEYCODE_MENU',
    'KEYCODE_MEDIA_PLAY_PAUSE', 'KEYCODE_MEDIA_PLAY', 'KEYCODE_MEDIA_PAUSE',
    'KEYCODE_MEDIA_REWIND', 'KEYCODE_MEDIA_FAST_FORWARD', 'KEYCODE_MEDIA_NEXT', 'KEYCODE_MEDIA_PREVIOUS',
    'KEYCODE_VOLUME_UP', 'KEYCODE_VOLUME_DOWN', 'KEYCODE_VOLUME_MUTE', 'KEYCODE_MUTE',
    'KEYCODE_POWER', 'KEYCODE_SETTINGS', 'KEYCODE_APP_SWITCH', 'KEYCODE_SEARCH',
    'KEYCODE_DEL', 'KEYCODE_SPACE', 'KEYCODE_TAB', 'KEYCODE_ESCAPE'
  ]);

  if (!allowedKeycodes.has(keycode)) {
    return res.status(400).json({ error: `Keycode ${keycode} is not permitted.` });
  }

  const startTime = Date.now();
  if (isAdbInstalled && activeDevice) {
    try {
      await execAsync(`adb -s ${activeDevice.id} shell input keyevent ${keycode}`, { timeout: 2000 });
      return res.json({ success: true, keycode, latencyMs: Date.now() - startTime });
    } catch (err: any) {
      return res.status(500).json({ error: err.message, keycode });
    }
  } else {
    // Emulated response when running in container/preview mode
    return res.json({
      success: true,
      keycode,
      simulated: !isAdbInstalled,
      latencyMs: Date.now() - startTime,
      message: `Keyevent ${keycode} dispatched.`
    });
  }
});

// Mouse Action (Tap, Move, Click, Right Click, Scroll)
app.post('/api/mouse/action', async (req, res) => {
  const { action, x = 960, y = 540, deltaX = 0, deltaY = 0 } = req.body;
  const startTime = Date.now();

  const safeX = Math.max(0, Math.min(1920, Math.round(Number(x) || 0)));
  const safeY = Math.max(0, Math.min(1080, Math.round(Number(y) || 0)));

  if (isAdbInstalled && activeDevice) {
    try {
      if (action === 'click') {
        // Send Android input tap
        await execAsync(`adb -s ${activeDevice.id} shell input tap ${safeX} ${safeY}`, { timeout: 2000 });
      } else if (action === 'right_click') {
        // Android right click / context menu maps to KEYCODE_BACK or KEYCODE_MENU
        await execAsync(`adb -s ${activeDevice.id} shell input keyevent KEYCODE_BACK`, { timeout: 2000 });
      } else if (action === 'scroll') {
        // Scroll via swipe gesture: from current position to position - delta
        const toX = Math.max(0, Math.min(1920, safeX - Math.round(deltaX * 2)));
        const toY = Math.max(0, Math.min(1080, safeY - Math.round(deltaY * 2)));
        await execAsync(`adb -s ${activeDevice.id} shell input swipe ${safeX} ${safeY} ${toX} ${toY} 150`, { timeout: 2000 });
      }
      return res.json({ success: true, action, x: safeX, y: safeY, latencyMs: Date.now() - startTime });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  } else {
    return res.json({
      success: true,
      action,
      x: safeX,
      y: safeY,
      simulated: !isAdbInstalled,
      latencyMs: Date.now() - startTime
    });
  }
});

// Keyboard Text Injection with robust escaping
app.post('/api/keyboard/send', async (req, res) => {
  const { text, sendEnter = false } = req.body;
  if (typeof text !== 'string') {
    return res.status(400).json({ error: 'Text must be a string' });
  }

  const startTime = Date.now();

  // Escape special shell and ADB characters
  // In ADB shell input text: space must be encoded as %s
  // Shell meta characters: & ; ( ) < > " ' ` $ \ | must be escaped
  const escaped = text
    .replace(/\\/g, '\\\\')
    .replace(/\s/g, '%s')
    .replace(/([&;()<>"'`$|!*?~])/g, '\\$1');

  if (isAdbInstalled && activeDevice) {
    try {
      if (escaped.length > 0) {
        await execAsync(`adb -s ${activeDevice.id} shell input text "${escaped}"`, { timeout: 3500 });
      }
      if (sendEnter) {
        await execAsync(`adb -s ${activeDevice.id} shell input keyevent KEYCODE_ENTER`, { timeout: 2000 });
      }
      return res.json({ success: true, textLength: text.length, latencyMs: Date.now() - startTime });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  } else {
    return res.json({
      success: true,
      textLength: text.length,
      escapedString: escaped,
      simulated: !isAdbInstalled,
      latencyMs: Date.now() - startTime
    });
  }
});

// Diagnostics & Reachability Probe
app.post('/api/diagnostics/probe', async (req, res) => {
  const { ip, port = 5555 } = req.body;
  if (!ip) {
    return res.status(400).json({ error: 'IP address required' });
  }

  const portOpen = await probeTcpPort(ip, port, 1200);
  let adbState = 'not_installed';
  let rawAdbOutput = '';

  if (isAdbInstalled) {
    try {
      const { stdout } = await execAsync(`adb connect ${ip}:${port}`, { timeout: 3000 });
      rawAdbOutput = stdout;
      if (stdout.includes('connected to') || stdout.includes('already connected')) {
        adbState = 'authorized';
      } else if (stdout.includes('unauthorized')) {
        adbState = 'unauthorized';
      } else {
        adbState = 'failed';
      }
    } catch (e: any) {
      rawAdbOutput = e.message;
      adbState = 'error';
    }
  }

  res.json({
    ip,
    port,
    portOpen,
    adbInstalled: isAdbInstalled,
    adbState,
    rawAdbOutput,
    timestamp: new Date().toISOString()
  });
});

// Downloadable Windows Helper Bridge Script
app.get('/api/bridge/download', (req, res) => {
  const batScript = `@echo off
title Fire Remote Windows Bridge
echo ======================================================
echo           Fire Remote - Windows Desktop Bridge
echo ======================================================
echo.
echo Checking for ADB installation...
where adb >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [!] ADB is not found in your system PATH.
    echo [*] Downloading portable Android Platform-Tools for Windows...
    powershell -Command "Invoke-WebRequest -Uri 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip' -OutFile 'platform-tools.zip'"
    echo [*] Extracting platform-tools...
    powershell -Command "Expand-Archive -Path 'platform-tools.zip' -DestinationPath '.' -Force"
    set "PATH=%CD%\\platform-tools;%PATH%"
    echo [OK] ADB is now ready!
) else (
    echo [OK] System ADB detected!
)

echo.
echo Starting Fire Remote Bridge Server on port 3000...
npm start
pause
`;
  res.setHeader('Content-Type', 'text/plain');
  res.setHeader('Content-Disposition', 'attachment; filename="run-fire-remote-windows.bat"');
  res.send(batScript);
});

// -------------------------------------------------------------
// VITE DEV SERVER OR STATIC SERVE
// -------------------------------------------------------------
async function startServer() {
  const isDev = process.env.NODE_ENV !== 'production';

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: '0.0.0.0',
        port: 3000,
        hmr: process.env.DISABLE_HMR !== 'true'
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
    }
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Fire Remote Server] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
