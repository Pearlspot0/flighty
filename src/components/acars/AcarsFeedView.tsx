import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Gauge,
  MapPin,
  Pause,
  Play,
  Radio,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ACARS_LABEL_CATALOG } from '../../services/providers/acars/acarsParser';
import { useFlightyStore } from '../../store/useFlightyStore';
import type {
  AcarsCategory,
  AcarsMessage,
  AcarsProtocol,
  AircraftState,
} from '../../types/aviation';
import { formatUtcTimeWithSec } from '../../utils/aviation';

interface AcarsFeedViewProps {
  messages: AcarsMessage[];
  allAircraft: AircraftState[];
  providerLabel: string;
}

const CATEGORIES: { id: 'ALL' | AcarsCategory; label: string }[] = [
  { id: 'ALL', label: 'All Messages' },
  { id: 'OOOI', label: 'OOOI Events' },
  { id: 'WEATHER', label: 'Weather / PIREP / AMDAR' },
  { id: 'OPS_MAINT', label: 'Airline Ops & Faults' },
  { id: 'CLEARANCE_POS', label: 'CPDLC & Position' },
];

const PROTOCOLS: ('ALL' | AcarsProtocol)[] = [
  'ALL',
  'ACARS_VHF',
  'VDL2',
  'SATCOM',
  'CPDLC',
];

