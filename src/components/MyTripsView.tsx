import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  KeyRound,
  Lock,
  MessageCircle,
  MessageSquare,
  Phone,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  User,
  X,
} from 'lucide-react';
import {inspectMessageForContactLeak} from '../lib/aiModeration';
import {
  fetchAllReviews,
  fetchMessagesForTrip,
  formatWhatsAppVenezuela,
  isPaymentApproved,
  isTripFinished,
  sendTripMessage,
  submitTripReview,
  updateTripInSupabase,
} from '../lib/supabaseClient';
import type {Mensaje, Resena, Reserva, Usuario, Viaje} from '../types/app';

interface MyTripsViewProps {
  currentUser: Usuario;
  reservations: Reserva[];
  driverReservations: Reserva[];
  publishedTrips: Viaje[];
  availableTrips: Viaje[];
  onOpenSearch: () => void;
  onRefresh?: () => Promise<void>;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Muy malo',
  2: 'Regular',
  3: 'Bueno',
  4: 'Muy bueno',
  5: 'Excelente',
};

function getPaymentStatusBadge(estadoPago?: string | null, estado?: string) {
  if (isPaymentApproved(estadoPago)) {
    return {
      label: 'Pago aprobado',
      className: 'text-emerald-700',
    };
  }
  const normalized = (estadoPago ?? '').trim().toLowerCase();
  if (normalized === 'rechazado' || estado === 'cancelada') {
    return {
      label: 'Pago rechazado',
      className: 'text-red-700',
    };
  }
  return {
    label: 'Pago en revisión',
    className: 'text-amber-700',
  };
}

