export {};

export interface SystemStats {
  cpu: number;
  ram: number;
}

export interface OpenWindowOptions {
  width?: number;
  height?: number;
  modal?: boolean;
  transparent?: boolean;
  frame?: boolean;
  alwaysOnTop?: boolean;
  devtools?: boolean;
}

declare global {
  interface Window {
    electronAPI: {
      resizeWindow: (w: number, h: number) => Promise<void>;
      setIgnoreMouse: (ignore: boolean) => void;
      openWindow: (url: string, options?: OpenWindowOptions) => void;
      onSystemStats: (callback: (stats: SystemStats) => void) => () => void;
      registerShortcut: (accelerator: string, action: string) => void;
      unregisterAllShortcuts: () => void;
      onShortcutAction: (callback: (action: string) => void) => () => void;
      getScreenSourceId: () => Promise<string>;
      writeToClipboard: (data: { text?: string; type?: 'text' | 'image'; base64Image?: string }) => void;
      quitApp: () => void;
    };
  }
}