import type { Feature, FeatureCollection, Geometry } from 'geojson';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useMemo, useRef, useState } from 'react';
import { feature as topoFeature, mesh as topoMesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import countries50m from 'world-atlas/countries-50m.json';

maplibregl.setWorkerUrl(maplibreWorkerUrl);
import { AIRPORT_BY_ICAO } from '../../data/airports';
import {
  FALLBACK_CLOUD_GEOJSON,
  FALLBACK_PRECIP_GEOJSON,
  JET_STREAM_RIBBONS,
  UPPER_WIND_BARBS,
} from '../../data/weatherFallback';
import type { WeatherBundle } from '../../services/providers/types';
import { useFlightyStore } from '../../store/useFlightyStore';
import type { AircraftState, MapStyleMode } from '../../types/aviation';
import {
  getAltitudeColor,
  getCategoryColor,
  getFlightCategoryWxColor,
  getSpeedColor,
  isEmergencySquawk,
} from '../../utils/aviation';
import {
  createGeofenceCircle,
  generateGreatCircleSegments,
} from '../../utils/geo';
import { getWindBarbIconId, registerMapIconsSync } from './mapIcons';

interface FlightMapProps {
  aircraft: AircraftState[];
  allAircraft: AircraftState[];
  weather?: WeatherBundle;
  compact?: boolean;
}

const EMPTY_FC: FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

// Pre-build high-resolution 50m vector world countries & border meshes once at module load.
// Gives razor-sharp Dark Glass & IFR Aviation Chart basemaps with zero API keys or watermarks!
const worldTopology = countries50m as unknown as Topology<{
  countries: GeometryCollection;
  land: GeometryCollection;
}>;
const WORLD_COUNTRIES_GEOJSON = topoFeature(
  worldTopology,
  worldTopology.objects.countries
) as unknown as FeatureCollection<Geometry>;

const WORLD_BORDERS_GEOJSON: Feature<Geometry> = {
  type: 'Feature',
  properties: {},
  geometry: topoMesh(
    worldTopology,
    worldTopology.objects.countries,
    (a, b) => a !== b
  ) as unknown as Geometry,
};

const WORLD_COASTLINES_GEOJSON: Feature<Geometry> = {
  type: 'Feature',
  properties: {},
  geometry: topoMesh(
    worldTopology,
    worldTopology.objects.land
  ) as unknown as Geometry,
};

/** Build a lightweight global lat/lon aeronautical plotting graticule. */
function buildGraticuleGeoJson(): FeatureCollection {
  const features: Feature[] = [];
  for (let lat = -60; lat <= 75; lat += 15) {
    const coords: [number, number][] = [];
    for (let lon = -180; lon <= 180; lon += 10) coords.push([lon, lat]);
    features.push({
      type: 'Feature',
      properties: { label: `${Math.abs(lat)}${lat >= 0 ? 'N' : 'S'}` },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }
  for (let lon = -180; lon < 180; lon += 30) {
    const coords: [number, number][] = [];
    for (let lat = -75; lat <= 80; lat += 10) coords.push([lon, lat]);
    features.push({
      type: 'Feature',
      properties: { label: `${Math.abs(lon)}${lon >= 0 ? 'E' : 'W'}` },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }
  return { type: 'FeatureCollection', features };
}

const GRATICULE_GEOJSON = buildGraticuleGeoJson();

/** North Atlantic Tracks & major transcontinental airway centerlines for IFR Aviation Chart mode. */
const IFR_AIRWAYS_GEOJSON: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'NAT TRACK A' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-60, 52],
          [-45, 56],
          [-30, 58],
          [-15, 57],
          [-5, 54],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'NAT TRACK B' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-62, 48],
          [-45, 52],
          [-30, 54],
          [-15, 53],
          [-5, 51],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'NAT TRACK C' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-65, 44],
          [-45, 48],
          [-30, 50],
          [-15, 49],
          [-4, 48],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'CONUS Q-ROUTE' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-122.4, 37.6],
          [-112.0, 40.7],
          [-104.7, 39.9],
          [-87.9, 42.0],
          [-73.8, 40.6],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'EUR-ME CORRIDOR' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-0.5, 51.5],
          [8.6, 50.0],
          [28.8, 41.3],
          [55.4, 25.3],
        ],
      },
    },
  ],
};

