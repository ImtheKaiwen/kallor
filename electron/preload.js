const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  resizeWindow: (width, height) => ipcRenderer.invoke('resize-island', width, height),
  setIgnoreMouse: (ignore) => ipcRenderer.send('set-ignore-mouse', ignore),
  openWindow: (url, options) => ipcRenderer.send('open-window', url, options),
  onSystemStats: (callback) => {
    const subscription = (event, value) => callback(value);
    ipcRenderer.on('system-stats', subscription);
    return () => {
      ipcRenderer.removeListener('system-stats', subscription);
    };
  },
  registerShortcut: (accelerator, action) => ipcRenderer.send('register-shortcut', { accelerator, action }),
  unregisterAllShortcuts: () => ipcRenderer.send('unregister-all-shortcuts'),
  onShortcutAction: (callback) => {
    const subscription = (event, action) => callback(action);
    ipcRenderer.on('shortcut-action', subscription);
    return () => {
      ipcRenderer.removeListener('shortcut-action', subscription);
    };
  },
  getScreenSourceId: () => ipcRenderer.invoke('get-screen-source-id'),
  writeToClipboard: (data) => ipcRenderer.send('write-to-clipboard', data),
  quitApp: () => ipcRenderer.send('quit-app'),
});