import { app, BrowserWindow, ipcMain, screen, Menu, Tray, desktopCapturer, clipboard, nativeImage, dialog } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import os from 'os';
import { ShortcutManager } from './shortcutManager.js';
import pkg from 'electron-updater';
const { autoUpdater } = pkg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow = null;
let tray = null;
let statsInterval = null;
let shortcutManager = null;
const isProd = app.isPackaged || process.argv.includes('--production');

// Sürükle-bırak veya sistem bilgileri için CPU hesaplama fonksiyonu
function getCpuUsage() {
  const cpus = os.cpus();
  let user = 0, nice = 0, sys = 0, idle = 0, irq = 0;
  for (const cpu of cpus) {
    user += cpu.times.user;
    nice += cpu.times.nice;
    sys += cpu.times.sys;
    idle += cpu.times.idle;
    irq += cpu.times.irq;
  }
  const total = user + nice + sys + idle + irq;
  return { idle, total };
}

let startCpu = getCpuUsage();

function createWindow() {
  const display = screen.getPrimaryDisplay().workAreaSize;
  const windowWidth = display.width;
  const windowHeight = display.height;

  mainWindow = new BrowserWindow({
    width: windowWidth,
    height: windowHeight,
    x: 0,
    y: 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Geliştirme ortamında devtools'u açalım (üretim modunda açılmaz)
  if (!isProd) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  // Varsayılan olarak fare tıklamalarını arkadaki pencerelere geçirelim (click-through)
  mainWindow.setIgnoreMouseEvents(true, { forward: true });
  mainWindow.setAlwaysOnTop(true, 'screen-saver');

  if (isProd) {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  } else {
    mainWindow.loadURL('http://localhost:5173');
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Sistem Tepsisi (Tray) Oluşturma
function createTray() {
  // Basit bir şablon ikon (1x1 şeffaf png veya standart bir simge kullanılabilir, şimdilik varsayılan ikon yoksa metin gösterir)
  // Tray için uygulama simgesini kullanacağız.
  // İşletim sisteminde tray çalışabilmesi için bir tray oluşturuyoruz.
  tray = new Tray(path.join(__dirname, '../public/kallor.ico')); 
  
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Dinamik Adayı Göster / Gizle',
      click: () => {
        if (mainWindow) {
          if (mainWindow.isVisible()) {
            mainWindow.hide();
          } else {
            mainWindow.show();
          }
        } else {
          createWindow();
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Çıkış',
      click: () => {
        app.quit();
      }
    }
  ]);

  tray.setToolTip('Dynamic Island App');
  tray.setContextMenu(contextMenu);
}

function initializeAutoUpdater() {
  // Disable auto-download to prompt user first
  autoUpdater.autoDownload = false;

  autoUpdater.on('checking-for-update', () => {
    console.log('Checking for updates...');
  });

  autoUpdater.on('update-available', (info) => {
    dialog.showMessageBox({
      type: 'info',
      title: 'Yeni Güncelleme Mevcut',
      message: `Kallor'un yeni bir versiyonu (${info.version}) mevcut. Şimdi indirmek ister misiniz?`,
      buttons: ['İndir', 'Daha Sonra'],
      defaultId: 0,
      cancelId: 1
    }).then((result) => {
      if (result.response === 0) {
        autoUpdater.downloadUpdate();
      }
    });
  });

  autoUpdater.on('update-not-available', () => {
    console.log('Update not available.');
  });

  autoUpdater.on('error', (err) => {
    console.error('Error in auto-updater:', err);
  });

  autoUpdater.on('update-downloaded', (info) => {
    dialog.showMessageBox({
      type: 'info',
      title: 'Güncelleme Hazır',
      message: 'Güncelleme başarıyla indirildi. Yüklemek ve uygulamayı güncellemek için şimdi yeniden başlatın.',
      buttons: ['Yeniden Başlat', 'Daha Sonra'],
      defaultId: 0,
      cancelId: 1
    }).then((result) => {
      if (result.response === 0) {
        autoUpdater.quitAndInstall();
      }
    });
  });

  // Check for updates on startup (only in production)
  if (isProd) {
    autoUpdater.checkForUpdatesAndNotify();
  }
}

app.whenReady().then(() => {
  createWindow();
  initializeAutoUpdater();
  
  // Kısayol Yöneticisini Başlatalım
  shortcutManager = new ShortcutManager(mainWindow);
  shortcutManager.register('Ctrl+Alt+I', 'toggle-visibility');
  shortcutManager.register('Ctrl+Alt+Space', 'pause-resume');
  shortcutManager.register('Ctrl+Alt+D', 'change-state:DASHBOARD');

  try {
    createTray();
  } catch (e) {
    console.log('Tray icon not found, skipping tray creation. Add an icon in public/kallor.ico to enable.');
  }

  // Periyodik olarak CPU ve RAM bilgilerini gönderme
  statsInterval = setInterval(() => {
    const endCpu = getCpuUsage();
    const idleDiff = endCpu.idle - startCpu.idle;
    const totalDiff = endCpu.total - startCpu.total;
    const cpuPercentage = totalDiff > 0 ? Math.round((1 - idleDiff / totalDiff) * 100) : 0;
    startCpu = endCpu;

    const freeMem = os.freemem();
    const totalMem = os.totalmem();
    const ramPercentage = Math.round(((totalMem - freeMem) / totalMem) * 100);

    if (mainWindow && !mainWindow.webContents.isDestroyed()) {
      mainWindow.webContents.send('system-stats', {
        cpu: cpuPercentage,
        ram: ramPercentage,
      });
    }
  }, 1000);

  // IPC: Fare duyarlılığını değiştirme
  ipcMain.on('set-ignore-mouse', (event, ignore) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (ignore) {
        mainWindow.setIgnoreMouseEvents(true, { forward: true });
      } else {
        mainWindow.setIgnoreMouseEvents(false);
      }
    }
  });

  ipcMain.on('quit-app', () => {
    app.quit();
    // Force-exit the Node process so the Vite dev server (concurrently) also terminates
    setTimeout(() => process.exit(0), 200);
  });

  // IPC: Ekran kaynağı kimliği alma (Ekran görüntüsü için)
  ipcMain.handle('get-screen-source-id', async () => {
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    return sources[0]?.id || '';
  });

  // IPC: Panoya veri yazma
  ipcMain.on('write-to-clipboard', (event, { text, type, base64Image }) => {
    if (type === 'image' && base64Image) {
      const img = nativeImage.createFromDataURL(base64Image);
      clipboard.writeImage(img);
    } else if (text) {
      clipboard.writeText(text);
    }
  });

  // IPC: Dinamik kısayol kayıt işlemleri
  ipcMain.on('register-shortcut', (event, { accelerator, action }) => {
    if (shortcutManager) {
      shortcutManager.register(accelerator, action);
    }
  });

  ipcMain.on('unregister-all-shortcuts', () => {
    if (shortcutManager) {
      shortcutManager.unregisterAll();
    }
  });

  // IPC: Adayı konumlandırma / BrowserWindow boyutunu dinamik değiştirme
  ipcMain.handle('resize-island', (event, width, height) => {
    // Pencere artık tam ekran olduğu için yeniden boyutlandırma yapmıyoruz.
    // Geriye uyumluluk için no-op olarak kalabilir.
    return Promise.resolve();
  });

  // IPC: Yeni bağımsız pencere açma (Çoklu Pencere Desteği)
  ipcMain.on('open-window', (event, targetUrl, options = {}) => {
    const parent = mainWindow;
    const childWidth = options.width || 500;
    const childHeight = options.height || 400;

    const childWindow = new BrowserWindow({
      width: childWidth,
      height: childHeight,
      parent: options.modal ? parent : undefined,
      modal: options.modal || false,
      transparent: options.transparent !== undefined ? options.transparent : false,
      frame: options.frame !== undefined ? options.frame : true,
      alwaysOnTop: options.alwaysOnTop || false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    if (targetUrl.startsWith('http')) {
      childWindow.loadURL(targetUrl);
    } else {
      if (isProd) {
        childWindow.loadFile(path.join(__dirname, '../dist/index.html'), { hash: targetUrl });
      } else {
        childWindow.loadURL(`http://localhost:5173${targetUrl}`);
      }
    }

    if (options.devtools) {
      childWindow.webContents.openDevTools({ mode: 'detach' });
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  if (statsInterval) {
    clearInterval(statsInterval);
  }
  if (shortcutManager) {
    shortcutManager.unregisterAll();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
