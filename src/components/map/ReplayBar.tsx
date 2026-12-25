import { Pause, Play, RotateCcw, X } from 'lucide-react';
import { useEffect } from 'react';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { AircraftState } from '../../types/aviation';
import { formatFlightLevel, formatUtcTimeWithSec } from '../../utils/aviation';

interface ReplayBarProps {
  aircraft: AircraftState | null;
}

const SPEEDS = [1, 2, 5, 10];

export function ReplayBar({ aircraft }: ReplayBarProps) {
  const replay = useFlightyStore((s) => s.replay);
  const setReplayPlaying = useFlightyStore((s) => s.setReplayPlaying);
  const setReplayCursor = useFlightyStore((s) => s.setReplayCursor);
  const setReplaySpeed = useFlightyStore((s) => s.setReplaySpeed);
  const stopReplay = useFlightyStore((s) => s.stopReplay);

  // Smooth playback timer
  useEffect(() => {
    if (!replay.active || !replay.playing) return;
    const id = window.setInterval(() => {
      const current = useFlightyStore.getState().replay;
      const step = 0.008 * current.speed;
      if (current.cursorRatio + step >= 1) {
        setReplayCursor(1);
        setReplayPlaying(false);
      } else {
        setReplayCursor(current.cursorRatio + step);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [replay.active, replay.playing, setReplayCursor, setReplayPlaying]);

  if (!replay.active || !aircraft || aircraft.trail.length < 2) return null;

  const idx = Math.min(
    aircraft.trail.length - 1,
    Math.max(0, Math.round(replay.cursorRatio * (aircraft.trail.length - 1)))
  );
  const pt = aircraft.trail[idx];

  return (
    <div
      id="flight-replay-bar"
      className="cockpit-panel absolute bottom-4 left-1/2 z-30 w-[580px] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl px-4 py-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            Track Replay
          </span>
          <span className="font-mono-tech text-xs font-bold text-slate-100">
            {aircraft.callsign}
          </span>
          <span className="font-mono-tech text-[11px] text-slate-400">
            {formatUtcTimeWithSec(pt.timestamp)}
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono-tech text-[11px]">
          <span className="text-cyan-300">{formatFlightLevel(pt.altitudeFt)}</span>
          <span className="text-emerald-400">{pt.groundSpeedKts} kt</span>
          <span className="text-slate-300">
            HDG {Math.round(pt.headingDeg).toString().padStart(3, '0')}°
          </span>
          <button
            type="button"
            onClick={stopReplay}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close flight replay"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (replay.cursorRatio >= 0.99) setReplayCursor(0);
            setReplayPlaying(!replay.playing);
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-300 transition hover:bg-cyan-500/30"
          aria-label={replay.playing ? 'Pause replay' : 'Play replay'}
        >
          {replay.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => {
            setReplayCursor(0);
            setReplayPlaying(true);
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition hover:bg-slate-700"
          title="Restart replay"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <input
          type="range"
          min={0}
          max={1}
          step={0.005}
          value={replay.cursorRatio}
          onChange={(e) => {
            setReplayPlaying(false);
            setReplayCursor(Number(e.target.value));
          }}
          className="cockpit-range flex-1"
          aria-label="Flight replay timeline"
        />

        <div className="flex items-center gap-1">
          {SPEEDS.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setReplaySpeed(sp)}
              className={`rounded px-1.5 py-1 font-mono-tech text-[10px] font-semibold transition ${
                replay.speed === sp
                  ? 'bg-cyan-500/25 text-cyan-200'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              {sp}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