function createBaseMapStyle(mode: MapStyleMode): maplibregl.StyleSpecification {
  const sources: Record<string, maplibregl.SourceSpecification> = {
    'esri-sat': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{x}/{y}',
      ],
      tileSize: 256,
      attribution: '&copy; Esri World Imagery · Natural Earth Vector',
    },
    'world-countries': {
      type: 'geojson',
      data: WORLD_COUNTRIES_GEOJSON,
    },
    'world-borders': {
      type: 'geojson',
      data: WORLD_BORDERS_GEOJSON,
    },
    'world-coastlines': {
      type: 'geojson',
      data: WORLD_COASTLINES_GEOJSON,
    },
    'ifr-airways': {
      type: 'geojson',
      data: IFR_AIRWAYS_GEOJSON,
    },
  };

  const layers: maplibregl.LayerSpecification[] = [
    {
      id: 'bg-ocean',
      type: 'background',
      paint: {
        'background-color': mode === 'aviation' ? '#06101C' : '#070C17',
      },
    },
    {
      id: 'base-satellite',
      type: 'raster',
      source: 'esri-sat',
      layout: { visibility: mode === 'satellite' ? 'visible' : 'none' },
      paint: {
        'raster-brightness-max': 0.82,
        'raster-saturation': -0.12,
        'raster-contrast': 0.1,
      },
    },
    {
      id: 'world-land-fill',
      type: 'fill',
      source: 'world-countries',
      layout: { visibility: mode === 'satellite' ? 'none' : 'visible' },
      paint: {
        'fill-color': mode === 'aviation' ? '#0E1F33' : '#121B2D',
      },
    },
    {
      id: 'world-borders-line',
      type: 'line',
      source: 'world-borders',
      paint: {
        'line-color':
          mode === 'aviation'
            ? '#1F4B6E'
            : mode === 'satellite'
            ? 'rgba(148, 163, 184, 0.35)'
            : '#1E2C47',
        'line-width': 0.85,
      },
    },
    {
      id: 'world-coastlines-line',
      type: 'line',
      source: 'world-coastlines',
      paint: {
        'line-color':
          mode === 'aviation'
            ? '#22D3EE'
            : mode === 'satellite'
            ? 'rgba(56, 189, 248, 0.25)'
            : '#2C4268',
        'line-width': mode === 'aviation' ? 1.15 : 1.0,
        'line-opacity': mode === 'aviation' ? 0.55 : 0.9,
      },
    },
    {
      id: 'ifr-airways-line',
      type: 'line',
      source: 'ifr-airways',
      layout: { visibility: mode === 'aviation' ? 'visible' : 'none' },
      paint: {
        'line-color': '#38BDF8',
        'line-width': 1.2,
        'line-dasharray': [5, 5],
        'line-opacity': 0.35,
      },
    },
  ];

  return {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources,
    layers,
  };
}

