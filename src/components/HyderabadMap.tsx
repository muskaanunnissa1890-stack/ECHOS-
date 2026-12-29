import { useEffect, useRef } from 'react';
import { Crosshair } from 'lucide-react';
import L from 'leaflet';
import {
  HYDERABAD_CENTER,
  SEVERITY_COLORS,
  type IssueRecord,
} from '../types/echos';

interface HyderabadMapProps {
  issues: IssueRecord[];
  heightClass?: string;
  selectedIssueId?: string | null;
  onSelectIssue?: (issue: IssueRecord) => void;
  onInspectIssue?: (issue: IssueRecord) => void;
  pickLocation?: { lat: number; lng: number } | null;
  onPickLocation?: (coords: { lat: number; lng: number }) => void;
  zoom?: number;
  showLegend?: boolean;
  showResetButton?: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function HyderabadMap({
  issues,
  heightClass = 'h-[460px]',
  selectedIssueId = null,
  onSelectIssue,
  onInspectIssue,
  pickLocation = null,
  onPickLocation,
  zoom = 12,
  showLegend = true,
  showResetButton = true,
}: HyderabadMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<string, L.Marker>>(new Map());
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const onPickLocationRef = useRef(onPickLocation);
  const onSelectIssueRef = useRef(onSelectIssue);
  const onInspectIssueRef = useRef(onInspectIssue);

  useEffect(() => {
    onPickLocationRef.current = onPickLocation;
  }, [onPickLocation]);

  useEffect(() => {
    onSelectIssueRef.current = onSelectIssue;
  }, [onSelectIssue]);

  useEffect(() => {
    onInspectIssueRef.current = onInspectIssue;
  }, [onInspectIssue]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (pickLocation) {
      map.flyTo([pickLocation.lat, pickLocation.lng], Math.max(zoom, 13), { duration: 0.45 });
      return;
    }
    if (issues.length === 1) {
      map.flyTo([issues[0].latitude, issues[0].longitude], Math.max(zoom, 14), { duration: 0.45 });
      return;
    }
    if (issues.length > 1) {
      const bounds = L.latLngBounds(issues.map((i) => [i.latitude, i.longitude] as [number, number]));
      map.flyToBounds(bounds.pad(0.16), { duration: 0.5, maxZoom: 14 });
      return;
    }
    map.flyTo(HYDERABAD_CENTER, zoom, { duration: 0.45 });
  };

  // Initialize Leaflet map once with keyless OpenStreetMap tiles
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = pickLocation
      ? [pickLocation.lat, pickLocation.lng]
      : HYDERABAD_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (onPickLocationRef.current) {
        onPickLocationRef.current({
          lat: Number(ev.latlng.lat.toFixed(5)),
          lng: Number(ev.latlng.lng.toFixed(5)),
        });
      }
    });

    // Keep tiles properly sized across desktop/mobile layout changes
    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 180);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      markerMapRef.current.clear();
      pickerMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync issue markers colored by issue severity with interactive popups
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer || !mapRef.current) return;
    layer.clearLayers();
    markerMapRef.current.clear();

    for (const issue of issues) {
      const isResolved = issue.status === 'Resolved';
      const color = isResolved ? '#32C98B' : SEVERITY_COLORS[issue.severity] || '#438BFF';
      const isSelected = issue.id === selectedIssueId;
      const isCritical = issue.severity === 'Critical' && !isResolved && issue.status !== 'Rejected';

      const iconHtml = `
        <div style="position:relative;width:${isSelected ? 30 : 22}px;height:${isSelected ? 30 : 22}px;display:flex;align-items:center;justify-content:center;">
          ${isCritical || isSelected ? `<span class="echos-marker-pulse" style="position:absolute;inset:0;border-radius:9999px;background:${color};opacity:0.42;"></span>` : ''}
          <span style="position:relative;display:block;width:${isSelected ? 16 : 12}px;height:${isSelected ? 16 : 12}px;border-radius:9999px;background:${color};border:${isSelected ? '3px' : '2.5px'} solid #080D18;box-shadow:0 0 ${isSelected ? 16 : 10}px ${color};opacity:${isResolved ? '0.88' : '1'};"></span>
        </div>
      `;

      const icon = L.divIcon({
        html: iconHtml,
        className: '',
        iconSize: [isSelected ? 30 : 22, isSelected ? 30 : 22],
        iconAnchor: [isSelected ? 15 : 11, isSelected ? 15 : 11],
        popupAnchor: [0, -13],
      });

      const marker = L.marker([issue.latitude, issue.longitude], { icon });
      const inspectBtnId = `echos-inspect-${issue.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
      const recordTag = issue.isDemo ? 'Sample demo record' : 'Live submitted report';
      const recordTagColor = issue.isDemo ? '#91A0B8' : '#32C98B';

      marker.bindPopup(`
        <div style="min-width:225px;max-width:270px;padding:2px;">
          <div style="font-size:11px;color:#91A0B8;margin-bottom:4px;font-family:'IBM Plex Mono',monospace;">
            ${escapeHtml(issue.reportCode)} · ${escapeHtml(issue.area)}
          </div>
          <div style="font-size:13px;font-weight:600;color:#F4F7FC;line-height:1.35;">
            ${escapeHtml(issue.title)}
          </div>
          <div style="margin-top:8px;display:grid;gap:3px;font-size:11px;color:#91A0B8;">
            <div>Category: <span style="color:#F4F7FC;">${escapeHtml(issue.category)}</span></div>
            <div>Severity: <span style="color:${SEVERITY_COLORS[issue.severity] || '#438BFF'};font-weight:600;">${escapeHtml(issue.severity)}</span></div>
            <div>Status: <span style="color:${isResolved ? '#32C98B' : '#39D5F2'};">${escapeHtml(issue.status)}</span></div>
          </div>
          <div style="margin-top:8px;padding-top:7px;border-top:1px solid rgba(148,163,184,0.16);display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:10px;color:${recordTagColor};">${recordTag}</span>
            ${onInspectIssueRef.current ? `<button id="${inspectBtnId}" type="button" style="background:#438BFF;color:#fff;border:none;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:600;cursor:pointer;">Inspect</button>` : ''}
          </div>
        </div>
      `);

      marker.on('popupopen', () => {
        const btn = document.getElementById(inspectBtnId);
        if (btn && onInspectIssueRef.current) {
          btn.onclick = (ev) => {
            ev.stopPropagation();
            onInspectIssueRef.current?.(issue);
          };
        }
      });

      marker.on('click', () => {
        if (onSelectIssueRef.current) {
          onSelectIssueRef.current(issue);
        }
        marker.openPopup();
      });

      marker.addTo(layer);
      markerMapRef.current.set(issue.id, marker);
    }
  }, [issues, selectedIssueId]);

  // Center gently on selected issue and open its popup
  useEffect(() => {
    if (!selectedIssueId || !mapRef.current) return;
    const match = issues.find((i) => i.id === selectedIssueId);
    if (match) {
      mapRef.current.panTo([match.latitude, match.longitude], { animate: true, duration: 0.4 });
      const marker = markerMapRef.current.get(selectedIssueId);
      if (marker && !marker.isPopupOpen()) {
        marker.openPopup();
      }
    }
  }, [selectedIssueId, issues]);

  // Sync location picker marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!pickLocation) {
      if (pickerMarkerRef.current) {
        pickerMarkerRef.current.remove();
        pickerMarkerRef.current = null;
      }
      return;
    }

    const icon = L.divIcon({
      html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        <span class="echos-marker-pulse" style="position:absolute;inset:0;border-radius:9999px;background:#39D5F2;opacity:0.45;"></span>
        <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#39D5F2;border:2.5px solid #080D18;box-shadow:0 0 16px #39D5F2;"></span>
      </div>`,
      className: '',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.setLatLng([pickLocation.lat, pickLocation.lng]);
    } else {
      pickerMarkerRef.current = L.marker([pickLocation.lat, pickLocation.lng], { icon }).addTo(map);
    }
    map.panTo([pickLocation.lat, pickLocation.lng], { animate: true, duration: 0.35 });
  }, [pickLocation]);

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <div
          ref={containerRef}
          className={`w-full overflow-hidden rounded-xl border border-slate-400/14 bg-[#080D18] ${heightClass}`}
          aria-label="Interactive Hyderabad urban issue map powered by OpenStreetMap"
        />
        {showResetButton && (
          <button
            type="button"
            onClick={handleRecenter}
            title="Fit all visible markers"
            aria-label="Fit all visible Hyderabad markers"
            className="absolute right-3 top-3 z-[400] inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-400/25 bg-[#0D1525]/92 px-2.5 text-[11px] font-medium text-[#F4F7FC] backdrop-blur-sm transition-colors hover:border-[#39D5F2] hover:text-[#39D5F2]"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Fit View</span>
          </button>
        )}
      </div>
      {showLegend && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-[11px] text-[#91A0B8]">
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="font-medium text-[#F4F7FC]/90">Open markers:</span>
            {(['Critical', 'High', 'Medium', 'Low'] as const).map((sev) => (
              <span key={sev} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-[#080D18]"
                  style={{ backgroundColor: SEVERITY_COLORS[sev] }}
                />
                <span>{sev}</span>
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border border-[#080D18] bg-[#32C98B]" />
              <span>Resolved</span>
            </span>
          </div>
          <span>OpenStreetMap · Keyless live map</span>
        </div>
      )}
    </div>
  );
}