export const MyTripsView: React.FC<MyTripsViewProps> = ({
  currentUser,
  reservations,
  driverReservations,
  publishedTrips,
  availableTrips,
  onOpenSearch,
  onRefresh,
}) => {
  const [roleTab, setRoleTab] = useState<'pasajero' | 'conductor'>('pasajero');
  const [activeTripId, setActiveTripId] = useState<string>('');
  const [activeReservationId, setActiveReservationId] = useState<string>('');
  const [messages, setMessages] = useState<Mensaje[]>([]);
  const [draft, setDraft] = useState('');
  const [moderationWarning, setModerationWarning] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [reviews, setReviews] = useState<Resena[]>([]);
  const [finishingTripId, setFinishingTripId] = useState<string | null>(null);
  const [ratingTarget, setRatingTarget] = useState<{
    reservation: Reserva;
    evaluadoId: string;
    evaluadoNombre: string;
    roleLabel: string;
    routeLabel: string;
  } | null>(null);
  const [ratingScore, setRatingScore] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState<string>('');
  const [ratingSubmitting, setRatingSubmitting] = useState<boolean>(false);
  const [ratingNotice, setRatingNotice] = useState<string>('');

  const loadReviews = useCallback(async () => {
    const list = await fetchAllReviews();
    setReviews(list);
  }, []);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews, reservations.length, driverReservations.length]);

  const selectedPassengerReservation = useMemo(
    () =>
      reservations.find((r) => r.id === activeReservationId) ??
      reservations.find((r) => r.viaje_id === activeTripId) ??
      reservations[0],
    [reservations, activeReservationId, activeTripId],
  );

  const selectedDriverReservation = useMemo(
    () =>
      driverReservations.find((r) => r.id === activeReservationId) ??
      driverReservations.find((r) => r.viaje_id === activeTripId) ??
      driverReservations[0],
    [driverReservations, activeReservationId, activeTripId],
  );

  const activeReservation =
    roleTab === 'pasajero' ? selectedPassengerReservation : selectedDriverReservation;

  const chatTrip: Viaje | undefined =
    (roleTab === 'pasajero'
      ? selectedPassengerReservation?.viaje
      : publishedTrips.find((t) => t.id === activeTripId) ?? selectedDriverReservation?.viaje) ??
    publishedTrips.find((t) => t.id === activeTripId) ??
    reservations[0]?.viaje ??
    publishedTrips[0] ??
    availableTrips[0];

  const isConfirmedForChat = Boolean(
    [...reservations, ...driverReservations].some(
      (r) => r.viaje_id === chatTrip?.id && isPaymentApproved(r.estado_pago),
    ),
  );

  useEffect(() => {
    if (!activeTripId && chatTrip) {
      setActiveTripId(chatTrip.id);
    }
  }, [activeTripId, chatTrip]);

  useEffect(() => {
    if (roleTab === 'pasajero' && reservations.length > 0) {
      const match = reservations.some((r) => r.id === activeReservationId);
      if (!match) {
        setActiveReservationId(reservations[0].id);
        setActiveTripId(reservations[0].viaje_id);
      }
    } else if (roleTab === 'conductor' && driverReservations.length > 0) {
      const match = driverReservations.some((r) => r.id === activeReservationId);
      if (!match) {
        setActiveReservationId(driverReservations[0].id);
        setActiveTripId(driverReservations[0].viaje_id);
      }
    }
  }, [roleTab, reservations, driverReservations, activeReservationId]);

  useEffect(() => {
    if (!chatTrip) return;
    let active = true;
    fetchMessagesForTrip(chatTrip.id).then((list) => {
      if (active) setMessages(list);
    });
    return () => {
      active = false;
    };
  }, [chatTrip?.id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    if (onRefresh) {
      await onRefresh();
    }
    await loadReviews();
    setRefreshing(false);
  };

  const handleFinishTrip = async (trip: Viaje) => {
    setFinishingTripId(trip.id);
    await updateTripInSupabase(trip.id, {
      origen: trip.origen,
      destino: trip.destino,
      fecha_salida: trip.fecha_salida,
      hora_salida: trip.hora_salida,
      precio_usd: trip.precio_usd,
      puestos_disponibles: trip.puestos_disponibles,
      estado: 'completado',
      aire_acondicionado: trip.aire_acondicionado,
      acepta_equipaje_grande: trip.acepta_equipaje_grande,
      acepta_mascotas: trip.acepta_mascotas,
      musica_permitida: trip.musica_permitida,
    });
    if (onRefresh) {
      await onRefresh();
    }
    setFinishingTripId(null);
  };

  const openRatingModal = (
    res: Reserva,
    evaluadoId: string,
    evaluadoNombre: string,
    roleLabel: string,
    routeLabel: string,
  ) => {
    setRatingScore(5);
    setRatingComment('');
    setRatingNotice('');
    setRatingTarget({
      reservation: res,
      evaluadoId,
      evaluadoNombre,
      roleLabel,
      routeLabel,
    });
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingTarget) return;
    setRatingSubmitting(true);
    const result = await submitTripReview({
      reserva_id: ratingTarget.reservation.id,
      evaluador_id: currentUser.id,
      evaluado_id: ratingTarget.evaluadoId,
      puntuacion: ratingScore,
      comentario: ratingComment,
    });
    setReviews((prev) => [
      result.review,
      ...prev.filter(
        (r) =>
          !(
            r.reserva_id === result.review.reserva_id &&
            r.evaluador_id === result.review.evaluador_id
          ),
      ),
    ]);
    setRatingSubmitting(false);
    setRatingTarget(null);
    setRatingNotice(
      result.syncedToSupabase
        ? '¡Gracias! Tu calificación quedó publicada y actualizó el promedio del usuario.'
        : '¡Gracias! Tu calificación ha sido guardada en este dispositivo.',
    );
    if (onRefresh) {
      await onRefresh();
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatTrip || !draft.trim()) return;

    const check = inspectMessageForContactLeak(draft, isConfirmedForChat);
    if (!check.allowed) {
      setModerationWarning(check.reason ?? 'Mensaje bloqueado por moderación IA.');
      return;
    }

    setModerationWarning('');
    setSending(true);
    const receptorId =
      roleTab === 'conductor' && selectedDriverReservation
        ? selectedDriverReservation.pasajero_id
        : chatTrip.conductor_id || chatTrip.conductor.id;

    const {message: saved} = await sendTripMessage({
      viaje_id: chatTrip.id,
      reserva_id: activeReservation?.id,
      emisor: currentUser,
      receptor_id: receptorId,
      contenido: draft,
    });
    setMessages((prev) => [...prev, saved]);
    setDraft('');
    setSending(false);
  };

  const renderReservationDetailCard = (res: Reserva, viewerRole: 'pasajero' | 'conductor') => {
    const tripObj = res.viaje ?? availableTrips.find((t) => t.id === res.viaje_id);
    const paymentApproved = isPaymentApproved(res.estado_pago);
    const badge = getPaymentStatusBadge(res.estado_pago, res.estado);
    const counterpart = viewerRole === 'pasajero' ? tripObj?.conductor : res.pasajero;
    const counterpartLabel = viewerRole === 'pasajero' ? 'Conductor' : 'Pasajero';
    const counterpartName =
      counterpart?.nombre || (viewerRole === 'pasajero' ? 'Conductor RutasVE' : 'Pasajero RutasVE');
    const waDigits = paymentApproved ? formatWhatsAppVenezuela(counterpart?.telefono) : null;
    const routeLabel = tripObj
      ? `${tripObj.origen} → ${tripObj.destino}`
      : `Viaje #${res.viaje_id}`;
    const waHref = waDigits
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
          `Hola ${counterpartName.split(' ')[0]}, te contacto por nuestra reserva #${res.id} en RutasVE (${routeLabel}).`,
        )}`
      : null;

    const evaluadoId =
      viewerRole === 'pasajero'
        ? tripObj?.conductor_id || tripObj?.conductor?.id || ''
        : res.pasajero_id;
    const tripFinished = isTripFinished(tripObj);
    const canRate =
      tripFinished &&
      res.estado !== 'cancelada' &&
      Boolean(evaluadoId) &&
      evaluadoId !== currentUser.id;
    const existingReview = reviews.find(
      (r) => r.reserva_id === res.id && r.evaluador_id === currentUser.id,
    );

    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Detalles de la reserva #{res.id}
            </p>
            <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900 truncate">
              {routeLabel}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {tripObj?.fecha_salida} · {tripObj?.hora_salida} · {res.asientos}{' '}
              {res.asientos === 1 ? 'asiento' : 'asientos'}
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className={`text-xs font-semibold ${badge.className}`}>{badge.label}</span>
            <p className="mt-0.5 font-mono tabular-nums text-base font-bold text-[#0077B6]">
              ${res.monto_total_usd} USD
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-500">
              <User className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
              <span>{counterpartLabel}</span>
            </div>
            <p className="font-semibold text-sm text-slate-900 truncate">{counterpartName}</p>
            {viewerRole === 'pasajero' && tripObj?.vehiculo && (
              <p className="flex items-center gap-1 text-slate-600 truncate">
                <Car className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                {tripObj.vehiculo.marca} {tripObj.vehiculo.modelo} ({tripObj.vehiculo.color})
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-slate-500">
                <KeyRound className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                <span>PIN de abordaje</span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {res.metodo_pago} · Ref. {res.numero_referencia || '—'}
              </p>
            </div>
            <span className="font-mono tabular-nums text-2xl font-bold tracking-[0.2em] text-slate-900">
              {res.codigo_pin_abordaje}
            </span>
          </div>
        </div>

        {/* Post-payment WhatsApp Contact Gate */}
        {paymentApproved ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Pago aprobado — Contacto directo habilitado
              </p>
              {counterpart?.telefono ? (
                <p className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-800">
                  <Phone className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  {counterpart.telefono}
                </p>
              ) : (
                <p className="text-xs text-slate-600">
                  El {counterpartLabel.toLowerCase()} aún no registró un teléfono en su perfil.
                </p>
              )}
            </div>

            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#1EB958] whitespace-nowrap shrink-0"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Contactar por WhatsApp</span>
              </a>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <p className="leading-relaxed">
              Por seguridad y para evitar acuerdos fuera de la plataforma, el número de teléfono y el botón de WhatsApp permanecerán ocultos hasta que el pago sea aprobado.
            </p>
          </div>
        )}

        {/* Trip Rating Section when trip finished */}
        {canRate && (
          <div className="border-t border-slate-100 pt-3.5">
            {existingReview ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Tu calificación para {counterpartName}
                  </span>
                  <div className="inline-flex items-center gap-1 text-amber-500">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-3.5 w-3.5 ${
                          star <= existingReview.puntuacion
                            ? 'fill-amber-400 text-amber-500'
                            : 'text-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                    <span className="ml-1 font-mono text-xs font-bold text-slate-800 tabular-nums">
                      {existingReview.puntuacion}/5
                    </span>
                  </div>
                </div>
                {existingReview.comentario && (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    “{existingReview.comentario}”
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-[#0077B6]/20 bg-[#0077B6]/5 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-slate-900">
                    Viaje finalizado — Califica tu experiencia
                  </p>
                  <p className="text-xs text-slate-600">
                    Deja una reseña de 1 a 5 estrellas para {counterpartName}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openRatingModal(res, evaluadoId, counterpartName, counterpartLabel, routeLabel)
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0077B6] px-4 text-xs font-bold text-white transition-colors hover:bg-[#005B8C] whitespace-nowrap shrink-0"
                >
                  <Star className="h-4 w-4 fill-amber-300 text-amber-300" aria-hidden="true" />
                  <span>Calificar viaje</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Mis Viajes y Chat
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Consulta los detalles de tu reserva, tu PIN de abordaje y coordina en el chat protegido.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {/* Role segmented control */}
          <div className="inline-grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setRoleTab('pasajero')}
              className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                roleTab === 'pasajero'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mis Reservas ({reservations.length})
            </button>
            <button
              type="button"
              onClick={() => setRoleTab('conductor')}
              className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                roleTab === 'conductor'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Conductor ({driverReservations.length})
            </button>
          </div>

          {onRefresh && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Actualizar reservas"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
          )}
        </div>
      </div>

      {ratingNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
            {ratingNotice}
          </span>
          <button
            type="button"
            onClick={() => setRatingNotice('')}
            aria-label="Cerrar aviso"
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Reservations or Driver Trips + Passenger Bookings */}
        <div className="lg:col-span-5 space-y-3">
          {roleTab === 'pasajero' ? (
            reservations.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-900">
                  Aún no tienes reservas activas
                </p>
                <p className="text-xs text-slate-500">
                  Busca un viaje disponible y reserva tu asiento con Pago Móvil o Zelle para obtener tu PIN de abordaje.
                </p>
                <button
                  type="button"
                  onClick={onOpenSearch}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0077B6] px-5 text-xs font-semibold text-white hover:bg-[#005B8C]"
                >
                  Explorar viajes disponibles
                </button>
              </div>
            ) : (
              reservations.map((res) => {
                const isSelected = activeReservation?.id === res.id;
                const badge = getPaymentStatusBadge(res.estado_pago, res.estado);
                return (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => {
                      setActiveReservationId(res.id);
                      setActiveTripId(res.viaje_id);
                    }}
                    className={`w-full rounded-2xl border p-4 text-left transition-all ${
                      isSelected
                        ? 'border-[#0077B6] bg-white shadow-sm'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display text-base font-bold text-slate-900 truncate">
                          {res.viaje
                            ? `${res.viaje.origen} → ${res.viaje.destino}`
                            : 'Viaje reservado'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {res.viaje?.fecha_salida} · {res.viaje?.hora_salida} · {res.asientos}{' '}
                          {res.asientos === 1 ? 'asiento' : 'asientos'}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-bold text-[#0077B6] shrink-0">
                        ${res.monto_total_usd} USD
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5">
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <KeyRound className="h-4 w-4 text-[#0077B6]" aria-hidden="true" />
                        <span>PIN de abordaje</span>
                      </div>
                      <span className="font-mono tabular-nums text-lg font-bold tracking-[0.2em] text-slate-900">
                        {res.codigo_pin_abordaje}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
                      <span>
                        {res.metodo_pago} · Ref. {res.numero_referencia}
                      </span>
                      <span className={`font-semibold ${badge.className}`}>{badge.label}</span>
                    </div>
                  </button>
                );
              })
            )
          ) : publishedTrips.length === 0 && driverReservations.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                No has publicado viajes todavía
              </p>
              <p className="text-xs text-slate-500">
                Usa la pestaña Publicar para registrar tu vehículo y recibir reservas de pasajeros.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {publishedTrips.map((trip) => {
                const tripBookings = driverReservations.filter((r) => r.viaje_id === trip.id);
                return (
                  <div
                    key={trip.id}
                    className={`rounded-2xl border p-4 space-y-3 transition-all ${
                      chatTrip?.id === trip.id
                        ? 'border-[#0077B6] bg-white shadow-sm'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveTripId(trip.id)}
                      className="w-full text-left flex items-start justify-between gap-3"
                    >
                      <div>
                        <p className="font-display text-base font-bold text-slate-900">
                          {trip.origen} → {trip.destino}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {trip.fecha_salida} · {trip.hora_salida} · {trip.puestos_disponibles} puestos
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-bold text-[#0077B6] shrink-0">
                        ${trip.precio_usd} USD
                      </span>
                    </button>

                    {trip.estado !== 'cancelado' && (
                      <div className="border-t border-slate-100 pt-2.5 flex items-center justify-between gap-2">
                        {isTripFinished(trip) ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Viaje finalizado
                          </span>
                        ) : (
                          <>
                            <span className="text-xs text-slate-500">¿Ya llegaste a tu destino?</span>
                            <button
                              type="button"
                              onClick={() => void handleFinishTrip(trip)}
                              disabled={finishingTripId === trip.id}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                              <span>
                                {finishingTripId === trip.id ? 'Finalizando...' : 'Finalizar viaje'}
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {tripBookings.length === 0 ? (
                      <p className="border-t border-slate-100 pt-2.5 text-xs text-slate-400">
                        Sin reservas de pasajeros en esta ruta aún.
                      </p>
                    ) : (
                      <div className="border-t border-slate-100 pt-3 space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          Reservas recibidas ({tripBookings.length})
                        </p>
                        {tripBookings.map((res) => {
                          const badge = getPaymentStatusBadge(res.estado_pago, res.estado);
                          const isSelectedRes = activeReservation?.id === res.id;
                          return (
                            <button
                              key={res.id}
                              type="button"
                              onClick={() => {
                                setActiveReservationId(res.id);
                                setActiveTripId(res.viaje_id);
                              }}
                              className={`w-full rounded-xl border p-3 text-left transition-colors ${
                                isSelectedRes
                                  ? 'border-[#0077B6] bg-[#0077B6]/5'
                                  : 'border-slate-200 bg-slate-50/70 hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900 truncate">
                                  {res.pasajero?.nombre || 'Pasajero'} · {res.asientos}{' '}
                                  {res.asientos === 1 ? 'asiento' : 'asientos'}
                                </span>
                                <span className={`text-[11px] font-semibold shrink-0 ${badge.className}`}>
                                  {badge.label}
                                </span>
                              </div>
                              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                                <span>PIN: {res.codigo_pin_abordaje}</span>
                                <span>Ref. {res.numero_referencia || '—'}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Reservation Detail (with WhatsApp post-payment gate) + Protected AI-Monitored Chat */}
        <div className="lg:col-span-7 space-y-5">
          {activeReservation && renderReservationDetailCard(activeReservation, roleTab)}

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col min-h-[420px] max-h-[560px]">
            {/* Chat header */}
            <div className="border-b border-slate-100 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <MessageSquare className="h-5 w-5 text-[#0077B6] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-bold text-slate-900 truncate">
                    {chatTrip
                      ? `Chat del viaje: ${chatTrip.origen} → ${chatTrip.destino}`
                      : 'Chat interno protegido'}
                  </h2>
                  <p className="text-xs text-slate-500 truncate">
                    {chatTrip ? `Conductor: ${chatTrip.conductor.nombre}` : 'Selecciona un viaje'}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 shrink-0">
                <Lock className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                {isConfirmedForChat ? 'Pago aprobado' : 'Pre-reserva'}
              </span>
            </div>

            {/* Visual AI Monitoring Alert */}
            <div className="border-b border-amber-200/80 bg-amber-50/90 px-4 py-3 flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <p className="text-xs leading-relaxed text-amber-950">
                <strong>Mensajes monitoreados por IA:</strong> Por tu seguridad, el sistema bloquea automáticamente el envío de números de teléfono, WhatsApp o enlaces externos antes de que el pago sea aprobado.
              </p>
            </div>

            {/* Messages list */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#F7F8FA]">
              {messages.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Escribe un mensaje para coordinar horario, equipaje o punto de encuentro sin compartir datos de contacto.
                </div>
              ) : (
                messages.map((msg) => {
                  const isOwn = msg.emisor_id === currentUser.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                    >
                      <span className="mb-1 text-[11px] font-medium text-slate-500">
                        {isOwn ? 'Tú' : msg.emisor_nombre}
                      </span>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                          isOwn
                            ? 'bg-[#0077B6] text-white'
                            : 'bg-white border border-slate-200 text-slate-800'
                        }`}
                      >
                        {msg.contenido}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* AI Moderation warning feedback */}
            {moderationWarning && (
              <div className="border-t border-red-200 bg-red-50 px-4 py-2.5 flex items-start gap-2 text-xs font-medium text-red-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <span>{moderationWarning}</span>
              </div>
            )}

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="border-t border-slate-200 bg-white p-3 flex items-center gap-2"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (moderationWarning) setModerationWarning('');
                }}
                placeholder={
                  isConfirmedForChat
                    ? 'Escribe un mensaje de coordinación...'
                    : 'Consulta equipaje o parada (sin teléfonos)...'
                }
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0077B6] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                aria-label="Enviar mensaje"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0077B6] text-white transition-colors hover:bg-[#005B8C] disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Calificar viaje Modal */}
      {ratingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rating-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0077B6]">
                  {ratingTarget.routeLabel}
                </p>
                <h2
                  id="rating-modal-title"
                  className="mt-0.5 font-display text-xl font-bold text-slate-900"
                >
                  Calificar viaje
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Evalúa a {ratingTarget.evaluadoNombre} ({ratingTarget.roleLabel.toLowerCase()})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRatingTarget(null)}
                aria-label="Cerrar calificación"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-center space-y-2">
                <p className="text-xs font-semibold text-slate-600">
                  Selecciona de 1 a 5 estrellas
                </p>
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= ratingScore;
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingScore(star)}
                        aria-label={`${star} ${star === 1 ? 'estrella' : 'estrellas'}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
                      >
                        <Star
                          className={`h-8 w-8 transition-colors ${
                            active ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs font-bold text-slate-800">
                  {ratingScore}/5 · {RATING_LABELS[ratingScore]}
                </p>
              </div>

              <div>
                <label
                  htmlFor="review-comment"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Comentario sobre el viaje
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder="Cuéntanos sobre la puntualidad, comodidad del vehículo y cordialidad..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRatingTarget(null)}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={ratingSubmitting}
                  className="min-h-[44px] rounded-xl bg-[#0077B6] px-5 text-xs font-bold text-white transition-colors hover:bg-[#005B8C] disabled:opacity-60"
                >
                  {ratingSubmitting ? 'Guardando...' : 'Enviar calificación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
