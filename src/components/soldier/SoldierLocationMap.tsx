import React, { useEffect, useMemo, useRef } from 'react';
import { THEME } from '../../config/theme';
import type { Soldier } from '../../types/soldier';

interface Props {
  soldiers: Soldier[];
}

declare global {
  interface Window {
    google: any;
  }
}

const darkModeStyles: any[] = [
  { elementType: 'geometry', stylers: [{ color: '#1a1f2e' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1a1f2e' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#bdbdbd' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#242f3e' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#181c23' }] },
  { featureType: 'poi.park', elementType: 'labels.text.fill', stylers: [{ color: '#9e9e9e' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#38414e' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#9ca5af' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#2c3e50' }] },
  { featureType: 'road.highway', elementType: 'labels.text.fill', stylers: [{ color: '#f3f3f3' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#2f3948' }] },
  { featureType: 'transit.station', elementType: 'labels.text.fill', stylers: [{ color: '#d59563' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#17263c' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#515c6d' }] },
  { featureType: 'water', elementType: 'labels.text.stroke', stylers: [{ color: '#17263c' }] },
];

const isValidLatLng = (lat: unknown, lng: unknown) => {
  const la = typeof lat === 'number' ? lat : Number(lat);
  const ln = typeof lng === 'number' ? lng : Number(lng);
  return Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180;
};

export const SoldierLocationMap: React.FC<Props> = ({ soldiers }) => {
  const mapDivRef = useRef<HTMLDivElement>(null);

  // keep instances between renders
  const mapRef = useRef<any>(null);
  const markersRef = useRef<Map<string, any>>(new Map());
  const infoWindowsRef = useRef<Map<string, any>>(new Map());
  const scriptLoadedRef = useRef(false);

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  const firstValid = useMemo(() => {
    for (const s of soldiers) {
      const lat = s.location?.latitude ?? s.sensorData?.lat;
      const lng = s.location?.longitude ?? s.sensorData?.lon;
      if (isValidLatLng(lat, lng)) return { lat: Number(lat), lng: Number(lng) };
    }
    return { lat: 28.6139, lng: 77.209 }; // fallback
  }, [soldiers]);

  const getMarkerColor = (status: string): string => {
    switch (status) {
      case 'healthy':
        return '#22c55e';
      case 'warning':
        return '#f59e0b';
      case 'critical':
        return '#ef4444';
      case 'inactive':
        return '#9ca3af';
      default:
        return '#3b82f6';
    }
  };

  // 1) Load script + create map ONCE
  useEffect(() => {
    if (!apiKey) return;
    if (!mapDivRef.current) return;

    const initMap = () => {
      if (!mapDivRef.current) return;

      if (!mapRef.current) {
        mapRef.current = new window.google.maps.Map(mapDivRef.current, {
          center: firstValid,
          zoom: 13,
          styles: darkModeStyles,
          mapTypeControl: true,
          fullscreenControl: true,
          streetViewControl: false,
          zoomControl: true,
        });
      }
    };

    // already loaded
    if (window.google?.maps) {
      scriptLoadedRef.current = true;
      initMap();
      return;
    }

    // prevent injecting multiple scripts
    if (scriptLoadedRef.current) return;
    scriptLoadedRef.current = true;

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}`;
    script.async = true;
    script.defer = true;

    script.onload = () => initMap();
    script.onerror = () => {
      console.error('❌ Failed to load Google Maps script');
    };

    document.head.appendChild(script);
  }, [apiKey, firstValid]);

  // 2) Update markers whenever soldiers changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!window.google?.maps) return;

    // center map on latest valid point
    if (firstValid) {
      map.setCenter(firstValid);
    }

    const nextIds = new Set<string>();

    for (const s of soldiers) {
      const id = s.id || s.sensorData?.soldierID || 'unknown';
      nextIds.add(id);

      const lat = s.location?.latitude ?? s.sensorData?.lat;
      const lng = s.location?.longitude ?? s.sensorData?.lon;

      if (!isValidLatLng(lat, lng)) {
        // If your Firebase is still sending 0/0, markers will appear in Africa.
        // We skip invalid coords to avoid confusion.
        continue;
      }

      const pos = { lat: Number(lat), lng: Number(lng) };
      const markerColor = getMarkerColor(s.status);

      // create marker if missing
      let marker = markersRef.current.get(id);
      if (!marker) {
        marker = new window.google.maps.Marker({
          position: pos,
          map,
          title: `${s.rank} ${s.name}`,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: markerColor,
            fillOpacity: 0.9,
            strokeColor: '#fff',
            strokeWeight: 2,
          },
        });
        markersRef.current.set(id, marker);
      } else {
        // update existing marker
        marker.setPosition(pos);
        marker.setIcon({
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 10,
          fillColor: markerColor,
          fillOpacity: 0.9,
          strokeColor: '#fff',
          strokeWeight: 2,
        });
      }

      // InfoWindow (reuse)
      let info = infoWindowsRef.current.get(id);
      const safeHR = s.vitalSigns?.heartRate ?? 0;
      const safeTemp = s.vitalSigns?.bodyTemperature ?? 0;
      const safeO2 = s.vitalSigns?.bloodOxygen ?? 0;

      const html = `
        <div style="color:#e0e0e0;padding:12px;max-width:280px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background-color:#1a1f2e;border-radius:6px;">
          <h4 style="margin:0 0 10px 0;color:#00d9ff;font-size:1rem;">${s.rank} ${s.name}</h4>
          <p style="margin:6px 0;font-size:0.9rem;"><strong>Unit:</strong> ${s.unit}</p>
          <p style="margin:6px 0;font-size:0.9rem;"><strong>Status:</strong> <span style="color:${markerColor};font-weight:bold;text-transform:uppercase;">${s.status}</span></p>
          <div style="margin:8px 0;padding:8px;background-color:rgba(0,217,255,0.1);border-radius:4px;border-left:3px solid ${markerColor};">
            <p style="margin:4px 0;font-size:0.9rem;"><strong>❤️ HR:</strong> ${Math.round(safeHR)} bpm</p>
            <p style="margin:4px 0;font-size:0.9rem;"><strong>🌡️ Temp:</strong> ${Number(safeTemp).toFixed(1)}°C</p>
            <p style="margin:4px 0;font-size:0.9rem;"><strong>💨 O2:</strong> ${Number(safeO2).toFixed(1)}%</p>
          </div>
          <p style="margin:8px 0 0 0;font-size:0.8rem;color:#9ca3af;font-family:monospace;">
            Lat: ${pos.lat.toFixed(6)}<br/>
            Lng: ${pos.lng.toFixed(6)}
          </p>
        </div>
      `;

      if (!info) {
        info = new window.google.maps.InfoWindow({ content: html });
        infoWindowsRef.current.set(id, info);
        marker.addListener('click', () => info.open(map, marker));
      } else {
        info.setContent(html);
      }
    }

    // remove markers that are no longer present
    for (const [id, marker] of markersRef.current.entries()) {
      if (!nextIds.has(id)) {
        marker.setMap(null);
        markersRef.current.delete(id);

        const inf = infoWindowsRef.current.get(id);
        if (inf) infoWindowsRef.current.delete(id);
      }
    }
  }, [soldiers, firstValid]);

  if (!apiKey) {
    return (
      <div
        style={{
          backgroundColor: THEME.colors.surface,
          borderWidth: '1px',
          borderStyle: 'solid',
          borderColor: THEME.colors.border,
          borderRadius: '8px',
          color: THEME.colors.critical,
          height: '500px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
          textAlign: 'center',
        }}
      >
        ⚠️ Google Maps API key not configured
      </div>
    );
  }

  return (
    <div
      style={{
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: THEME.colors.border,
        borderRadius: '8px',
        overflow: 'hidden',
        height: '500px',
        position: 'relative',
        backgroundColor: THEME.colors.surface,
      }}
    >
      <div ref={mapDivRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
};