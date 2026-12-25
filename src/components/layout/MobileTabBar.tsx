import { Database, Gauge, Map as MapIcon, MessageSquareText } from 'lucide-react';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { ActiveView } from '../../types/aviation';

interface MobileTabBarProps {
  acarsCount: number;
}

const MOBILE_TABS: { id: ActiveView; label: string; icon: typeof MapIcon }[] = [
  { id: 'map', label: 'Radar', icon: MapIcon },
  { id: 'flightdeck', label: 'FlightDeck', icon: Gauge },
  { id: 'acars', label: 'ACARS', icon: MessageSquareText },
  { id: 'fleet', label: 'Fleet', icon: Database },
];

export function MobileTabBar({ acarsCount }: MobileTabBarProps) {
  const activeView = useFlightyStore((s) => s.activeView);
  const setActiveView = useFlightyStore((s) => s.setActiveView);

  return (
    <nav
      aria-label="Mobile Navigation"
      className="pb-safe px-safe z-30 shrink-0 border-t border-slate-800/90 bg-[#0B0F19]/96 backdrop-blur-md md:hidden"
    >
      <div className="grid h-14 grid-cols-4 items-center px-1">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              id={`mobile-tab-${tab.id}`}
              type="button"
              onClick={() => setActiveView(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium transition ${
                active ? 'text-cyan-400' : 'text-slate-400 active:text-slate-200'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
              {tab.id === 'acars' && acarsCount > 0 && (
                <span className="absolute top-1 right-3 rounded-full bg-emerald-500/20 px-1 font-mono-tech text-[8px] font-bold text-emerald-300">
                  {acarsCount > 99 ? '99+' : acarsCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
