import { Keyboard, X } from 'lucide-react';
import { useFlightyStore } from '../../store/useFlightyStore';

const SHORTCUTS = [
  { key: '⌘ / Ctrl + K', desc: 'Open Global Command Palette (Search flights, tails, airports)' },
  { key: 'M', desc: 'Switch to Live Global Radar Map view' },
  { key: 'D', desc: 'Switch to FlightDeck EFB & Primary Flight Display view' },
  { key: 'A', desc: 'Switch to ACARS & CPDLC Live Datalink Feed' },
  { key: 'B', desc: 'Switch to Airframe & Fleet Intelligence Database' },
  { key: 'F', desc: 'Toggle Traffic Filters sidebar' },
  { key: 'L', desc: 'Toggle Aviation Weather & Map Layers panel' },
  { key: '3', desc: 'Toggle 3D Chase / Follow Camera on selected aircraft' },
  { key: '?', desc: 'Toggle Keyboard Shortcuts reference' },
  { key: 'Esc', desc: 'Close active modal, popup, or Flight Replay mode' },
];

export function ShortcutsModal() {
  const open = useFlightyStore((s) => s.shortcutsOpen);
  const setOpen = useFlightyStore((s) => s.setShortcutsOpen);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="cockpit-panel w-full max-w-md overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-slate-100">
              Cockpit Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-800/70 px-5 py-2">
          {SHORTCUTS.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-4 py-2.5 text-xs">
              <span className="text-slate-300">{s.desc}</span>
              <kbd className="shrink-0 rounded-md bg-slate-900 px-2 py-1 font-mono-tech text-[11px] font-semibold text-cyan-300 border border-slate-700">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
