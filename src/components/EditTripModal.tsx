import React, {useState} from 'react';
import {
  Calendar,
  Clock,
  DollarSign,
  Luggage,
  Music,
  PawPrint,
  Snowflake,
  Users,
  X,
} from 'lucide-react';
import {updateTripInSupabase} from '../lib/supabaseClient';
import type {Viaje} from '../types/app';
import {CityAutocomplete} from './CityAutocomplete';

interface EditTripModalProps {
  viaje: Viaje;
  onClose: () => void;
  onSaved: (updated: Viaje) => void;
}

export const EditTripModal: React.FC<EditTripModalProps> = ({viaje, onClose, onSaved}) => {
  const [origen, setOrigen] = useState(viaje.origen);
  const [destino, setDestino] = useState(viaje.destino);
  const [fechaSalida, setFechaSalida] = useState(viaje.fecha_salida);
  const [horaSalida, setHoraSalida] = useState(viaje.hora_salida);
  const [precioUsd, setPrecioUsd] = useState(viaje.precio_usd);
  const [puestos, setPuestos] = useState(viaje.puestos_disponibles);
  const [estado, setEstado] = useState(viaje.estado ?? 'programado');
  const [aireAcondicionado, setAireAcondicionado] = useState(
    viaje.aire_acondicionado ?? viaje.vehiculo?.aire_acondicionado ?? true,
  );
  const [aceptaEquipajeGrande, setAceptaEquipajeGrande] = useState(
    Boolean(viaje.acepta_equipaje_grande),
  );
  const [aceptaMascotas, setAceptaMascotas] = useState(Boolean(viaje.acepta_mascotas));
  const [musicaPermitida, setMusicaPermitida] = useState(Boolean(viaje.musica_permitida));
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!origen.trim() || !destino.trim()) {
      setErrorMsg('Origen y destino son obligatorios.');
      return;
    }
    setSaving(true);
    setErrorMsg('');

    const res = await updateTripInSupabase(viaje.id, {
      origen: origen.trim(),
      destino: destino.trim(),
      fecha_salida: fechaSalida,
      hora_salida: horaSalida,
      precio_usd: Number(precioUsd),
      puestos_disponibles: Number(puestos),
      estado,
      aire_acondicionado: aireAcondicionado,
      acepta_equipaje_grande: aceptaEquipajeGrande,
      acepta_mascotas: aceptaMascotas,
      musica_permitida: musicaPermitida,
    });

    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'No se pudo actualizar el viaje.');
      return;
    }

    onSaved({
      ...viaje,
      origen: origen.trim(),
      destino: destino.trim(),
      fecha_salida: fechaSalida,
      hora_salida: horaSalida,
      precio_usd: Number(precioUsd),
      puestos_disponibles: Number(puestos),
      estado,
      aire_acondicionado: aireAcondicionado,
      acepta_equipaje_grande: aceptaEquipajeGrande,
      acepta_mascotas: aceptaMascotas,
      musica_permitida: musicaPermitida,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
          <h3 className="font-display text-lg font-bold text-slate-900">Editar viaje</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar edición"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CityAutocomplete
              id="edit-origen"
              label="Origen"
              placeholder="Ciudad de origen"
              value={origen}
              onChange={setOrigen}
              excludeCity={destino}
            />
            <CityAutocomplete
              id="edit-destino"
              label="Destino"
              placeholder="Ciudad de destino"
              value={destino}
              onChange={setDestino}
              excludeCity={origen}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-fecha" className="block text-xs font-medium text-slate-500 mb-1">
                Fecha
              </label>
              <div className="relative flex items-center">
                <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                <input
                  id="edit-fecha"
                  type="date"
                  required
                  value={fechaSalida}
                  onChange={(e) => setFechaSalida(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-sm font-medium text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-hora" className="block text-xs font-medium text-slate-500 mb-1">
                Hora
              </label>
              <div className="relative flex items-center">
                <Clock className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                <input
                  id="edit-hora"
                  type="time"
                  required
                  value={horaSalida}
                  onChange={(e) => setHoraSalida(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 font-mono text-sm font-medium text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="edit-precio" className="block text-xs font-medium text-slate-500 mb-1">
                Precio (USD)
              </label>
              <div className="relative flex items-center">
                <DollarSign className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                <input
                  id="edit-precio"
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={precioUsd}
                  onChange={(e) => setPrecioUsd(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-2 font-mono text-sm font-semibold text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-puestos" className="block text-xs font-medium text-slate-500 mb-1">
                Puestos
              </label>
              <div className="relative flex items-center">
                <Users className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                <input
                  id="edit-puestos"
                  type="number"
                  min={0}
                  max={12}
                  required
                  value={puestos}
                  onChange={(e) => setPuestos(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-2 font-mono text-sm font-semibold text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-estado" className="block text-xs font-medium text-slate-500 mb-1">
                Estado
              </label>
              <select
                id="edit-estado"
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 text-sm font-medium text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
              >
                <option value="programado">Programado</option>
                <option value="en_curso">En curso</option>
                <option value="completado">Completado</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600">Comodidades</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  label: 'Aire Acondicionado',
                  value: aireAcondicionado,
                  toggle: () => setAireAcondicionado((v) => !v),
                  icon: Snowflake,
                },
                {
                  label: 'Equipaje Grande',
                  value: aceptaEquipajeGrande,
                  toggle: () => setAceptaEquipajeGrande((v) => !v),
                  icon: Luggage,
                },
                {
                  label: 'Acepta Mascotas',
                  value: aceptaMascotas,
                  toggle: () => setAceptaMascotas((v) => !v),
                  icon: PawPrint,
                },
                {
                  label: 'Música',
                  value: musicaPermitida,
                  toggle: () => setMusicaPermitida((v) => !v),
                  icon: Music,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    role="switch"
                    aria-checked={item.value}
                    onClick={item.toggle}
                    className={`flex min-h-[42px] items-center justify-between gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      item.value
                        ? 'border-[#0077B6]/40 bg-[#0077B6]/5 text-slate-900'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          item.value ? 'text-[#0077B6]' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${
                        item.value ? 'bg-[#0077B6]' : 'bg-slate-300'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[44px] rounded-xl bg-[#0077B6] text-sm font-semibold text-white hover:bg-[#005B8C] disabled:opacity-60"
            >
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
