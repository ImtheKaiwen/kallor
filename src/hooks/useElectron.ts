import { useEffect, useState } from 'react';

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

export const useElectron = () => {
  const isElectron = typeof window !== 'undefined' && !!window.electronAPI;

  const resizeWindow = async (width: number, height: number) => {
    if (isElectron) {
      await window.electronAPI.resizeWindow(width, height);
    }
  };

  const setIgnoreMouse = (ignore: boolean) => {
    if (isElectron) {
      window.electronAPI.setIgnoreMouse(ignore);
    }
  };

  const openWindow = (url: string, options?: OpenWindowOptions) => {
    if (isElectron) {
      window.electronAPI.openWindow(url, options);
    }
  };

  const getScreenSourceId = async (): Promise<string> => {
    if (isElectron) {
      return await window.electronAPI.getScreenSourceId();
    }
    return '';
  };

  const writeToClipboard = (data: { text?: string; type?: 'text' | 'image'; base64Image?: string }) => {
    if (isElectron) {
      window.electronAPI.writeToClipboard(data);
    } else {
      if (data.text) {
        navigator.clipboard.writeText(data.text);
      }
    }
  };

  const quitApp = () => {
    if (isElectron) {
      window.electronAPI.quitApp();
    }
  };

  return {
    isElectron,
    resizeWindow,
    setIgnoreMouse,
    openWindow,
    getScreenSourceId,
    writeToClipboard,
    quitApp,
  };
};

export const useSystemStats = () => {
  const [stats, setStats] = useState<SystemStats>({ cpu: 0, ram: 0 });
  const { isElectron } = useElectron();

  useEffect(() => {
    if (!isElectron) return;
    const unsubscribe = window.electronAPI.onSystemStats((data) => {
      setStats(data);
    });
    return () => {
      unsubscribe();
    };
  }, [isElectron]);

  return stats;
};
