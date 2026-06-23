'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { Situation, CorridorCongestion, Incident } from '@/lib/types';
import type { Lang } from '@/lib/i18n';
import { TIER_COLOR, TIER_RADIUS, CLUSTER_RADIUS_MIN, CLUSTER_RADIUS_MAX } from '@/lib/constants';
import { incidentHeadline, formatDuration } from '@/lib/narrative';

interface Props {
  situations: Situation[];
  corridorCongestion: CorridorCongestion[];
  incidents: Incident[];
  selected: string | null;
  lang: Lang;
  onSelect: (id: string) => void;
  bounds?: { latmin: number; latmax: number; lngmin: number; lngmax: number };
}

export default function SituationMap({
  situations, corridorCongestion, incidents, selected, lang, onSelect, bounds,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const incidentMarkersRef = useRef<Map<string, any>>(new Map());
  const bubblesRef = useRef<Map<string, { marker: any; color: string }>>( new Map());
  const onSelectRef = useRef(onSelect);
  const langRef = useRef(lang);
  useEffect(() => { onSelectRef.current = onSelect; });
  useEffect(() => { langRef.current = lang; });

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    import('leaflet').then(L => {
      const map = L.map(containerRef.current!, {
        center: [12.97, 77.59],
        zoom: 12,
        zoomControl: false,
        attributionControl: false,
      });
      (L.control as any).zoom({ position: 'bottomright' }).addTo(map);

      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      mapRef.current = map;

      const renderer = (L as any).canvas({ padding: 0.5 });

      // ── Layer 1: All 1007 incident dots (the dataset) ─────────────────
      incidents.forEach(inc => {
        const color = TIER_COLOR[inc.tier] ?? '#4A5A6A';
        const r = TIER_RADIUS[inc.tier] ?? 3;
        const marker = L.circleMarker([inc.lat, inc.lng], {
          renderer,
          radius: r,
          fillColor: color,
          fillOpacity: inc.tier === 'critical' ? 0.9 : 0.7,
          color,
          weight: 0.5,
          opacity: 0.9,
        });
        marker.bindTooltip(`
          <div style="font-family:Inter,sans-serif;font-size:11px">
            <div style="font-weight:700;color:${color}">${inc.tier.toUpperCase()}</div>
            <div style="color:#C8D8E8">${incidentHeadline(inc, langRef.current)}</div>
            <div style="color:#7A8FA0;margin-top:2px">${inc.manpower} officers · ${formatDuration(inc.clearance)}</div>
          </div>
        `, { className: 'netra-popup', sticky: true });
        incidentMarkersRef.current.set(inc.id, marker);
        marker.addTo(map);
      });

      // ── Layer 2: Corridor polylines ───────────────────────────────────
      corridorCongestion.forEach(corridor => {
        if (corridor.segments.length < 2) return;
        L.polyline(corridor.segments as [number, number][], {
          color: corridor.color,
          weight: 7,
          opacity: 0.7,
        })
          .bindTooltip(`<b style="color:${corridor.color}">${corridor.name}</b><br><span style="color:#7A8FA0">${corridor.level.toUpperCase()} · ${corridor.incident_count} incidents</span>`, {
            className: 'netra-popup', sticky: true,
          })
          .addTo(map);
      });

      // ── Layer 3: Situation cluster rings (translucent, on top) ────────
      situations.forEach(sit => {
        const color = TIER_COLOR[sit.risk_level] ?? '#4A5A6A';
        const radius = Math.min(CLUSTER_RADIUS_MAX, Math.max(CLUSTER_RADIUS_MIN, Math.sqrt(sit.incident_count) * 4));
        const marker = L.circleMarker([sit.center_lat, sit.center_lng], {
          radius,
          fillColor: color,
          fillOpacity: 0.12,
          color,
          weight: 2,
          opacity: 0.7,
        });
        marker.bindTooltip(`
          <div style="font-family:Inter,sans-serif;font-size:11px">
            <div style="font-weight:700;color:${color}">${sit.risk_level.toUpperCase()} · ${sit.name}</div>
            <div style="color:#C8D8E8">${sit.incident_count} incidents · ${sit.total_closures} closures</div>
            <div style="color:#7A8FA0;margin-top:2px">${sit.deployed_manpower}/${sit.recommended_manpower} officers</div>
          </div>
        `, { className: 'netra-popup', sticky: true });
        marker.on('click', () => onSelectRef.current(sit.id));
        bubblesRef.current.set(sit.id, { marker, color });
        marker.addTo(map);
      });

      if (bounds) {
        map.fitBounds(
          [[bounds.latmin, bounds.lngmin], [bounds.latmax, bounds.lngmax]],
          { padding: [24, 24] },
        );
      }
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        incidentMarkersRef.current.clear();
        bubblesRef.current.clear();
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Highlight selected situation and zoom to it
  useEffect(() => {
    if (!mapRef.current) return;

    bubblesRef.current.forEach((entry, id) => {
      const isSelected = id === selected;
      entry.marker.setStyle({
        fillOpacity: isSelected ? 0.3 : 0.12,
        weight: isSelected ? 3 : 2,
        opacity: isSelected ? 1 : 0.7,
      });
    });

    if (selected) {
      const sit = situations.find(s => s.id === selected);
      if (!sit) return;
      const sitSet = new Set(sit.incident_ids);
      const sitIncidents = incidents.filter(i => sitSet.has(i.id));
      if (sitIncidents.length > 0) {
        const lats = sitIncidents.map(i => i.lat);
        const lngs = sitIncidents.map(i => i.lng);
        mapRef.current.fitBounds(
          [[Math.min(...lats) - 0.005, Math.min(...lngs) - 0.005],
           [Math.max(...lats) + 0.005, Math.max(...lngs) + 0.005]],
          { padding: [40, 40], maxZoom: 15 },
        );
      } else {
        mapRef.current.panTo([sit.center_lat, sit.center_lng]);
      }
    }
  }, [selected, situations, incidents]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
