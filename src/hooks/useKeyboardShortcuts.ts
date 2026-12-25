import { useEffect } from 'react';
import { useFlightyStore } from '../store/useFlightyStore';

/**
 * Global cockpit keyboard shortcuts:
 * - Cmd/Ctrl+K: Command Palette quick search
 * - M / D / A / B: Switch Map, FlightDeck, ACARS Feed, Fleet DB views
 * - F: Toggle Filters sidebar
 * - L: Open Weather & Map Layers panel
 * - 3: Toggle 3D Flight Chase view
 * - ?: Show Keyboard Shortcuts modal
 * - Esc: Close open modals / replay
 */
export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      // Cmd/Ctrl + K works even inside inputs
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const st = useFlightyStore.getState();
        st.setCommandPaletteOpen(!st.commandPaletteOpen);
        return;
      }

      if (e.key === 'Escape') {
        const st = useFlightyStore.getState();
        if (st.commandPaletteOpen) st.setCommandPaletteOpen(false);
        else if (st.settingsOpen) st.setSettingsOpen(false);
        else if (st.alertsOpen) st.setAlertsOpen(false);
        else if (st.shortcutsOpen) st.setShortcutsOpen(false);
        else if (st.replay.active) st.stopReplay();
        else if (st.selectedMetarIcao) st.setSelectedMetarIcao(null);
        else if (st.selectedSigmetId) st.setSelectedSigmetId(null);
        return;
      }

      if (isInputFocused || e.metaKey || e.ctrlKey || e.altKey) return;

      const st = useFlightyStore.getState();
      const k = e.key.toLowerCase();

      if (k === 'm') {
        st.setActiveView('map');
      } else if (k === 'd') {
        st.setActiveView('flightdeck');
      } else if (k === 'a') {
        st.setActiveView('acars');
      } else if (k === 'b') {
        st.setActiveView('fleet');
      } else if (k === 'f') {
        if (st.sidebarOpen && st.sidebarTab === 'filters') {
          st.setSidebarOpen(false);
        } else {
          st.setSidebarTab('filters');
        }
      } else if (k === 'l') {
        if (st.sidebarOpen && st.sidebarTab === 'layers') {
          st.setSidebarOpen(false);
        } else {
          st.setSidebarTab('layers');
        }
      } else if (k === '3') {
        st.setIs3DChaseMode(!st.is3DChaseMode);
      } else if (e.key === '?') {
        st.setShortcutsOpen(!st.shortcutsOpen);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
