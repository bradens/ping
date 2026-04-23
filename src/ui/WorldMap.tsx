import { useEffect, useRef } from 'react';
import maplibregl, { Map as MLMap, Popup } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Region, RegionStats } from '../types';

const STYLE_URL = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

interface WorldMapProps {
  regions: Region[];
  stats: Record<string, RegionStats>;
  highlightedRegionId: string | null;
  focusedRegionId: string | null;
  onMarkerClick?: (regionId: string) => void;
}

export function WorldMap({
  regions,
  stats,
  highlightedRegionId,
  focusedRegionId,
  onMarkerClick,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const rotateIntervalRef = useRef<number | null>(null);
  const userInteractedRef = useRef(false);
  const onMarkerClickRef = useRef(onMarkerClick);
  const statsRef = useRef(stats);
  const regionsRef = useRef(regions);
  const popupRef = useRef<Popup | null>(null);

  useEffect(() => { onMarkerClickRef.current = onMarkerClick; }, [onMarkerClick]);
  useEffect(() => { statsRef.current = stats; }, [stats]);
  useEffect(() => { regionsRef.current = regions; }, [regions]);

  // Initialize map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      center: [0, 20],
      zoom: 1.2,
      attributionControl: { compact: true },
    });

    const refreshFacing = () => {
      const src = map.getSource('regions') as maplibregl.GeoJSONSource | undefined;
      if (!src) return;
      src.setData(buildGeoJSON(regionsRef.current, statsRef.current, map.getCenter()));
    };

    map.on('style.load', () => {
      map.setProjection({ type: 'globe' });

      // Hide every symbol (label) layer.
      const layers = map.getStyle().layers ?? [];
      for (const layer of layers) {
        if (layer.type === 'symbol') {
          map.setLayoutProperty(layer.id, 'visibility', 'none');
        }
      }

      map.addSource('regions', {
        type: 'geojson',
        data: buildGeoJSON(regionsRef.current, statsRef.current, map.getCenter()),
      });
      map.addLayer({
        id: 'regions-circles',
        type: 'circle',
        source: 'regions',
        paint: {
          'circle-radius': [
            'interpolate', ['linear'], ['get', 'samples'],
            0, 4,
            5, 6,
            35, 10,
          ],
          'circle-color': ['get', 'color'],
          'circle-stroke-color': '#000',
          'circle-stroke-width': 1.5,
          'circle-opacity': ['get', 'opacity'],
          'circle-stroke-opacity': ['get', 'opacity'],
        },
      });

      map.on('click', 'regions-circles', (e) => {
        const f = e.features?.[0];
        if (f) onMarkerClickRef.current?.(f.properties!.id as string);
      });
      map.on('mouseenter', 'regions-circles', (e) => {
        map.getCanvas().style.cursor = 'pointer';
        const f = e.features?.[0];
        if (!f) return;
        const id = f.properties!.id as string;
        const s = statsRef.current[id];
        const region = regionsRef.current.find((r) => r.id === id);
        if (!region) return;
        popupRef.current?.remove();
        popupRef.current = new maplibregl.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 12,
          className: 'region-popup',
        })
          .setLngLat([region.lon, region.lat])
          .setHTML(popupHTML(region, s))
          .addTo(map);
      });
      map.on('mouseleave', 'regions-circles', () => {
        map.getCanvas().style.cursor = '';
        popupRef.current?.remove();
        popupRef.current = null;
      });
    });

    map.on('move', refreshFacing);

    const markInteracted = () => {
      userInteractedRef.current = true;
      if (rotateIntervalRef.current !== null) {
        clearInterval(rotateIntervalRef.current);
        rotateIntervalRef.current = null;
      }
    };
    map.on('mousedown', markInteracted);
    map.on('wheel', markInteracted);
    map.on('touchstart', markInteracted);

    mapRef.current = map;

    rotateIntervalRef.current = window.setInterval(() => {
      if (userInteractedRef.current || !mapRef.current) return;
      const center = mapRef.current.getCenter();
      mapRef.current.jumpTo({ center: [center.lng + 0.6, center.lat] });
    }, 100);

    return () => {
      if (rotateIntervalRef.current !== null) clearInterval(rotateIntervalRef.current);
      popupRef.current?.remove();
      popupRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update data when stats change.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const src = map.getSource('regions') as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(buildGeoJSON(regions, stats, map.getCenter()));
  }, [regions, stats]);

  // Highlight on row-hover: update marker stroke, do NOT fly and do NOT stop auto-rotate.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getLayer) return;
    if (!map.getLayer('regions-circles')) return;
    map.setPaintProperty('regions-circles', 'circle-stroke-color', [
      'case',
      ['==', ['get', 'id'], highlightedRegionId ?? ''],
      '#ffffff',
      '#000000',
    ]);
    map.setPaintProperty('regions-circles', 'circle-stroke-width', [
      'case',
      ['==', ['get', 'id'], highlightedRegionId ?? ''],
      2.5,
      1.5,
    ]);
  }, [highlightedRegionId]);

  // Click-to-focus: fly to the region and count as a deliberate user interaction.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedRegionId) return;
    const region = regions.find((r) => r.id === focusedRegionId);
    if (!region) return;
    map.flyTo({ center: [region.lon, region.lat], zoom: 3, speed: 0.8 });
    userInteractedRef.current = true;
    if (rotateIntervalRef.current !== null) {
      clearInterval(rotateIntervalRef.current);
      rotateIntervalRef.current = null;
    }
  }, [focusedRegionId, regions]);

  return <div ref={containerRef} className="map" />;
}

