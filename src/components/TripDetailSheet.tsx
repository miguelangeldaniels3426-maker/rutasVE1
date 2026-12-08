import React, {useCallback, useEffect, useState} from 'react';
import {
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  KeyRound,
  Luggage,
  MapPin,
  Music,
  PawPrint,
  RefreshCw,
  ShieldCheck,
  Snowflake,
  Star,
  Users,
  X,
} from 'lucide-react';
import {createReservation, fetchPaymentConfig} from '../lib/supabaseClient';
import type {ConfiguracionPagos, PaymentMethod, Reserva, Usuario, Viaje} from '../types/app';
import {RouteMap} from './RouteMap';

interface TripDetailSheetProps {
  viaje: Viaje;
  currentUser: Usuario;
  requestedSeats: number;
  onClose: () => void;
  onGoToMyTrips: () => void;
  onBookingSuccess: (reserva: Reserva) => void;
}

export const TripDetailSheet: React.FC<TripDetailSheetProps> = ({
  viaje,
  currentUser,
  requestedSeats,
  onClose,
  onGoToMyTrips,
  onBookingSuccess,
}) => {
  const [seats, setSeats] = useState(
    Math.min(Math.max(1, requestedSeats), Math.max(1, viaje.puestos_disponibles)),
  );
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [metodoPago, setMetodoPago] = useState<PaymentMethod>('Pago Móvil');
  const [referencia, setReferencia] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<Reserva | null>(null);
  const [copiedField, setCopiedField] = useState('');
  const [paymentConfig, setPaymentConfig] = useState<ConfiguracionPagos | null>(null);
  const [loadingPaymentConfig, setLoadingPaymentConfig] = useState(false);
  const [paymentConfigError, setPaymentConfigError] = useState('');

  const totalUsd = Number((viaje.precio_usd * seats).toFixed(2));
  const isVerified = viaje.conductor.estado_verificacion === 'verificado';

  const loadPaymentDetails = useCallback(async () => {
    setLoadingPaymentConfig(true);
    setPaymentConfigError('');
    const res = await fetchPaymentConfig();
    if (res.data) {
      setPaymentConfig(res.data);
    } else {
      setPaymentConfig(null);
      setPaymentConfigError(
        res.error || 'No se pudieron cargar las cuentas de pago desde Supabase.',
      );
    }
    setLoadingPaymentConfig(false);
  }, []);

  useEffect(() => {
    if (showBookingModal) {
      loadPaymentDetails();
    }
  }, [showBookingModal, loadPaymentDetails]);

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(''), 1800);
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (referencia.trim().length < 4) {
      setErrorMsg('Ingresa los últimos 4 a 8 dígitos de tu número de referencia.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);

    const result = await createReservation({
      viaje,
      pasajero: currentUser,
      asientos: seats,
      metodo_pago: metodoPago,
      numero_referencia: referencia,
    });

    setSubmitting(false);
    setConfirmedBooking(result.reserva);
    onBookingSuccess(result.reserva);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs sm:p-4">
      <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
          <div className="h-1.5 w-10 rounded-full bg-slate-300" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">Detalle del viaje</p>
            <h2 className="font-display text-lg font-bold text-slate-900 truncate">
              {viaje.origen} → {viaje.destino}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            aria-label="Cerrar detalle del viaje"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Leaflet Interactive Map */}
          <RouteMap origen={viaje.origen} destino={viaje.destino} />

          {/* Key Schedule & Meeting Point */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Calendar className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                <span>Fecha</span>
              </div>
              <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                {viaje.fecha_salida}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                <span>Hora de salida</span>
              </div>
              <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                {viaje.hora_salida}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Users className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                <span>Disponibilidad</span>
              </div>
              <p className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900">
                {viaje.puestos_disponibles} puestos
              </p>
            </div>
          </div>

          {viaje.punto_encuentro && (
            <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 p-3.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0077B6]" aria-hidden="true" />
              <div className="text-sm">
                <p className="font-semibold text-slate-900">Punto de encuentro</p>
                <p className="text-slate-600">{viaje.punto_encuentro}</p>
              </div>
            </div>
          )}

          {/* Driver & Vehicle */}
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/80 p-4">
            <div className="flex items-center gap-3 min-w-0">
              {viaje.conductor.foto_url ? (
                <img
                  src={viaje.conductor.foto_url}
                  alt={viaje.conductor.nombre}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-700">
                  {viaje.conductor.nombre[0]}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold text-slate-900 truncate">
                    {viaje.conductor.nombre}
                  </p>
                  {isVerified && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Verificado
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 text-slate-700 font-medium tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                    {viaje.conductor.calificacion.toFixed(1)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 truncate">
                    <Car className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {viaje.vehiculo.marca} {viaje.vehiculo.modelo} ({viaje.vehiculo.color})
                  </span>
                </div>
              </div>
            </div>
          </div>

          {viaje.notas && (
            <p className="text-sm leading-relaxed text-slate-600">{viaje.notas}</p>
          )}

          {/* Comodidades del viaje */}
          <div className="rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
            <p className="text-xs font-semibold text-slate-700">Comodidades a bordo</p>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                {
                  label: 'Aire Acondicionado',
                  enabled: Boolean(
                    viaje.aire_acondicionado ?? viaje.vehiculo?.aire_acondicionado ?? true,
                  ),
                  icon: Snowflake,
                },
                {
                  label: 'Equipaje Grande',
                  enabled: Boolean(viaje.acepta_equipaje_grande),
                  icon: Luggage,
                },
                {
                  label: 'Acepta Mascotas',
                  enabled: Boolean(viaje.acepta_mascotas),
                  icon: PawPrint,
                },
                {
                  label: 'Música',
                  enabled: Boolean(viaje.musica_permitida),
                  icon: Music,
                },
              ].map((amen) => {
                const Icon = amen.icon;
                return (
                  <div
                    key={amen.label}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
                      amen.enabled
                        ? 'border-slate-200 bg-slate-50/70 text-slate-800 font-medium'
                        : 'border-slate-100 bg-white text-slate-400 line-through'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        amen.enabled ? 'text-[#0077B6]' : 'text-slate-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{amen.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="border-t border-slate-200 bg-white px-5 py-4 pb-safe">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <label htmlFor="seat-select" className="text-xs font-medium text-slate-500">
                  Asientos:
                </label>
                <select
                  id="seat-select"
                  value={seats}
                  onChange={(e) => setSeats(Number(e.target.value))}
                  className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2 text-sm font-semibold text-slate-900 tabular-nums"
                >
                  {Array.from({length: Math.max(1, viaje.puestos_disponibles)}, (_, idx) => idx + 1).map(
                    (num) => (
                      <option key={num} value={num}>
                        {num}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <p className="mt-1 font-mono tabular-nums text-lg font-bold text-slate-900">
                Total: ${totalUsd} USD
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowBookingModal(true)}
              className="min-h-[48px] rounded-xl bg-[#0077B6] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#005B8C] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              Reservar Asiento
            </button>
          </div>
        </div>

        {/* Payment & PIN Generation Modal */}
        {showBookingModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs sm:p-4">
            <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
              {!confirmedBooking ? (
                <form onSubmit={handleConfirmBooking} className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        Confirmar pago de reserva
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {viaje.origen} → {viaje.destino} · {seats}{' '}
                        {seats === 1 ? 'asiento' : 'asientos'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowBookingModal(false)}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
                      aria-label="Cerrar modal de pago"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  {/* Segmented payment method toggle */}
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                    {(['Pago Móvil', 'Zelle'] as PaymentMethod[]).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setMetodoPago(method)}
                        className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                          metodoPago === method
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>

                  {/* Payment Instructions loaded dynamically from configuracion_pagos */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                        <CreditCard className="h-4 w-4 text-[#0077B6]" aria-hidden="true" />
                        Datos para transferir (${totalUsd} USD)
                      </span>
                      <button
                        type="button"
                        onClick={loadPaymentDetails}
                        disabled={loadingPaymentConfig}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0077B6] hover:underline disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${loadingPaymentConfig ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        Actualizar
                      </button>
                    </div>

                    {loadingPaymentConfig ? (
                      <div className="py-3 text-slate-500">
                        Cargando datos de pago desde Supabase...
                      </div>
                    ) : paymentConfigError || !paymentConfig ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 space-y-2">
                        <p>{paymentConfigError || 'No hay cuentas de pago configuradas aún.'}</p>
                        <button
                          type="button"
                          onClick={loadPaymentDetails}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-amber-900 px-3 text-[11px] font-semibold text-white hover:bg-amber-800"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          Reintentar
                        </button>
                      </div>
                    ) : metodoPago === 'Pago Móvil' ? (
                      <div className="space-y-2 text-slate-600">
                        <div className="rounded-xl border border-[#0077B6]/20 bg-white p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span>Tasa del día:</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-700">
                              {paymentConfig.tasa_bs > 0
                                ? `Bs. ${paymentConfig.tasa_bs.toLocaleString('es-VE', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })} / $`
                                : 'No configurada'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="text-[11px] font-medium text-slate-500">
                                Monto exacto en Bolívares
                              </p>
                              <p className="font-mono tabular-nums text-base font-bold text-slate-900">
                                {paymentConfig.tasa_bs > 0
                                  ? `Bs. ${(totalUsd * paymentConfig.tasa_bs).toLocaleString(
                                      'es-VE',
                                      {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                      },
                                    )}`
                                  : 'Pendiente de tasa'}
                              </p>
                            </div>
                            {paymentConfig.tasa_bs > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(
                                    'monto_bs',
                                    (totalUsd * paymentConfig.tasa_bs).toFixed(2),
                                  )
                                }
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#0077B6]/30 bg-[#0077B6]/10 px-3 text-[11px] font-semibold text-[#0077B6] hover:bg-[#0077B6]/15 shrink-0"
                              >
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  {copiedField === 'monto_bs' ? 'Copiado ✓' : 'Copiar monto'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span>Banco:</span>
                          <span className="font-semibold text-slate-900 text-right">
                            {paymentConfig.pm_banco || 'No configurado'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span>Teléfono:</span>
                          {paymentConfig.pm_telefono ? (
                            <button
                              type="button"
                              onClick={() => handleCopy('tel', paymentConfig.pm_telefono)}
                              className="inline-flex items-center gap-1 font-mono font-semibold text-[#0077B6]"
                            >
                              {paymentConfig.pm_telefono}
                              <Copy className="h-3 w-3" />
                              {copiedField === 'tel' && <span className="text-emerald-700">✓</span>}
                            </button>
                          ) : (
                            <span className="text-slate-400">No configurado</span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span>Cédula / RIF:</span>
                          {paymentConfig.pm_cedula ? (
                            <button
                              type="button"
                              onClick={() => handleCopy('rif', paymentConfig.pm_cedula)}
                              className="inline-flex items-center gap-1 font-mono font-semibold text-[#0077B6]"
                            >
                              {paymentConfig.pm_cedula}
                              <Copy className="h-3 w-3" />
                              {copiedField === 'rif' && <span className="text-emerald-700">✓</span>}
                            </button>
                          ) : (
                            <span className="text-slate-400">No configurado</span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5 text-slate-600">
                        <div className="flex items-center justify-between gap-2">
                          <span>Correo Zelle:</span>
                          {paymentConfig.zelle_correo ? (
                            <button
                              type="button"
                              onClick={() => handleCopy('zelle', paymentConfig.zelle_correo)}
                              className="inline-flex items-center gap-1 font-mono font-semibold text-[#0077B6]"
                            >
                              {paymentConfig.zelle_correo}
                              <Copy className="h-3 w-3" />
                              {copiedField === 'zelle' && <span className="text-emerald-700">✓</span>}
                            </button>
                          ) : (
                            <span className="text-slate-400">No configurado</span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span>Titular:</span>
                          <span className="font-semibold text-slate-900 text-right">
                            {paymentConfig.zelle_titular || 'No configurado'}
                          </span>
                        </div>
                      </div>
                    )}
                    <p className="pt-1 text-[11px] text-slate-500">
                      Tu pago queda en resguardo y se libera al conductor cuando valides tu PIN de 4 dígitos al abordar.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="ref-number"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Número de referencia ({metodoPago})
                    </label>
                    <input
                      id="ref-number"
                      type="text"
                      required
                      value={referencia}
                      onChange={(e) => setReferencia(e.target.value)}
                      placeholder="Ej: 489201"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>

                  {errorMsg && (
                    <p className="text-xs font-medium text-red-600">{errorMsg}</p>
                  )}

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowBookingModal(false)}
                      className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#0077B6] text-sm font-semibold text-white hover:bg-[#005B8C] disabled:opacity-60"
                    >
                      {submitting ? 'Generando PIN...' : 'Confirmar Reserva'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="text-center space-y-4 py-2">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-bold text-slate-900">
                      Reserva registrada
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Tu pago quedó en verificación. Cuando sea aprobado, se habilitará el contacto directo por WhatsApp y podrás usar este PIN al abordar.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500">
                      <KeyRound className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                      <span>PIN de abordaje</span>
                    </div>
                    <p className="mt-1.5 font-mono tabular-nums text-4xl font-bold tracking-[0.25em] text-[#0077B6]">
                      {confirmedBooking.codigo_pin_abordaje}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      Ref. {confirmedBooking.metodo_pago}: {confirmedBooking.numero_referencia}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onGoToMyTrips}
                    className="w-full min-h-[48px] rounded-xl bg-slate-900 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    Ir a Mis Viajes y Chat
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
