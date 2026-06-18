# create-kaiwen-island

A highly modular, customizable, and professional desktop widget scaffolding tool that generates an apple-style Dynamic Island wrapper powered by Electron, React, TypeScript, Vite, and Framer Motion.

This project comes pre-configured with a Finite State Machine (FSM) for layout transitions, global operating system shortcut bindings, and screen positioning options (docking and dragging).

---

## Key Features

1. **Finite State Machine (FSM) State Management**
   Manage capsule state, width, height, and border radius dynamically. Transitions are verified before executing using state configuration rules.

2. **Self-Contained State Modules**
   Each visual state resides in its own folder containing a component view (`index.tsx`), a local stylesheet (`styles.css`), and an FSM config definition (`config.ts`).

3. **Global Shortcut Manager**
   Register and capture global keyboard accelerators (e.g., `Ctrl+Alt+I` to hide/show, `Ctrl+Alt+Space` to pause/resume) dynamically from the renderer process.

4. **Dynamic Overlay Positioning**
   Dock the island in 9 quadrants across the screen (e.g., top-left, top-center, bottom-right) or enable free-form dragging using Framer Motion.

5. **Multi-Window Support**
   Spawn secondary windows from the primary island widget using a secure IPC preload bridge.

6. **Type-Safe Development**
   Full TypeScript declarations for Electron IPC methods and state configs.

---

## Scaffolding a New Project

To create a new project using this template, execute the following command:

```bash
npx create-kaiwen-island my-new-island
```

Alternatively, run it locally:

```bash
node bin/cli.js my-new-island
```

---

## Getting Started

Once the project is generated, navigate to the directory, install dependencies, and launch the application:

```bash
cd my-new-island
npm install
npm run start
```

### Build for Production

To build the client assets for production:

```bash
npm run build
```

---

## Technical Architecture

### 1. State Manager Configuration
States are defined as standalone objects adhering to the `StateConfig` interface:

```typescript
export interface StateConfig {
  name: string;
  width: number;
  height: number;
  borderRadius: number;
  component: ComponentType<any>;
  allowedTransitions?: string[];
}
```

Register new states inside the central registry located in `src/components/DynamicIsland/states/registry.ts`:

```typescript
import { stateManager } from '../stateManager';
import { MyState } from './MyState/config';

export function registerAllStates() {
  stateManager.registerState(MyState);
}
```

### 2. Navigation History Stack
The application tracks state transitions in a lightweight history stack to support back navigation.

* **`navigateTo(state)`**: Transitions the island to a target state and pushes the current state to the history stack.
* **`goBack()`**: Pops the last state from the stack and returns the island to it. Falls back to `IDLE` if the history is empty.
* **`clearHistory()`**: Discards all history states.

### 3. Click-Through Overlay Window
The application utilizes a fullscreen transparent BrowserWindow in Electron. By default, mouse pointer events are passed directly through the window using the `setIgnoreMouseEvents` Electron API.

* When the pointer enters the Dynamic Island capsule, the renderer process instructs Electron to capture mouse clicks.
* When the pointer leaves the capsule, the window returns to a click-through state, ensuring the desktop remains fully usable.

---

## Global Shortcut Bindings

Default shortcuts are registered inside `electron/main.js` using the custom `ShortcutManager`:

* `Ctrl+Alt+I`: Toggle widget visibility (hide/show).
* `Ctrl+Alt+Space`: Pause or resume active timers.
* `Ctrl+Alt+D`: Force transition to the dashboard view.

Developers can register custom accelerators dynamically by dispatching events over the preload channel:

```javascript
window.electronAPI.registerShortcut('Ctrl+Alt+X', 'custom-renderer-action');
```

And handle them inside React:

```typescript
useEffect(() => {
  const unsubscribe = window.electronAPI.onShortcutAction((action) => {
    if (action === 'custom-renderer-action') {
      // Execute custom logic
    }
  });
  return () => unsubscribe();
}, []);
```