function buildGeoJSON(
  regions: Region[],
  stats: Record<string, RegionStats>,
  center: maplibregl.LngLat,
): GeoJSON.FeatureCollection {
  const medians = Object.values(stats)
    .map((s) => s.median)
    .filter((m): m is number => m !== null);
  const sortedMedians = [...medians].sort((a, b) => a - b);

  const cx = Math.cos(toRad(center.lat)) * Math.cos(toRad(center.lng));
  const cy = Math.cos(toRad(center.lat)) * Math.sin(toRad(center.lng));
  const cz = Math.sin(toRad(center.lat));

  const features: GeoJSON.Feature[] = regions.map((r) => {
    const s = stats[r.id];
    const color = colorFor(s?.median ?? null, sortedMedians, s?.unreachable ?? false);
    const rx = Math.cos(toRad(r.lat)) * Math.cos(toRad(r.lon));
    const ry = Math.cos(toRad(r.lat)) * Math.sin(toRad(r.lon));
    const rz = Math.sin(toRad(r.lat));
    const dot = cx * rx + cy * ry + cz * rz;
    // Smooth visibility: 1 when facing camera, fading to ~0.05 on the back.
    const opacity = Math.max(0.05, Math.min(1, (dot + 0.1) * 2));
    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lon, r.lat] },
      properties: {
        id: r.id,
        name: r.name,
        median: s?.median ?? null,
        samples: s?.sampleCount ?? 0,
        color,
        opacity,
      },
    };
  });
  return { type: 'FeatureCollection', features };
}

function toRad(deg: number): number { return (deg * Math.PI) / 180; }

function colorFor(median: number | null, sortedMedians: number[], unreachable: boolean): string {
  if (unreachable) return '#444';
  if (median === null || sortedMedians.length === 0) return '#555';
  const rank = sortedMedians.indexOf(median);
  const q = Math.floor((rank / sortedMedians.length) * 5);
  const palette = ['#22c55e', '#84cc16', '#eab308', '#f97316', '#ef4444'];
  return palette[Math.min(q, 4)];
}

function popupHTML(region: Region, s: RegionStats | undefined): string {
  const fmt = (n: number | null | undefined) =>
    n === null || n === undefined ? '—' : n < 10 ? n.toFixed(2) : n.toFixed(1);
  return `
    <div class="region-popup-body">
      <div class="popup-id">${region.id}</div>
      <div class="popup-name">${region.name}</div>
      <dl class="popup-stats">
        <dt>median</dt><dd>${fmt(s?.median)} ms</dd>
        <dt>p95</dt><dd>${fmt(s?.p95)} ms</dd>
        <dt>σ</dt><dd>${fmt(s?.jitter)} ms</dd>
        <dt>samples</dt><dd>${s?.sampleCount ?? 0}</dd>
      </dl>
    </div>
  `;
}