export function AcarsFeedView({
  messages,
  allAircraft,
  providerLabel,
}: AcarsFeedViewProps) {
  const acarsQuickFilter = useFlightyStore((s) => s.acarsQuickFilter);
  const setAcarsQuickFilter = useFlightyStore((s) => s.setAcarsQuickFilter);
  const selectAircraft = useFlightyStore((s) => s.selectAircraft);
  const setActiveView = useFlightyStore((s) => s.setActiveView);
  const triggerMapFly = useFlightyStore((s) => s.triggerMapFly);

  const [category, setCategory] = useState<'ALL' | AcarsCategory>('ALL');
  const [protocol, setProtocol] = useState<'ALL' | AcarsProtocol>('ALL');
  const [labelFilter, setLabelFilter] = useState<string>('');
  const [freqFilter, setFreqFilter] = useState<string>('');
  const [faultsOnly, setFaultsOnly] = useState(false);
  const [paused, setPaused] = useState(false);
  const [frozenMessages, setFrozenMessages] = useState<AcarsMessage[] | null>(null);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);

  const activeList = paused && frozenMessages ? frozenMessages : messages;

  const uniqueFreqs = useMemo(() => {
    const s = new Set<string>();
    for (const m of activeList) s.add(m.frequencyMhz);
    return Array.from(s).sort();
  }, [activeList]);

  const filteredMessages = useMemo(() => {
    const q = acarsQuickFilter.trim().toLowerCase();
    return activeList.filter((m) => {
      if (category !== 'ALL' && m.category !== category) return false;
      if (protocol !== 'ALL' && m.protocol !== protocol) return false;
      if (labelFilter && m.label !== labelFilter) return false;
      if (freqFilter && m.frequencyMhz !== freqFilter) return false;
      if (faultsOnly && !m.isFaultOrAlert) return false;
      if (q) {
        const hay = `${m.flightId} ${m.registration} ${m.icao24 ?? ''} ${m.label} ${m.frequencyMhz} ${m.stationId} ${m.rawText} ${m.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeList, category, protocol, labelFilter, freqFilter, faultsOnly, acarsQuickFilter]);

  const selectedMessage = useMemo(() => {
    return (
      filteredMessages.find((m) => m.id === selectedMsgId) ??
      filteredMessages[0] ??
      null
    );
  }, [filteredMessages, selectedMsgId]);

  const handleTogglePause = () => {
    if (!paused) {
      setFrozenMessages(messages);
      setPaused(true);
    } else {
      setFrozenMessages(null);
      setPaused(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(filteredMessages, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flighty-acars-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTrackAircraft = (msg: AcarsMessage, targetView: 'map' | 'flightdeck') => {
    const match = allAircraft.find(
      (a) =>
        (msg.icao24 && a.icao24 === msg.icao24) ||
        a.callsign.toUpperCase() === msg.flightId.toUpperCase() ||
        a.registration.toUpperCase() === msg.registration.toUpperCase()
    );
    if (match) {
      selectAircraft(match.icao24);
      setActiveView(targetView);
      if (targetView === 'map') {
        triggerMapFly({ center: [match.lon, match.lat], zoom: 5.5 });
      }
    }
  };

  const categoryColor = (cat: AcarsCategory) => {
    switch (cat) {
      case 'OOOI':
        return 'bg-emerald-500/15 text-emerald-300';
      case 'WEATHER':
        return 'bg-sky-500/15 text-sky-300';
      case 'OPS_MAINT':
        return 'bg-amber-500/15 text-amber-300';
      case 'CLEARANCE_POS':
        return 'bg-cyan-500/15 text-cyan-300';
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#0B0F19] p-4 gap-3 overflow-hidden">
      {/* Header & Controls Bar */}
      <div className="cockpit-panel flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Radio className="h-5 w-5 text-emerald-400" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-tight text-slate-100">
                iCARS / ACARS & CPDLC Live Datalink Feed
              </h1>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-emerald-300">
                {providerLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              VHF ACARS · VDL Mode 2 · SATCOM · FANS-1/A CPDLC decoded telemetry stream
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePause}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
              paused
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-slate-900 text-slate-200 border-slate-800 hover:bg-slate-800'
            }`}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{paused ? 'Resume Stream' : 'Pause Stream'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 border border-slate-800 hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="cockpit-panel rounded-xl px-3.5 py-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Category Pills */}
          <div className="flex flex-wrap items-center gap-1">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  category === c.id
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFaultsOnly(!faultsOnly)}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border transition ${
                faultsOnly
                  ? 'bg-red-500/20 text-red-300 border-red-500/40'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Faults / Priority Only</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
          {/* Keyword / Tail / Flight Search */}
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={acarsQuickFilter}
              onChange={(e) => setAcarsQuickFilter(e.target.value)}
              placeholder="Filter by tail, flight ID, waypoint, ATA code, keyword..."
              className="w-full rounded-lg bg-[#080D17] py-1.5 pr-8 pl-8 text-xs text-slate-100 placeholder-slate-500 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
            />
            {acarsQuickFilter && (
              <button
                type="button"
                onClick={() => setAcarsQuickFilter('')}
                className="absolute top-2 right-2 text-slate-500 hover:text-slate-200"
                aria-label="Clear ACARS filter"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Protocol Filter */}
          <select
            value={protocol}
            onChange={(e) => setProtocol(e.target.value as 'ALL' | AcarsProtocol)}
            className="sm:col-span-2 rounded-lg bg-[#080D17] px-2.5 py-1.5 text-xs text-slate-200 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
          >
            {PROTOCOLS.map((p) => (
              <option key={p} value={p}>
                {p === 'ALL' ? 'All Protocols' : p}
              </option>
            ))}
          </select>

          {/* Label Filter */}
          <select
            value={labelFilter}
            onChange={(e) => setLabelFilter(e.target.value)}
            className="sm:col-span-3 rounded-lg bg-[#080D17] px-2.5 py-1.5 text-xs text-slate-200 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
          >
            <option value="">All Labels (H1, Q0, 15, B6...)</option>
            {Object.values(ACARS_LABEL_CATALOG).map((l) => (
              <option key={l.code} value={l.code}>
                {l.code} — {l.description}
              </option>
            ))}
          </select>

          {/* Frequency Filter */}
          <select
            value={freqFilter}
            onChange={(e) => setFreqFilter(e.target.value)}
            className="sm:col-span-2 rounded-lg bg-[#080D17] px-2.5 py-1.5 font-mono-tech text-xs text-slate-200 border border-slate-800 focus:border-cyan-500/60 focus:outline-none"
          >
            <option value="">All Freqs</option>
            {uniqueFreqs.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split Stream + Decoded Inspector */}
      <div className="grid flex-1 grid-cols-1 gap-3 overflow-hidden lg:grid-cols-12">
        {/* Live Message Feed Table */}
        <div className="cockpit-panel flex flex-col overflow-hidden rounded-xl lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-800/80 px-3.5 py-2 text-[11px] text-slate-400">
            <span>Live Frames ({filteredMessages.length})</span>
            <span className="font-mono-tech text-[10px] text-emerald-400">
              {paused ? 'STREAM PAUSED' : '● RECEIVING'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
            {filteredMessages.map((msg) => {
              const isSelected = selectedMessage?.id === msg.id;
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => setSelectedMsgId(msg.id)}
                  className={`flex w-full flex-col gap-1 px-3.5 py-2.5 text-left transition ${
                    isSelected
                      ? 'bg-cyan-500/12'
                      : msg.isFaultOrAlert
                      ? 'bg-red-500/5 hover:bg-red-500/10'
                      : 'hover:bg-slate-800/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-tech text-xs font-bold text-slate-100">
                        {msg.flightId}
                      </span>
                      <span className="font-mono-tech text-[11px] text-slate-400">
                        {msg.registration}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-cyan-300">
                        {msg.label}
                      </span>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${categoryColor(msg.category)}`}>
                        {msg.protocol}
                      </span>
                      {msg.isFaultOrAlert && (
                        <span className="rounded bg-red-500/20 px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-red-300">
                          ALERT
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 font-mono-tech text-[10px] text-slate-400 shrink-0">
                      {msg.direction === 'UPLINK' ? (
                        <ArrowUpRight className="h-3 w-3 text-cyan-400" />
                      ) : (
                        <ArrowDownLeft className="h-3 w-3 text-emerald-400" />
                      )}
                      <span>{msg.frequencyMhz}</span>
                      <span>·</span>
                      <span>{formatUtcTimeWithSec(msg.timestamp)}</span>
                    </div>
                  </div>
                  <p className="truncate font-mono-tech text-[11px] text-slate-300">
                    {msg.summary}
                  </p>
                </button>
              );
            })}
            {filteredMessages.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-500">
                No ACARS or CPDLC messages match the active filters.
              </div>
            )}
          </div>
        </div>

        {/* Message Inspector & Decoder Panel */}
        <div className="cockpit-panel flex flex-col overflow-hidden rounded-xl lg:col-span-5">
          {selectedMessage ? (
            <div className="flex flex-1 flex-col overflow-y-auto p-4 space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-slate-800/80 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tech text-base font-bold text-slate-100">
                      {selectedMessage.flightId}
                    </span>
                    <span className="font-mono-tech text-xs text-cyan-300">
                      {selectedMessage.registration}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[10px] text-slate-300">
                      LABEL {selectedMessage.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {selectedMessage.labelDescription}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTrackAircraft(selectedMessage, 'map')}
                    className="flex items-center gap-1 rounded-lg bg-cyan-500/18 px-2.5 py-1.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/28"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Map
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTrackAircraft(selectedMessage, 'flightdeck')}
                    className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
                  >
                    <Gauge className="h-3.5 w-3.5 text-emerald-400" />
                    PFD
                  </button>
                </div>
              </div>

              {/* RF Link Metadata */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="cockpit-subpanel rounded-lg p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Frequency / Link
                  </div>
                  <div className="mt-0.5 font-mono-tech font-semibold text-cyan-300">
                    {selectedMessage.frequencyMhz} MHz
                  </div>
                  <div className="font-mono-tech text-[10px] text-slate-400">
                    {selectedMessage.protocol} · {selectedMessage.direction}
                  </div>
                </div>
                <div className="cockpit-subpanel rounded-lg p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Ground Station & Signal
                  </div>
                  <div className="mt-0.5 font-mono-tech font-semibold text-slate-100">
                    {selectedMessage.stationId}
                  </div>
                  <div className="font-mono-tech text-[10px] text-emerald-400">
                    {selectedMessage.signalDbfs} dBFS · Block {selectedMessage.blockId}
                  </div>
                </div>
              </div>

              {/* Decoded Structured Fields */}
              <div>
                <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Decoded Telemetry & Payload Fields
                </div>
                <div className="space-y-1.5">
                  {selectedMessage.parsedFields.map((f, idx) => (
                    <div
                      key={`${f.label}-${idx}`}
                      className="cockpit-subpanel flex items-center justify-between rounded-lg px-3 py-2 text-xs"
                    >
                      <span className="text-slate-400">{f.label}</span>
                      <span
                        className={`font-mono-tech font-semibold ${
                          f.severity === 'critical'
                            ? 'text-red-400'
                            : f.severity === 'warning'
                            ? 'text-amber-300'
                            : f.severity === 'info'
                            ? 'text-cyan-300'
                            : 'text-slate-100'
                        }`}
                      >
                        {f.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Raw ACARS Frame Block */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>Raw Datalink Frame</span>
                  <span className="font-mono-tech text-slate-500">
                    {formatUtcTimeWithSec(selectedMessage.timestamp)}
                  </span>
                </div>
                <pre className="whitespace-pre-wrap break-words rounded-lg bg-[#060911] p-3 font-mono-tech text-xs leading-relaxed text-emerald-300 border border-slate-800">
                  {selectedMessage.rawText}
                </pre>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center p-6 text-xs text-slate-500">
              Select a message to inspect raw and decoded ACARS/CPDLC telemetry.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
