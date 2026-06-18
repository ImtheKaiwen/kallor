import type { ComponentType } from 'react';

export interface StateConfig {
  name: string;
  width: number;
  height: number;
  borderRadius: number;
  component: ComponentType<any>;
  allowedTransitions?: string[]; // Bu duruma geçiş yapabilen kaynak durum listesi. Boş ise her yerden geçişe izin verilir.
}

class IslandStateManager {
  private states = new Map<string, StateConfig>();

  registerState(config: StateConfig) {
    this.states.set(config.name, config);
  }

  unregisterState(name: string) {
    this.states.delete(name);
  }

  getState(name: string): StateConfig | undefined {
    return this.states.get(name);
  }

  getAllStates(): string[] {
    return Array.from(this.states.keys());
  }

  canTransition(from: string, to: string): boolean {
    const toConfig = this.states.get(to);
    if (!toConfig) return false;

    // Hedef durum geçiş kısıtlaması tanımlamışsa kontrol et
    if (toConfig.allowedTransitions && toConfig.allowedTransitions.length > 0) {
      return toConfig.allowedTransitions.includes(from);
    }

    return true;
  }
}

export const stateManager = new IslandStateManager();
