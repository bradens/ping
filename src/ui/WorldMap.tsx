import { useEffect, useRef } from 'react';
import maplibregl, { Map as MLMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Region, RegionStats } from '../types';

// CARTO's dark-matter vector style (free, attribution required).
const STYLE_URL = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

interface WorldMapProps {
  regions: Region[];
  stats: Record<string, RegionStats>;
  highlightedRegionId: string | null;
  onMarkerClick?: (regionId: string) => void;
}

export function WorldMap({ regions, stats, highlightedRegionId, onMarkerClick }: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const rotateIntervalRef = useRef<number | null>(null);
  const userInteractedRef = useRef(false);
  const onMarkerClickRef = useRef(onMarkerClick);
  const statsRef = useRef(stats);

  useEffect(() => {
    onMarkerClickRef.current = onMarkerClick;
  }, [onMarkerClick]);

  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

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

    map.on('style.load', () => {
      // Globe projection.
      map.setProjection({ type: 'globe' });

      // Remove dense settlement labels for clean look.
      const layers = map.getStyle().layers ?? [];
      for (const layer of layers) {
        if (
          layer.type === 'symbol' &&
          typeof layer.id === 'string' &&
          /place|settlement|poi/i.test(layer.id)
        ) {
          map.setLayoutProperty(layer.id, 'visibility', 'none');
        }
      }

      // Add region source + marker layer (circles).
      map.addSource('regions', {
        type: 'geojson',
        data: buildGeoJSON(regions, statsRef.current),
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
          'circle-opacity': 0.95,
        },
      });

      map.on('click', 'regions-circles', (e) => {
        const f = e.features?.[0];
        if (f) onMarkerClickRef.current?.(f.properties!.id as string);
      });
      map.on('mouseenter', 'regions-circles', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'regions-circles', () => {
        map.getCanvas().style.cursor = '';
      });
    });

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

    // Auto-rotate ~6°/sec until user interacts.
    rotateIntervalRef.current = window.setInterval(() => {
      if (userInteractedRef.current || !mapRef.current) return;
      const center = mapRef.current.getCenter();
      mapRef.current.jumpTo({ center: [center.lng + 0.6, center.lat] });
    }, 100);

    return () => {
      if (rotateIntervalRef.current !== null) {
        clearInterval(rotateIntervalRef.current);
      }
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
    if (src) {
      src.setData(buildGeoJSON(regions, stats));
    }
  }, [regions, stats]);

  // Fly to highlighted region.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !highlightedRegionId) return;
    const region = regions.find((r) => r.id === highlightedRegionId);
    if (!region) return;
    map.flyTo({ center: [region.lon, region.lat], zoom: 3, speed: 0.8 });
    userInteractedRef.current = true;
  }, [highlightedRegionId, regions]);

  return <div ref={containerRef} className="map" />;
}

function buildGeoJSON(regions: Region[], stats: Record<string, RegionStats>): GeoJSON.FeatureCollection {
  const medians = Object.values(stats)
    .map((s) => s.median)
    .filter((m): m is number => m !== null);
  const sortedMedians = [...medians].sort((a, b) => a - b);

  const features: GeoJSON.Feature[] = regions.map((r) => {
    const s = stats[r.id];
    const color = colorFor(s?.median ?? null, sortedMedians, s?.unreachable ?? false);
    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.lon, r.lat] },
      properties: {
        id: r.id,
        name: r.name,
        median: s?.median ?? null,
        samples: s?.sampleCount ?? 0,
        color,
      },
    };
  });
  return { type: 'FeatureCollection', features };
}

function colorFor(median: number | null, sortedMedians: number[], unreachable: boolean): string {
  if (unreachable) return '#444';
  if (median === null || sortedMedians.length === 0) return '#555';
  // Quintile bucket.
  const rank = sortedMedians.indexOf(median);
  const q = Math.floor((rank / sortedMedians.length) * 5);
  const palette = ['#22c55e', '#84cc16', '#eab308', '#f97316', '#ef4444'];
  return palette[Math.min(q, 4)];
}
