import React, {useState} from 'react';
import {
  Car,
  ChevronRight,
  Luggage,
  Music,
  PawPrint,
  Pencil,
  ShieldCheck,
  Snowflake,
  Star,
  Trash2,
} from 'lucide-react';
import {estimateRouteMetrics} from '../data/venezuelaCities';
import type {Viaje} from '../types/app';

interface TripCardProps {
  viaje: Viaje;
  onSelect: (viaje: Viaje) => void;
  canManage?: boolean;
  onEdit?: (viaje: Viaje) => void;
  onDelete?: (viaje: Viaje) => void;
}

export const TripCard: React.FC<TripCardProps> = ({
  viaje,
  onSelect,
  canManage = false,
  onEdit,
  onDelete,
}) => {
  const [imgError, setImgError] = useState(false);
  const metrics = estimateRouteMetrics(viaje.origen, viaje.destino);
  const isVerified = viaje.conductor.estado_verificacion === 'verificado';

  const initials = viaje.conductor.nombre
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div className="group rounded-2xl border border-slate-200/90 bg-white transition-all duration-150 hover:border-[#0077B6]/50 hover:shadow-md overflow-hidden flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(viaje)}
        className="w-full p-4 sm:p-5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0077B6] flex-1"
      >
        {/* Top row: Route timeline + Price */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono tabular-nums text-lg font-bold text-slate-900">
                {viaje.hora_salida}
              </span>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {metrics.durationText} ({metrics.distanceKm} km)
              </span>
            </div>

            <div className="mt-2 flex items-center gap-2 text-base font-display font-bold text-slate-900">
              <span className="truncate">{viaje.origen}</span>
              <span className="text-[#0077B6] shrink-0" aria-hidden="true">
                →
              </span>
              <span className="truncate">{viaje.destino}</span>
            </div>

            {viaje.punto_encuentro && (
              <p className="mt-1 text-xs text-slate-500 truncate">
                Salida: {viaje.punto_encuentro}
              </p>
            )}
          </div>

          <div className="text-right shrink-0">
            <p className="font-mono tabular-nums text-xl font-bold text-[#0077B6]">
              ${viaje.precio_usd}
              <span className="ml-1 text-xs font-semibold text-slate-500">USD</span>
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-600 tabular-nums">
              {viaje.puestos_disponibles}{' '}
              {viaje.puestos_disponibles === 1 ? 'puesto libre' : 'puestos libres'}
            </p>
          </div>
        </div>

        {/* Trip Amenities */}
        {(viaje.aire_acondicionado ||
          viaje.acepta_equipaje_grande ||
          viaje.acepta_mascotas ||
          viaje.musica_permitida) && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
            {(viaje.aire_acondicionado ?? viaje.vehiculo?.aire_acondicionado) && (
              <span className="inline-flex items-center gap-1">
                <Snowflake className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                Aire A/C
              </span>
            )}
            {viaje.acepta_equipaje_grande && (
              <span className="inline-flex items-center gap-1">
                <Luggage className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                Equipaje grande
              </span>
            )}
            {viaje.acepta_mascotas && (
              <span className="inline-flex items-center gap-1">
                <PawPrint className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                Mascotas
              </span>
            )}
            {viaje.musica_permitida && (
              <span className="inline-flex items-center gap-1">
                <Music className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                Música
              </span>
            )}
          </div>
        )}

        {/* Hairline divider */}
        <div className="my-3.5 border-t border-slate-100" />

        {/* Bottom row: Driver & Vehicle */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {viaje.conductor.foto_url && !imgError ? (
              <img
                src={viaje.conductor.foto_url}
                alt={`Foto de ${viaje.conductor.nombre}`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-11 w-11 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 font-display text-sm font-bold text-slate-700">
                {initials}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-slate-900 truncate">
                  {viaje.conductor.nombre}
                </span>
                {isVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    Verificado
                  </span>
                )}
              </div>

              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 truncate">
                <span className="inline-flex items-center gap-1 font-medium text-slate-700 tabular-nums shrink-0">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                  {viaje.conductor.calificacion.toFixed(1)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 truncate">
                  <Car className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  {viaje.vehiculo.marca ? `${viaje.vehiculo.marca} ` : ''}
                  {viaje.vehiculo.modelo} · {viaje.vehiculo.color}
                </span>
              </div>
            </div>
          </div>

          <ChevronRight
            className="h-5 w-5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0077B6] shrink-0"
            aria-hidden="true"
          />
        </div>
      </button>

      {canManage && (onEdit || onDelete) && (
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(viaje)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Editar</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(viaje)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Eliminar</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
