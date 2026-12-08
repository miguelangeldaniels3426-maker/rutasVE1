import React, {useEffect, useRef} from 'react';
import L from 'leaflet';
import {estimateRouteMetrics, findCityByName, VENEZUELA_CITIES} from '../data/venezuelaCities';

interface RouteMapProps {
  origen: string;
  destino: string;
  heightClass?: string;
}

export const RouteMap: React.FC<RouteMapProps> = ({
  origen,
  destino,
  heightClass = 'h-56 sm:h-64',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  const originCity = findCityByName(origen) ?? VENEZUELA_CITIES[1];
  const destCity = findCityByName(destino) ?? VENEZUELA_CITIES[2];
  const metrics = estimateRouteMetrics(originCity.nombre, destCity.nombre);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    });
    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    }).addTo(map);

    const routeLine = L.polyline(metrics.polyline, {
      color: '#0077B6',
      weight: 4,
      opacity: 0.9,
      dashArray: '8 6',
    }).addTo(map);

    const originIcon = L.divIcon({
      className: 'rutasve-pin',
      html: '<div style="width:16px;height:16px;border-radius:9999px;background:#0077B6;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    const destIcon = L.divIcon({
      className: 'rutasve-pin',
      html: '<div style="width:16px;height:16px;border-radius:9999px;background:#D97706;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    L.marker([originCity.lat, originCity.lng], {icon: originIcon})
      .addTo(map)
      .bindPopup(`<strong>Salida:</strong> ${originCity.nombre}`);

    L.marker([destCity.lat, destCity.lng], {icon: destIcon})
      .addTo(map)
      .bindPopup(`<strong>Llegada:</strong> ${destCity.nombre}`);

    const bounds = routeLine.getBounds();
    map.fitBounds(bounds, {padding: [36, 36]});

    // Ensure proper tile sizing inside sheets/modals
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [originCity.lat, originCity.lng, originCity.nombre, destCity.lat, destCity.lng, destCity.nombre, metrics.polyline]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
      <div ref={mapContainerRef} className={`w-full ${heightClass}`} />
      <div className="flex items-center justify-between gap-4 border-t border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
        <span className="truncate">
          {originCity.nombre} → {destCity.nombre}
        </span>
        <span className="font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap shrink-0">
          {metrics.distanceKm} km · {metrics.durationText}
        </span>
      </div>
    </div>
  );
};
