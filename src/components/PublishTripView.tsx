import React, {useState} from 'react';
import {
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  DollarSign,
  Luggage,
  MapPin,
  Music,
  PawPrint,
  Snowflake,
  Users,
} from 'lucide-react';
import {publishVehicleAndTrip} from '../lib/supabaseClient';
import type {Usuario, Viaje} from '../types/app';
import {CityAutocomplete} from './CityAutocomplete';
import {RouteMap} from './RouteMap';

interface PublishTripViewProps {
  currentUser: Usuario;
  onTripPublished: (viaje: Viaje) => void;
  onGoToSearch: () => void;
}

export const PublishTripView: React.FC<PublishTripViewProps> = ({
  currentUser,
  onTripPublished,
  onGoToSearch,
}) => {
  const today = new Date().toISOString().slice(0, 10);

  const [marca, setMarca] = useState('Toyota');
  const [modelo, setModelo] = useState('Corolla');
  const [color, setColor] = useState('Plata');
  const [placa, setPlaca] = useState('');
  const [anio, setAnio] = useState(2020);
  const [capacidad, setCapacidad] = useState(4);

  const [origen, setOrigen] = useState('Puerto Ordaz');
  const [destino, setDestino] = useState('Caracas');
  const [fecha, setFecha] = useState(today);
  const [hora, setHora] = useState('06:00');
  const [puestos, setPuestos] = useState(3);
  const [precioUsd, setPrecioUsd] = useState(30);
  const [puntoEncuentro, setPuntoEncuentro] = useState('Alta Vista, C.C. Orinokia Mall');
  const [notas, setNotas] = useState('1 maleta mediana por pasajero.');
  const [aireAcondicionado, setAireAcondicionado] = useState(true);
  const [aceptaEquipajeGrande, setAceptaEquipajeGrande] = useState(false);
  const [aceptaMascotas, setAceptaMascotas] = useState(false);
  const [musicaPermitida, setMusicaPermitida] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [publishedTrip, setPublishedTrip] = useState<Viaje | null>(null);
  const [syncMessage, setSyncMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!origen.trim() || !destino.trim()) {
      setErrorMsg('Selecciona ciudad de origen y destino.');
      return;
    }
    if (origen.trim().toLowerCase() === destino.trim().toLowerCase()) {
      setErrorMsg('El origen y el destino deben ser ciudades diferentes.');
      return;
    }
    if (!placa.trim()) {
      setErrorMsg('Ingresa la placa de tu vehículo.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);

    const {trip, syncedToSupabase, note} = await publishVehicleAndTrip({
      usuario: currentUser,
      vehiculo: {
        marca: marca.trim(),
        modelo: modelo.trim(),
        color: color.trim(),
        placa: placa.trim().toUpperCase(),
        anio,
        capacidad,
      },
      viaje: {
        origen: origen.trim(),
        destino: destino.trim(),
        fecha_salida: fecha,
        hora_salida: hora,
        precio_usd: Number(precioUsd),
        puestos_disponibles: Number(puestos),
        punto_encuentro: puntoEncuentro.trim(),
        notas: notas.trim(),
        aire_acondicionado: aireAcondicionado,
        acepta_equipaje_grande: aceptaEquipajeGrande,
        acepta_mascotas: aceptaMascotas,
        musica_permitida: musicaPermitida,
      },
    });

    setSubmitting(false);
    setPublishedTrip(trip);
    setSyncMessage(
      syncedToSupabase
        ? 'Guardado directamente en las tablas vehiculos y viajes de Supabase.'
        : `Guardado en tu sesión local. Para guardar en Supabase sin iniciar sesión, habilita INSERT/UPDATE (${note ?? 'permiso requerido'}).`,
    );
    onTripPublished(trip);
  };

  if (publishedTrip) {
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 text-center shadow-xs">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="mt-4 font-display text-2xl font-bold text-slate-900">
          Viaje publicado con éxito
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Tu ruta{' '}
          <strong className="text-slate-900">
            {publishedTrip.origen} → {publishedTrip.destino}
          </strong>{' '}
          para el {publishedTrip.fecha_salida} a las {publishedTrip.hora_salida} ya está visible en el buscador.
        </p>
        {syncMessage && (
          <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
            {syncMessage}
          </p>
        )}

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => {
              setPublishedTrip(null);
              setPlaca('');
            }}
            className="flex-1 min-h-[44px] rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Publicar otro viaje
          </button>
          <button
            type="button"
            onClick={onGoToSearch}
            className="flex-1 min-h-[44px] rounded-xl bg-[#0077B6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#005B8C]"
          >
            Ver en el buscador
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Publicar un viaje
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Comparte gastos de gasolina y peajes en tus traslados interurbanos por Venezuela.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Form */}
        <div className="lg:col-span-7 space-y-6">
          {/* Trip details */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#0077B6]" aria-hidden="true" />
              Ruta y horario
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <CityAutocomplete
                id="pub-origen"
                label="Ciudad de origen"
                placeholder="Ej: Puerto Ordaz"
                value={origen}
                onChange={setOrigen}
                excludeCity={destino}
              />
              <CityAutocomplete
                id="pub-destino"
                label="Ciudad de destino"
                placeholder="Ej: Caracas"
                value={destino}
                onChange={setDestino}
                excludeCity={origen}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="col-span-2 sm:col-span-2">
                <label htmlFor="pub-fecha" className="block text-xs font-medium text-slate-500 mb-1">
                  Fecha
                </label>
                <div className="relative flex items-center">
                  <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                  <input
                    id="pub-fecha"
                    type="date"
                    required
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-sm font-medium text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pub-hora" className="block text-xs font-medium text-slate-500 mb-1">
                  Hora
                </label>
                <div className="relative flex items-center">
                  <Clock className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                  <input
                    id="pub-hora"
                    type="time"
                    required
                    value={hora}
                    onChange={(e) => setHora(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-2 font-mono text-sm font-medium text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pub-puestos" className="block text-xs font-medium text-slate-500 mb-1">
                  Puestos
                </label>
                <div className="relative flex items-center">
                  <Users className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                  <select
                    id="pub-puestos"
                    value={puestos}
                    onChange={(e) => setPuestos(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 font-mono text-sm font-medium text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="pub-precio" className="block text-xs font-medium text-slate-500 mb-1">
                  Precio por asiento (USD)
                </label>
                <div className="relative flex items-center">
                  <DollarSign className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                  <input
                    id="pub-precio"
                    type="number"
                    min={5}
                    max={200}
                    required
                    value={precioUsd}
                    onChange={(e) => setPrecioUsd(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 font-mono text-sm font-semibold text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="pub-punto" className="block text-xs font-medium text-slate-500 mb-1">
                  Punto de encuentro
                </label>
                <input
                  id="pub-punto"
                  type="text"
                  value={puntoEncuentro}
                  onChange={(e) => setPuntoEncuentro(e.target.value)}
                  placeholder="Ej: Entrada principal Orinokia Mall"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pub-notas" className="block text-xs font-medium text-slate-500 mb-1">
                Notas para los pasajeros
              </label>
              <textarea
                id="pub-notas"
                rows={2}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Comodidades */}
            <div className="pt-1 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">Comodidades del viaje</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    id: 'amen-ac',
                    label: 'Aire Acondicionado',
                    value: aireAcondicionado,
                    toggle: () => setAireAcondicionado((v) => !v),
                    icon: Snowflake,
                  },
                  {
                    id: 'amen-luggage',
                    label: 'Equipaje Grande',
                    value: aceptaEquipajeGrande,
                    toggle: () => setAceptaEquipajeGrande((v) => !v),
                    icon: Luggage,
                  },
                  {
                    id: 'amen-pets',
                    label: 'Acepta Mascotas',
                    value: aceptaMascotas,
                    toggle: () => setAceptaMascotas((v) => !v),
                    icon: PawPrint,
                  },
                  {
                    id: 'amen-music',
                    label: 'Música',
                    value: musicaPermitida,
                    toggle: () => setMusicaPermitida((v) => !v),
                    icon: Music,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="switch"
                      aria-checked={item.value}
                      onClick={item.toggle}
                      className={`flex min-h-[46px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition-colors ${
                        item.value
                          ? 'border-[#0077B6]/40 bg-[#0077B6]/5 text-slate-900'
                          : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-xs font-semibold">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            item.value ? 'text-[#0077B6]' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          item.value ? 'bg-[#0077B6]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                            item.value ? 'translate-x-4' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Vehicle registration */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <Car className="h-4 w-4 text-[#0077B6]" aria-hidden="true" />
              Datos del vehículo
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="veh-marca" className="block text-xs font-medium text-slate-500 mb-1">
                  Marca
                </label>
                <input
                  id="veh-marca"
                  type="text"
                  required
                  value={marca}
                  onChange={(e) => setMarca(e.target.value)}
                  placeholder="Toyota"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="veh-modelo" className="block text-xs font-medium text-slate-500 mb-1">
                  Modelo
                </label>
                <input
                  id="veh-modelo"
                  type="text"
                  required
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  placeholder="Corolla"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="veh-color" className="block text-xs font-medium text-slate-500 mb-1">
                  Color
                </label>
                <input
                  id="veh-color"
                  type="text"
                  required
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  placeholder="Plata"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="veh-placa" className="block text-xs font-medium text-slate-500 mb-1">
                  Placa
                </label>
                <input
                  id="veh-placa"
                  type="text"
                  required
                  value={placa}
                  onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                  placeholder="AD482KM"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 font-mono text-sm uppercase text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="veh-anio" className="block text-xs font-medium text-slate-500 mb-1">
                  Año
                </label>
                <input
                  id="veh-anio"
                  type="number"
                  min={1995}
                  max={2027}
                  value={anio}
                  onChange={(e) => setAnio(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 font-mono text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="veh-cap" className="block text-xs font-medium text-slate-500 mb-1">
                  Capacidad total
                </label>
                <input
                  id="veh-cap"
                  type="number"
                  min={2}
                  max={12}
                  value={capacidad}
                  onChange={(e) => setCapacidad(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 font-mono text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-[#0077B6] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#005B8C] disabled:opacity-60"
          >
            {submitting ? 'Publicando viaje...' : 'Publicar Viaje Ahora'}
          </button>
        </div>

        {/* Right column: Live Route Map Preview */}
        <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-20">
          <p className="text-xs font-semibold text-slate-500">
            Vista previa de la ruta interurbana
          </p>
          <RouteMap origen={origen} destino={destino} heightClass="h-64 lg:h-80" />
        </div>
      </form>
    </div>
  );
};
