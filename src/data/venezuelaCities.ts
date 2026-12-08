export interface VenezuelanCity {
  nombre: string;
  estado: string;
  lat: number;
  lng: number;
  terminal: string;
}

export const VENEZUELA_CITIES: VenezuelanCity[] = [
  {
    nombre: 'Ciudad Bolívar',
    estado: 'Bolívar',
    lat: 8.1292,
    lng: -63.5409,
    terminal: 'C.C. Abboud Center / Paseo Meneses',
  },
  {
    nombre: 'Puerto Ordaz',
    estado: 'Bolívar',
    lat: 8.2969,
    lng: -62.7116,
    terminal: 'Alta Vista — C.C. Orinokia Mall',
  },
  {
    nombre: 'Caracas',
    estado: 'Distrito Capital',
    lat: 10.4806,
    lng: -66.9036,
    terminal: 'Plaza Venezuela / Altamira Sur',
  },
  {
    nombre: 'Valencia',
    estado: 'Carabobo',
    lat: 10.162,
    lng: -68.0077,
    terminal: 'El Viñedo / Redoma de Guaparo',
  },
  {
    nombre: 'Maracay',
    estado: 'Aragua',
    lat: 10.2469,
    lng: -67.5958,
    terminal: 'Las Delicias / C.C. Hyper Jumbo',
  },
  {
    nombre: 'Barquisimeto',
    estado: 'Lara',
    lat: 10.0678,
    lng: -69.3474,
    terminal: 'Av. Lara / C.C. Las Trinitarias',
  },
  {
    nombre: 'Puerto La Cruz',
    estado: 'Anzoátegui',
    lat: 10.2128,
    lng: -64.6331,
    terminal: 'Paseo Colón / C.C. Plaza Mayor',
  },
  {
    nombre: 'El Tigre',
    estado: 'Anzoátegui',
    lat: 8.889,
    lng: -64.252,
    terminal: 'Av. Francisco de Miranda / Paseo de la Virgen',
  },
];

export function findCityByName(name: string): VenezuelanCity | undefined {
  const normalized = name.trim().toLowerCase();
  return VENEZUELA_CITIES.find(
    (c) => c.nombre.toLowerCase() === normalized || c.nombre.toLowerCase().includes(normalized),
  );
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function estimateRouteMetrics(originName: string, destName: string): {
  distanceKm: number;
  durationText: string;
  polyline: [number, number][];
} {
  const origin = findCityByName(originName) ?? VENEZUELA_CITIES[0];
  const dest = findCityByName(destName) ?? VENEZUELA_CITIES[2];

  const R = 6371;
  const dLat = toRad(dest.lat - origin.lat);
  const dLng = toRad(dest.lng - origin.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(origin.lat)) *
      Math.cos(toRad(dest.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const roadKm = Math.max(45, Math.round(R * c * 1.24));

  const hoursFloat = roadKm / 78;
  const hrs = Math.floor(hoursFloat);
  const mins = Math.round((hoursFloat - hrs) * 60);
  const durationText = hrs > 0 ? `${hrs} h ${mins.toString().padStart(2, '0')} min` : `${mins} min`;

  // Generate smooth highway curve waypoints
  const points: [number, number][] = [];
  const steps = 16;
  const dx = dest.lng - origin.lng;
  const dy = dest.lat - origin.lat;
  const offsetLat = -dx * 0.08;
  const offsetLng = dy * 0.08;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const arch = Math.sin(t * Math.PI);
    points.push([
      origin.lat + dy * t + offsetLat * arch,
      origin.lng + dx * t + offsetLng * arch,
    ]);
  }

  return {
    distanceKm: roadKm,
    durationText,
    polyline: points,
  };
}