export function FlightMap({
  aircraft,
  allAircraft,
  weather,
  compact = false,
}: FlightMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const hoverPopupRef = useRef<maplibregl.Popup | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const selectedIcao24 = useFlightyStore((s) => s.selectedIcao24);
  const mapStyle = useFlightyStore((s) => s.mapStyle);
  const markerColorMode = useFlightyStore((s) => s.markerColorMode);
  const trailColorMode = useFlightyStore((s) => s.trailColorMode);
  const showCallsignLabels = useFlightyStore((s) => s.showCallsignLabels);
  const is3DChaseMode = useFlightyStore((s) => s.is3DChaseMode);
  const weatherLayers = useFlightyStore((s) => s.weatherLayers);
  const alertRules = useFlightyStore((s) => s.alertRules);
  const flyCommand = useFlightyStore((s) => s.flyCommand);
  const replay = useFlightyStore((s) => s.replay);

  const selectedAircraft = useMemo(
    () => allAircraft.find((a) => a.icao24 === selectedIcao24) ?? null,
    [allAircraft, selectedIcao24]
  );

  // Initialize MapLibre GL map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter = useFlightyStore.getState().mapCenter;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: createBaseMapStyle(useFlightyStore.getState().mapStyle),
      center: compact ? [-95.0, 39.5] : [initialCenter.lon, initialCenter.lat],
      zoom: compact ? 4.0 : 4.2,
      minZoom: 1.3,
      maxZoom: 14,
      pitch: 0,
      bearing: 0,
      attributionControl: compact ? false : undefined,
    });

    let moveTimer: number | undefined;
    if (!compact) {
      map.on('moveend', () => {
        window.clearTimeout(moveTimer);
        moveTimer = window.setTimeout(() => {
          const c = map.getCenter();
          useFlightyStore.getState().setMapCenter({
            lat: Number(c.lat.toFixed(2)),
            lon: Number(c.lng.toFixed(2)),
          });
        }, 550);
      });
    }

    if (!compact) {
      map.addControl(
        new maplibregl.NavigationControl({ visualizePitch: true }),
        'bottom-right'
      );
      map.addControl(new maplibregl.ScaleControl({ unit: 'nautical' }), 'bottom-left');
    }

    const setupLayers = () => {
      if (map.getSource('aircraft')) {
        setMapReady(true);
        return;
      }

      // Synchronously register SDF aircraft silhouettes and wind barbs
      registerMapIconsSync(map);

      // 1. Graticule & Airspace plotting grid
      map.addSource('graticule', { type: 'geojson', data: GRATICULE_GEOJSON });
      map.addLayer({
        id: 'graticule-lines',
        type: 'line',
        source: 'graticule',
        paint: {
          'line-color': '#38BDF8',
          'line-opacity': 0.1,
          'line-width': 1,
          'line-dasharray': [4, 4],
        },
      });

      // 2. Cloud Cover overlay
      map.addSource('wx-clouds', { type: 'geojson', data: FALLBACK_CLOUD_GEOJSON });
      map.addLayer({
        id: 'wx-clouds-fill',
        type: 'fill',
        source: 'wx-clouds',
        layout: { visibility: 'none' },
        paint: {
          'fill-color': '#CBD5E1',
          'fill-opacity': 0.2,
        },
      });

      // 3. Precipitation Radar fallback polygons (always available even offline)
      map.addSource('wx-precip-fallback', {
        type: 'geojson',
        data: FALLBACK_PRECIP_GEOJSON,
      });
      map.addLayer({
        id: 'wx-precip-fallback-fill',
        type: 'fill',
        source: 'wx-precip-fallback',
        layout: { visibility: 'none' },
        paint: {
          'fill-color': [
            'match',
            ['get', 'intensity'],
            'heavy',
            '#EF4444',
            'moderate',
            '#F59E0B',
            '#10B981',
          ],
          'fill-opacity': 0.42,
        },
      });

      // 4. SIGMET / AIRMET hazard polygons
      map.addSource('wx-sigmets', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'wx-sigmets-fill',
        type: 'fill',
        source: 'wx-sigmets',
        paint: {
          'fill-color': [
            'match',
            ['get', 'hazard'],
            'CONVECTIVE',
            '#EF4444',
            'TURB',
            '#F59E0B',
            'ICE',
            '#38BDF8',
            'ASH',
            '#F97316',
            '#94A3B8',
          ],
          'fill-opacity': 0.18,
        },
      });
      map.addLayer({
        id: 'wx-sigmets-outline',
        type: 'line',
        source: 'wx-sigmets',
        paint: {
          'line-color': [
            'match',
            ['get', 'hazard'],
            'CONVECTIVE',
            '#F87171',
            'TURB',
            '#FBBF24',
            'ICE',
            '#38BDF8',
            'ASH',
            '#FB923C',
            '#94A3B8',
          ],
          'line-width': 1.6,
          'line-dasharray': [4, 3],
          'line-opacity': 0.85,
        },
      });

      // 5. Jet Streams
      map.addSource('wx-jetstreams', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: JET_STREAM_RIBBONS.map((j) => ({
            type: 'Feature',
            properties: { name: j.name, speed: j.maxSpeedKts, fl: j.flightLevel },
            geometry: { type: 'LineString', coordinates: j.coordinates },
          })),
        },
      });
      map.addLayer({
        id: 'wx-jetstreams-glow',
        type: 'line',
        source: 'wx-jetstreams',
        paint: {
          'line-color': '#38BDF8',
          'line-width': 8,
          'line-opacity': 0.14,
          'line-blur': 4,
        },
      });
      map.addLayer({
        id: 'wx-jetstreams-core',
        type: 'line',
        source: 'wx-jetstreams',
        paint: {
          'line-color': '#38BDF8',
          'line-width': 2.2,
          'line-opacity': 0.62,
          'line-dasharray': [6, 3],
        },
      });

      // 6. Upper-Air Wind Barbs
      map.addSource('wx-windbarbs', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: UPPER_WIND_BARBS.map((wb) => ({
            type: 'Feature',
            properties: {
              dir: wb.windDirDeg,
              speed: wb.windSpeedKts,
              icon: getWindBarbIconId(wb.windSpeedKts),
              label: `${wb.windSpeedKts}kt`,
            },
            geometry: { type: 'Point', coordinates: [wb.lon, wb.lat] },
          })),
        },
      });
      map.addLayer({
        id: 'wx-windbarbs-layer',
        type: 'symbol',
        source: 'wx-windbarbs',
        layout: {
          visibility: 'none',
          'icon-image': ['get', 'icon'],
          'icon-rotate': ['get', 'dir'],
          'icon-rotation-alignment': 'map',
          'icon-size': 0.85,
          'icon-allow-overlap': true,
        },
      });

      // 7. Alert Geofence Zones
      map.addSource('geofences', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'geofences-fill',
        type: 'fill',
        source: 'geofences',
        paint: {
          'fill-color': '#F59E0B',
          'fill-opacity': 0.1,
        },
      });
      map.addLayer({
        id: 'geofences-outline',
        type: 'line',
        source: 'geofences',
        paint: {
          'line-color': '#F59E0B',
          'line-width': 1.6,
          'line-dasharray': [3, 3],
          'line-opacity': 0.78,
        },
      });

      // 8. Airport Hub Markers & METAR Flight Category Pins
      map.addSource('metar-stations', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'metar-stations-circles',
        type: 'circle',
        source: 'metar-stations',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 4, 6, 6, 10, 7.5],
          'circle-color': ['get', 'color'],
          'circle-stroke-color': '#0B0F19',
          'circle-stroke-width': 1.5,
          'circle-opacity': 0.94,
        },
      });
      map.addLayer({
        id: 'metar-stations-labels',
        type: 'symbol',
        source: 'metar-stations',
        minzoom: 2.2,
        layout: {
          'text-field': ['get', 'iata'],
          'text-size': 10,
          'text-offset': [0, 1.2],
          'text-font': ['Open Sans Semibold'],
          'text-optional': true,
        },
        paint: {
          'text-color': '#CBD5E1',
          'text-halo-color': '#0B0F19',
          'text-halo-width': 1.5,
        },
      });

      // 9. Selected Aircraft Route (dashed remaining arc + altitude/speed colored trail + 3D shadow)
      map.addSource('selected-route-remaining', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'selected-route-remaining-line',
        type: 'line',
        source: 'selected-route-remaining',
        paint: {
          'line-color': '#94A3B8',
          'line-width': 2.2,
          'line-dasharray': [3, 4],
          'line-opacity': 0.78,
        },
      });

      map.addSource('selected-trail-shadow', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'selected-trail-shadow-line',
        type: 'line',
        source: 'selected-trail-shadow',
        paint: {
          'line-color': '#020617',
          'line-width': 6,
          'line-opacity': 0.5,
          'line-blur': 3,
        },
      });

      map.addSource('selected-trail-segments', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'selected-trail-segments-line',
        type: 'line',
        source: 'selected-trail-segments',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 3.6,
          'line-opacity': 0.98,
        },
      });

      map.addSource('selected-route-endpoints', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'selected-route-endpoints-circle',
        type: 'circle',
        source: 'selected-route-endpoints',
        paint: {
          'circle-radius': 6.5,
          'circle-color': '#0B0F19',
          'circle-stroke-color': '#38BDF8',
          'circle-stroke-width': 2.5,
        },
      });

      // 10. Emergency & Selected Reticle Rings
      map.addSource('aircraft', { type: 'geojson', data: EMPTY_FC });

      map.addLayer({
        id: 'aircraft-emergency-ring',
        type: 'circle',
        source: 'aircraft',
        filter: ['==', ['get', 'isEmergency'], true],
        paint: {
          'circle-radius': 19,
          'circle-color': 'rgba(239, 68, 68, 0.25)',
          'circle-stroke-color': '#EF4444',
          'circle-stroke-width': 2.2,
        },
      });

      map.addLayer({
        id: 'aircraft-selected-ring',
        type: 'circle',
        source: 'aircraft',
        filter: ['==', ['get', 'isSelected'], true],
        paint: {
          'circle-radius': 20,
          'circle-color': 'rgba(56, 189, 248, 0.18)',
          'circle-stroke-color': '#38BDF8',
          'circle-stroke-width': 2.2,
        },
      });

      // 11. Live Rotated Aircraft SDF Icons
      map.addLayer({
        id: 'aircraft-icons',
        type: 'symbol',
        source: 'aircraft',
        layout: {
          'icon-image': ['get', 'icon'],
          'icon-rotate': ['get', 'heading'],
          'icon-rotation-alignment': 'map',
          'icon-pitch-alignment': 'map',
          'icon-size': [
            'case',
            ['==', ['get', 'isSelected'], true],
            1.02,
            ['==', ['get', 'isEmergency'], true],
            0.96,
            0.78,
          ],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: {
          'icon-color': ['get', 'color'],
          'icon-halo-color': '#070C17',
          'icon-halo-width': 1.2,
        },
      });

      // 12. Aircraft Callsign & Flight Level Labels
      map.addLayer({
        id: 'aircraft-labels',
        type: 'symbol',
        source: 'aircraft',
        layout: {
          'text-field': ['get', 'label'],
          'text-size': 10,
          'text-font': ['Open Sans Semibold'],
          'text-offset': [0, 1.9],
          'text-anchor': 'top',
          'text-optional': true,
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': [
            'case',
            ['==', ['get', 'isEmergency'], true],
            '#FCA5A5',
            ['==', ['get', 'isSelected'], true],
            '#38BDF8',
            '#E2E8F0',
          ],
          'text-halo-color': '#0B0F19',
          'text-halo-width': 1.6,
        },
      });

      // Click interactions
      map.on('click', 'aircraft-icons', (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        const icao24 = feat?.properties?.icao24 as string | undefined;
        if (icao24) {
          useFlightyStore.getState().selectAircraft(icao24);
        }
      });

      map.on('click', 'metar-stations-circles', (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        const icao = feat?.properties?.icao as string | undefined;
        if (icao) {
          useFlightyStore.getState().setSelectedMetarIcao(icao);
        }
      });

      map.on('click', 'wx-sigmets-fill', (e: maplibregl.MapLayerMouseEvent) => {
        const acHit = map.queryRenderedFeatures(e.point, { layers: ['aircraft-icons'] });
        if (acHit.length > 0) return;
        const feat = e.features?.[0];
        const id = feat?.properties?.id as string | undefined;
        if (id) {
          useFlightyStore.getState().setSelectedSigmetId(id);
        }
      });

      // Crisp hover telemetry tooltip on aircraft markers (works 100% offline too!)
      const hoverPopup = new maplibregl.Popup({
        closeButton: false,
        closeOnClick: false,
        offset: 14,
      });
      hoverPopupRef.current = hoverPopup;

      map.on('mouseenter', 'aircraft-icons', (e: maplibregl.MapLayerMouseEvent) => {
        map.getCanvas().style.cursor = 'pointer';
        const feat = e.features?.[0];
        if (!feat || feat.geometry.type !== 'Point') return;
        const p = feat.properties ?? {};
        const coords = feat.geometry.coordinates as [number, number];
        hoverPopup
          .setLngLat(coords)
          .setHTML(
            `<div style="padding:6px 9px;font-family:'JetBrains Mono',monospace;font-size:11px;line-height:1.35;">
              <div style="font-weight:700;color:${p.isEmergency ? '#FCA5A5' : '#38BDF8'}">${p.callsign} <span style="color:#94A3B8;font-weight:500">${p.modelCode}</span></div>
              <div style="color:#E2E8F0">${p.route} · ${p.fl} · ${p.gs}kt</div>
            </div>`
          )
          .addTo(map);
      });

      map.on('mouseleave', 'aircraft-icons', () => {
        map.getCanvas().style.cursor = '';
        hoverPopup.remove();
      });

      for (const layerId of ['metar-stations-circles', 'wx-sigmets-fill']) {
        map.on('mouseenter', layerId, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', layerId, () => {
          map.getCanvas().style.cursor = '';
        });
      }

      mapRef.current = map;
      setMapReady(true);
    };

    if (map.isStyleLoaded()) {
      setupLayers();
    } else {
      map.once('style.load', setupLayers);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        map.resize();
      }
    });
    resizeObserver.observe(containerRef.current);

    mapRef.current = map;

    return () => {
      window.clearTimeout(moveTimer);
      resizeObserver.disconnect();
      hoverPopupRef.current?.remove();
      hoverPopupRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [compact]);

  // Sync Basemap Style toggles (Dark Glass / Satellite / IFR Aviation Chart)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    map.setPaintProperty(
      'bg-ocean',
      'background-color',
      mapStyle === 'aviation' ? '#06101C' : '#070C17'
    );
    map.setLayoutProperty(
      'base-satellite',
      'visibility',
      mapStyle === 'satellite' ? 'visible' : 'none'
    );
    map.setLayoutProperty(
      'world-land-fill',
      'visibility',
      mapStyle === 'satellite' ? 'none' : 'visible'
    );
    map.setPaintProperty(
      'world-land-fill',
      'fill-color',
      mapStyle === 'aviation' ? '#0E1F33' : '#121B2D'
    );
    map.setPaintProperty(
      'world-borders-line',
      'line-color',
      mapStyle === 'aviation'
        ? '#1F4B6E'
        : mapStyle === 'satellite'
        ? 'rgba(148, 163, 184, 0.35)'
        : '#1E2C47'
    );
    map.setPaintProperty(
      'world-coastlines-line',
      'line-color',
      mapStyle === 'aviation'
        ? '#22D3EE'
        : mapStyle === 'satellite'
        ? 'rgba(56, 189, 248, 0.28)'
        : '#2C4268'
    );
    map.setPaintProperty(
      'world-coastlines-line',
      'line-opacity',
      mapStyle === 'aviation' ? 0.55 : 0.9
    );
    map.setLayoutProperty(
      'ifr-airways-line',
      'visibility',
      mapStyle === 'aviation' ? 'visible' : 'none'
    );
  }, [mapStyle, mapReady]);

  // Sync RainViewer live radar raster source when available
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const tileUrl = weather?.radarTileUrl;
    if (tileUrl && !map.getSource('rainviewer-radar')) {
      map.addSource('rainviewer-radar', {
        type: 'raster',
        tiles: [tileUrl],
        tileSize: 256,
        maxzoom: 8,
      });
      map.addLayer(
        {
          id: 'rainviewer-radar-layer',
          type: 'raster',
          source: 'rainviewer-radar',
          layout: {
            visibility: weatherLayers.precipitationRadar ? 'visible' : 'none',
          },
          paint: {
            'raster-opacity': weatherLayers.radarOpacity,
          },
        },
        'wx-sigmets-fill'
      );
    }
  }, [weather?.radarTileUrl, mapReady, weatherLayers.precipitationRadar, weatherLayers.radarOpacity]);

  // Sync Weather Layers & Airspace Graticule visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const vis = (on: boolean) => (on ? 'visible' : 'none');

    map.setLayoutProperty('graticule-lines', 'visibility', vis(weatherLayers.airspaceOverlays));
    map.setLayoutProperty('wx-clouds-fill', 'visibility', vis(weatherLayers.cloudCover));
    map.setLayoutProperty('wx-jetstreams-glow', 'visibility', vis(weatherLayers.jetStreams));
    map.setLayoutProperty('wx-jetstreams-core', 'visibility', vis(weatherLayers.jetStreams));
    map.setLayoutProperty('wx-windbarbs-layer', 'visibility', vis(weatherLayers.windBarbs));
    map.setLayoutProperty('wx-sigmets-fill', 'visibility', vis(weatherLayers.sigmets));
    map.setLayoutProperty('wx-sigmets-outline', 'visibility', vis(weatherLayers.sigmets));
    map.setLayoutProperty('metar-stations-circles', 'visibility', vis(weatherLayers.metarStations));
    map.setLayoutProperty('metar-stations-labels', 'visibility', vis(weatherLayers.metarStations));

    const hasLiveRadar = Boolean(map.getLayer('rainviewer-radar-layer'));
    if (hasLiveRadar) {
      map.setLayoutProperty(
        'rainviewer-radar-layer',
        'visibility',
        vis(weatherLayers.precipitationRadar)
      );
      map.setPaintProperty(
        'rainviewer-radar-layer',
        'raster-opacity',
        weatherLayers.radarOpacity
      );
    }
    map.setLayoutProperty(
      'wx-precip-fallback-fill',
      'visibility',
      vis(weatherLayers.precipitationRadar && !hasLiveRadar)
    );
    map.setPaintProperty(
      'wx-precip-fallback-fill',
      'fill-opacity',
      weatherLayers.radarOpacity * 0.58
    );
  }, [weatherLayers, mapReady]);

  // Sync Callsign Labels toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.setLayoutProperty(
      'aircraft-labels',
      'visibility',
      showCallsignLabels && !compact ? 'visible' : 'none'
    );
  }, [showCallsignLabels, compact, mapReady]);

  // Update Weather GeoJSON (METAR stations & SIGMETs)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !weather) return;

    const metarSrc = map.getSource('metar-stations') as maplibregl.GeoJSONSource | undefined;
    if (metarSrc) {
      metarSrc.setData({
        type: 'FeatureCollection',
        features: weather.metars.map((m) => ({
          type: 'Feature',
          properties: {
            icao: m.icao,
            iata: m.iata ?? m.icao,
            category: m.flightCategory,
            color: getFlightCategoryWxColor(m.flightCategory),
          },
          geometry: { type: 'Point', coordinates: [m.lon, m.lat] },
        })),
      });
    }

    const sigmetSrc = map.getSource('wx-sigmets') as maplibregl.GeoJSONSource | undefined;
    if (sigmetSrc) {
      sigmetSrc.setData({
        type: 'FeatureCollection',
        features: weather.sigmets.map((s) => ({
          type: 'Feature',
          properties: {
            id: s.id,
            hazard: s.hazard,
            type: s.type,
            summary: s.summary,
          },
          geometry: {
            type: 'Polygon',
            coordinates: [s.coordinates],
          },
        })),
      });
    }
  }, [weather, mapReady]);

  // Update Geofence overlay polygons
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('geofences') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    const geoRules = alertRules.filter((r) => r.enabled && r.type === 'GEOFENCE' && r.geofence);
    src.setData({
      type: 'FeatureCollection',
      features: geoRules.map((r) => ({
        type: 'Feature',
        properties: { name: r.geofence!.label },
        geometry: {
          type: 'Polygon',
          coordinates: [
            createGeofenceCircle(r.geofence!.lat, r.geofence!.lon, r.geofence!.radiusNm),
          ],
        },
      })),
    });
  }, [alertRules, mapReady]);

  // Update Live Aircraft GeoJSON (with replay override for selected aircraft!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('aircraft') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    const features: Feature[] = aircraft.map((ac) => {
      const isSelected = ac.icao24 === selectedIcao24;
      const isEmergency = isEmergencySquawk(ac.squawk);

      let lon = ac.lon;
      let lat = ac.lat;
      let heading = ac.headingDeg;
      let altFt = ac.altitudeFt;
      let gs = ac.groundSpeedKts;
      if (isSelected && replay.active && ac.trail.length > 1) {
        const idx = Math.min(
          ac.trail.length - 1,
          Math.max(0, Math.round(replay.cursorRatio * (ac.trail.length - 1)))
        );
        const pt = ac.trail[idx];
        lon = pt.lon;
        lat = pt.lat;
        heading = pt.headingDeg;
        altFt = pt.altitudeFt;
        gs = pt.groundSpeedKts;
      }

      const color = isEmergency
        ? '#EF4444'
        : isSelected
        ? '#FFFFFF'
        : markerColorMode === 'category'
        ? getCategoryColor(ac.category)
        : getAltitudeColor(altFt);

      const flTag =
        altFt >= 18000 ? `FL${Math.round(altFt / 100)}` : `${Math.round(altFt / 100) * 100}ft`;

      return {
        type: 'Feature',
        properties: {
          icao24: ac.icao24,
          callsign: ac.callsign,
          modelCode: ac.aircraftTypeCode,
          route: `${ac.originIata}→${ac.destinationIata}`,
          fl: flTag,
          gs,
          icon: `ac-${ac.category}`,
          heading,
          color,
          isSelected,
          isEmergency,
          label: isEmergency
            ? `! ${ac.callsign} [${ac.squawk}]`
            : `${ac.callsign} · ${flTag}`,
        },
        geometry: {
          type: 'Point',
          coordinates: [lon, lat],
        },
      };
    });

    src.setData({ type: 'FeatureCollection', features });
  }, [aircraft, selectedIcao24, markerColorMode, replay.active, replay.cursorRatio, mapReady]);

  // Update Selected Aircraft Historical Trail (color-coded by altitude or speed) & Great-Circle Remaining Route
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const remSrc = map.getSource('selected-route-remaining') as maplibregl.GeoJSONSource | undefined;
    const trailSrc = map.getSource('selected-trail-segments') as maplibregl.GeoJSONSource | undefined;
    const shadowSrc = map.getSource('selected-trail-shadow') as maplibregl.GeoJSONSource | undefined;
    const endSrc = map.getSource('selected-route-endpoints') as maplibregl.GeoJSONSource | undefined;
    if (!remSrc || !trailSrc || !shadowSrc || !endSrc) return;

    if (!selectedAircraft) {
      remSrc.setData(EMPTY_FC);
      trailSrc.setData(EMPTY_FC);
      shadowSrc.setData(EMPTY_FC);
      endSrc.setData(EMPTY_FC);
      return;
    }

    const trail = selectedAircraft.trail;
    const endIdx =
      replay.active && trail.length > 1
        ? Math.max(1, Math.round(replay.cursorRatio * (trail.length - 1)))
        : trail.length - 1;

    const segFeatures: Feature[] = [];
    const shadowCoords: [number, number][] = [];

    for (let i = 1; i <= endIdx && i < trail.length; i++) {
      const prev = trail[i - 1];
      const curr = trail[i];
      if (Math.abs(curr.lon - prev.lon) > 180) continue;

      const color =
        trailColorMode === 'speed'
          ? getSpeedColor(curr.groundSpeedKts)
          : getAltitudeColor(curr.altitudeFt);

      const liftLat = is3DChaseMode ? (curr.altitudeFt / 42000) * 0.08 : 0;
      const prevLiftLat = is3DChaseMode ? (prev.altitudeFt / 42000) * 0.08 : 0;

      segFeatures.push({
        type: 'Feature',
        properties: { color },
        geometry: {
          type: 'LineString',
          coordinates: [
            [prev.lon, prev.lat + prevLiftLat],
            [curr.lon, curr.lat + liftLat],
          ],
        },
      });
      shadowCoords.push([curr.lon, curr.lat]);
    }

    trailSrc.setData({ type: 'FeatureCollection', features: segFeatures });
    shadowSrc.setData(
      is3DChaseMode && shadowCoords.length > 1
        ? {
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: {},
                geometry: { type: 'LineString', coordinates: shadowCoords },
              },
            ],
          }
        : EMPTY_FC
    );

    const origHub = AIRPORT_BY_ICAO[selectedAircraft.originIcao];
    const destHub = AIRPORT_BY_ICAO[selectedAircraft.destinationIcao];
    const origCoords =
      origHub
        ? { lat: origHub.lat, lon: origHub.lon, iata: origHub.iata }
        : selectedAircraft.originLat != null && selectedAircraft.originLon != null
        ? { lat: selectedAircraft.originLat, lon: selectedAircraft.originLon, iata: selectedAircraft.originIata }
        : null;
    const destCoords =
      destHub
        ? { lat: destHub.lat, lon: destHub.lon, iata: destHub.iata }
        : selectedAircraft.destinationLat != null && selectedAircraft.destinationLon != null
        ? { lat: selectedAircraft.destinationLat, lon: selectedAircraft.destinationLon, iata: selectedAircraft.destinationIata }
        : null;

    const activePt =
      replay.active && trail.length > 1
        ? trail[Math.min(endIdx, trail.length - 1)]
        : { lat: selectedAircraft.lat, lon: selectedAircraft.lon };

    if (destCoords) {
      const remSegments = generateGreatCircleSegments(
        activePt.lat,
        activePt.lon,
        destCoords.lat,
        destCoords.lon,
        48
      );
      remSrc.setData({
        type: 'FeatureCollection',
        features: remSegments.map((coords) => ({
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: coords },
        })),
      });
    } else {
      remSrc.setData(EMPTY_FC);
    }

    const endpointFeatures: Feature[] = [];
    if (origCoords) {
      endpointFeatures.push({
        type: 'Feature',
        properties: { code: origCoords.iata },
        geometry: { type: 'Point', coordinates: [origCoords.lon, origCoords.lat] },
      });
    }
    if (destCoords) {
      endpointFeatures.push({
        type: 'Feature',
        properties: { code: destCoords.iata },
        geometry: { type: 'Point', coordinates: [destCoords.lon, destCoords.lat] },
      });
    }
    endSrc.setData({ type: 'FeatureCollection', features: endpointFeatures });
  }, [
    selectedAircraft,
    trailColorMode,
    is3DChaseMode,
    replay.active,
    replay.cursorRatio,
    mapReady,
  ]);

  // Execute explicit camera fly commands
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !flyCommand) return;
    map.flyTo({
      center: flyCommand.center,
      zoom: flyCommand.zoom ?? Math.max(map.getZoom(), 5.2),
      pitch: flyCommand.pitch ?? (is3DChaseMode ? 60 : 0),
      bearing: flyCommand.bearing ?? 0,
      duration: 1100,
      essential: true,
    });
  }, [flyCommand, mapReady, is3DChaseMode]);

  // 3D Chase / Follow Camera Mode & Compact FlightDeck ND Tracking
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (compact && selectedAircraft) {
      map.easeTo({
        center: [selectedAircraft.lon, selectedAircraft.lat],
        zoom: 4.1,
        bearing: selectedAircraft.trackDeg,
        pitch: 32,
        duration: 900,
      });
      return;
    }

    if (is3DChaseMode && selectedAircraft) {
      const trail = selectedAircraft.trail;
      const pt =
        replay.active && trail.length > 1
          ? trail[Math.round(replay.cursorRatio * (trail.length - 1))]
          : {
              lat: selectedAircraft.lat,
              lon: selectedAircraft.lon,
              headingDeg: selectedAircraft.trackDeg,
            };

      map.easeTo({
        center: [pt.lon, pt.lat],
        zoom: Math.max(map.getZoom(), 6.0),
        pitch: 62,
        bearing: pt.headingDeg,
        duration: 850,
      });
    } else if (!is3DChaseMode && map.getPitch() > 5) {
      map.easeTo({
        pitch: 0,
        bearing: 0,
        duration: 750,
      });
    }
  }, [
    is3DChaseMode,
    compact,
    selectedAircraft,
    replay.active,
    replay.cursorRatio,
    mapReady,
  ]);

  const hasRightDrawer = !compact && Boolean(selectedAircraft);

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#070C17] ${
        hasRightDrawer ? 'sp-drawer-open' : ''
      }`}
    >
      <div
        ref={containerRef}
        className="h-full w-full"
        id={compact ? 'flightdeck-nd-map' : 'flighty-main-map'}
      />

      {/* 3D Chase Mode HUD indicator */}
      {is3DChaseMode && !compact && selectedAircraft && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2.5 rounded-lg bg-[#0B0F19]/88 px-3.5 py-1.5 text-xs border border-cyan-400/30 shadow-lg backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="font-semibold tracking-wide text-cyan-300 uppercase">
            3D Chase Lock
          </span>
          <span className="font-mono-tech text-slate-200">{selectedAircraft.callsign}</span>
          <span className="font-mono-tech text-slate-400">
            HDG {Math.round(selectedAircraft.trackDeg).toString().padStart(3, '0')}° · PITCH 62°
          </span>
        </div>
      )}

      {/* Compact FlightDeck ND overlay label */}
      {compact && selectedAircraft && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex items-center gap-2 rounded-md bg-[#0B0F19]/85 px-2.5 py-1 text-[11px] font-mono-tech text-cyan-300 border border-slate-700/60">
          <span>ND · TRK-UP</span>
          <span className="text-slate-400">|</span>
          <span className="text-slate-100">{selectedAircraft.callsign}</span>
          <span className="text-slate-400">
            NEXT {selectedAircraft.nextWaypoint} ({selectedAircraft.nextWaypointDistNm} NM)
          </span>
        </div>
      )}
    </div>
  );
}
