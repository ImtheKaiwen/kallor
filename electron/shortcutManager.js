import { globalShortcut } from 'electron';

export class ShortcutManager {
  constructor(mainWindow) {
    this.mainWindow = mainWindow;
    this.shortcuts = [];
  }

  register(accelerator, action) {
    const success = globalShortcut.register(accelerator, () => {
      this.handleAction(action);
    });

    if (success) {
      this.shortcuts.push({ accelerator, action });
      console.log(`Registered shortcut: ${accelerator} -> ${action}`);
    } else {
      console.error(`Failed to register shortcut: ${accelerator}`);
    }
  }

  unregisterAll() {
    globalShortcut.unregisterAll();
    this.shortcuts = [];
  }

  handleAction(action) {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;

    // Send the shortcut event to the renderer process
    this.mainWindow.webContents.send('shortcut-action', action);

    // Handle local Electron process operations
    if (action === 'toggle-visibility') {
      if (this.mainWindow.isVisible()) {
        this.mainWindow.hide();
      } else {
        this.mainWindow.show();
      }
    }
  }
}
export default ShortcutManager;
