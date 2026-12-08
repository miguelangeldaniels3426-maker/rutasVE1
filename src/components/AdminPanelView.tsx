import React, {useCallback, useEffect, useState} from 'react';
import {
  Car,
  Check,
  CreditCard,
  ExternalLink,
  Pencil,
  RefreshCw,
  Route,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  deleteTripInSupabase,
  fetchAdminReservas,
  fetchAdminUsuarios,
  fetchAdminVehiculos,
  fetchPaymentConfig,
  savePaymentConfig,
  updateReservaEstadoPago,
  updateUsuarioVerificacion,
  updateVehiculoVerificado,
} from '../lib/supabaseClient';
import type {
  AdminReservaRow,
  AdminUsuarioRow,
  AdminVehiculoRow,
  Viaje,
} from '../types/app';
import {EditTripModal} from './EditTripModal';

type AdminTab = 'pagos' | 'usuarios' | 'vehiculos' | 'viajes' | 'configuracion';

interface AdminPanelViewProps {
  trips: Viaje[];
  onRefreshTrips: () => Promise<void>;
  onTripUpdated: (updated: Viaje) => void;
  onTripDeleted: (tripId: string) => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  trips,
  onRefreshTrips,
  onTripUpdated,
  onTripDeleted,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('pagos');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const [reservas, setReservas] = useState<AdminReservaRow[]>([]);
  const [usuarios, setUsuarios] = useState<AdminUsuarioRow[]>([]);
  const [vehiculos, setVehiculos] = useState<AdminVehiculoRow[]>([]);
  const [editingTrip, setEditingTrip] = useState<Viaje | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{title: string; url: string} | null>(null);
  const [paymentForm, setPaymentForm] = useState({
    pm_banco: '',
    pm_telefono: '',
    pm_cedula: '',
    zelle_correo: '',
    zelle_titular: '',
    tasa_bs: '',
  });
  const [savingPaymentConfig, setSavingPaymentConfig] = useState(false);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    const [resR, resU, resV, resP] = await Promise.all([
      fetchAdminReservas(),
      fetchAdminUsuarios(),
      fetchAdminVehiculos(),
      fetchPaymentConfig(),
    ]);

    const errors = [resR.error, resU.error, resV.error].filter(Boolean);
    if (resP.error && !resP.error.includes('No se encontró')) {
      errors.push(resP.error);
    }
    if (errors.length > 0) {
      setErrorMsg(errors.join(' · '));
    }

    setReservas(resR.data);
    setUsuarios(resU.data);
    setVehiculos(resV.data);
    if (resP.data) {
      setPaymentForm({
        pm_banco: resP.data.pm_banco,
        pm_telefono: resP.data.pm_telefono,
        pm_cedula: resP.data.pm_cedula,
        zelle_correo: resP.data.zelle_correo,
        zelle_titular: resP.data.zelle_titular,
        tasa_bs: resP.data.tasa_bs > 0 ? String(resP.data.tasa_bs) : '',
      });
    }
    await onRefreshTrips();
    setLoading(false);
  }, [onRefreshTrips]);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  const handlePagoDecision = async (reservaId: number, estado: 'confirmado' | 'rechazado') => {
    setActionMsg('');
    const res = await updateReservaEstadoPago(reservaId, estado);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Error al actualizar estado de pago');
      return;
    }
    setReservas((prev) =>
      prev.map((r) => (r.id === reservaId ? {...r, estado_pago: estado} : r)),
    );
    setActionMsg(`Reserva #${reservaId} marcada como ${estado}.`);
    await onRefreshTrips();
  };

  const handleUsuarioDecision = async (userId: string, estado: 'verificado' | 'rechazado') => {
    setActionMsg('');
    const res = await updateUsuarioVerificacion(userId, estado);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Error al actualizar verificación del usuario');
      return;
    }
    setUsuarios((prev) =>
      prev.map((u) => (u.id === userId ? {...u, estado_verificacion: estado} : u)),
    );
    setActionMsg(`Usuario actualizado a ${estado}.`);
    await onRefreshTrips();
  };

  const handleToggleVehiculo = async (vehiculoId: number, nextState: boolean) => {
    setActionMsg('');
    const res = await updateVehiculoVerificado(vehiculoId, nextState);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Error al actualizar vehículo');
      return;
    }
    setVehiculos((prev) =>
      prev.map((v) => (v.id === vehiculoId ? {...v, verificado: nextState} : v)),
    );
    setActionMsg(
      `Vehículo #${vehiculoId} ${nextState ? 'verificado' : 'marcado como no verificado'}.`,
    );
  };

  const handleDeleteTrip = async (trip: Viaje) => {
    setActionMsg('');
    const res = await deleteTripInSupabase(trip.id);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Error al eliminar viaje');
      return;
    }
    onTripDeleted(trip.id);
    setActionMsg(`Ruta ${trip.origen} → ${trip.destino} (#${trip.id}) eliminada.`);
  };

  const handleSavePaymentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setActionMsg('');
    const parsedTasa = Number(paymentForm.tasa_bs);
    if (!Number.isFinite(parsedTasa) || parsedTasa <= 0) {
      setErrorMsg('Ingresa una Tasa Bs/$ válida mayor a 0.');
      return;
    }

    setSavingPaymentConfig(true);
    const res = await savePaymentConfig({
      pm_banco: paymentForm.pm_banco,
      pm_telefono: paymentForm.pm_telefono,
      pm_cedula: paymentForm.pm_cedula,
      zelle_correo: paymentForm.zelle_correo,
      zelle_titular: paymentForm.zelle_titular,
      tasa_bs: parsedTasa,
    });
    setSavingPaymentConfig(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? 'Error al guardar cuentas de pago.');
      return;
    }

    if (res.data) {
      setPaymentForm({
        pm_banco: res.data.pm_banco,
        pm_telefono: res.data.pm_telefono,
        pm_cedula: res.data.pm_cedula,
        zelle_correo: res.data.zelle_correo,
        zelle_titular: res.data.zelle_titular,
        tasa_bs: res.data.tasa_bs > 0 ? String(res.data.tasa_bs) : '',
      });
    }
    setActionMsg('Cuentas de pago y tasa del día guardadas correctamente en configuracion_pagos.');
  };

  const tabs: {id: AdminTab; label: string; count: number | null; icon: React.ElementType}[] = [
    {id: 'pagos', label: 'Pagos y Reservas', count: reservas.length, icon: CreditCard},
    {id: 'usuarios', label: 'Verificación de Usuarios', count: usuarios.length, icon: UserCheck},
    {id: 'vehiculos', label: 'Vehículos', count: vehiculos.length, icon: Car},
    {id: 'viajes', label: 'Moderación de Viajes', count: trips.length, icon: Route},
    {id: 'configuracion', label: 'Configuración de Cuentas de Pago', count: null, icon: Settings},
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Panel Administrador
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Control operativo de pagos, identidad de usuarios, flota vehicular, moderación de rutas y cuentas de cobro.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAllAdminData}
          disabled={loading}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 self-start whitespace-nowrap"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Actualizar datos</span>
        </button>
      </div>

      {/* Admin Internal Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-2xl bg-slate-200/70 p-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4 text-[#0077B6]" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span className="font-mono tabular-nums text-[11px] text-slate-500">
                  ({tab.count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      {actionMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {actionMsg}
        </div>
      )}

      {/* TAB 1: PAGOS Y RESERVAS */}
      {activeTab === 'pagos' && (
        <section className="space-y-3">
          {reservas.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No hay reservas registradas en Supabase todavía.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reservas.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono tabular-nums text-sm font-bold text-slate-900">
                        Reserva #{r.id} · Viaje #{r.viaje_id}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        {r.cantidad_asientos}{' '}
                        {r.cantidad_asientos === 1 ? 'asiento' : 'asientos'} · Comisión:{' '}
                        <span className="font-mono font-semibold text-slate-800">
                          ${Number(r.monto_comision_usd ?? 0).toFixed(2)} USD
                        </span>
                      </p>
                    </div>

                    <span
                      className={`text-xs font-semibold ${
                        r.estado_pago === 'confirmado'
                          ? 'text-emerald-700'
                          : r.estado_pago === 'rechazado'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {r.estado_pago || 'pendiente'}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-slate-600 border-t border-slate-100 pt-3">
                    <p>
                      Referencia:{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {r.referencia_pago || 'Sin referencia'}
                      </span>
                    </p>
                    {r.codigo_pin_abordaje && (
                      <p>
                        PIN de abordaje:{' '}
                        <span className="font-mono font-bold text-[#0077B6]">
                          {r.codigo_pin_abordaje}
                        </span>
                      </p>
                    )}
                  </div>

                  {r.comprobante_pago_url ? (
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxImage({
                            title: `Comprobante Reserva #${r.id}`,
                            url: r.comprobante_pago_url!,
                          })
                        }
                        className="shrink-0 overflow-hidden rounded-lg border border-slate-200"
                      >
                        <img
                          src={r.comprobante_pago_url}
                          alt={`Comprobante de reserva ${r.id}`}
                          referrerPolicy="no-referrer"
                          className="h-14 w-14 object-cover"
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-800">
                          Comprobante adjunto
                        </p>
                        <a
                          href={r.comprobante_pago_url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#0077B6] hover:underline"
                        >
                          <span>Abrir enlace</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Sin comprobante de imagen adjunto</p>
                  )}

                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handlePagoDecision(r.id, 'confirmado')}
                      disabled={r.estado_pago === 'confirmado'}
                      className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePagoDecision(r.id, 'rechazado')}
                      disabled={r.estado_pago === 'rechazado'}
                      className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      <X className="h-4 w-4" />
                      Rechazar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: VERIFICACIÓN DE USUARIOS */}
      {activeTab === 'usuarios' && (
        <section className="space-y-3">
          {usuarios.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No hay usuarios registrados todavía.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {usuarios.map((u) => (
                <div
                  key={u.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-base font-bold text-slate-900 truncate">
                        {u.nombre}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                        {u.cedula || 'Sin cédula'} · {u.telefono || 'Sin teléfono'}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {u.es_conductor ? 'Rol: Conductor' : 'Rol: Pasajero'}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        u.estado_verificacion === 'verificado'
                          ? 'text-emerald-700'
                          : u.estado_verificacion === 'rechazado'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {u.estado_verificacion || 'pendiente'}
                    </span>
                  </div>

                  {/* Previews of foto_cedula & foto_selfie */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                      <p className="text-[11px] font-medium text-slate-500 mb-1.5">Foto cédula</p>
                      {u.foto_cedula ? (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              title: `Cédula — ${u.nombre}`,
                              url: u.foto_cedula!,
                            })
                          }
                          className="block w-full overflow-hidden rounded-lg"
                        >
                          <img
                            src={u.foto_cedula}
                            alt={`Cédula de ${u.nombre}`}
                            referrerPolicy="no-referrer"
                            className="h-24 w-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="flex h-24 items-center justify-center text-[11px] text-slate-400">
                          Sin foto
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                      <p className="text-[11px] font-medium text-slate-500 mb-1.5">Foto selfie</p>
                      {u.foto_selfie ? (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              title: `Selfie — ${u.nombre}`,
                              url: u.foto_selfie!,
                            })
                          }
                          className="block w-full overflow-hidden rounded-lg"
                        >
                          <img
                            src={u.foto_selfie}
                            alt={`Selfie de ${u.nombre}`}
                            referrerPolicy="no-referrer"
                            className="h-24 w-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="flex h-24 items-center justify-center text-[11px] text-slate-400">
                          Sin foto
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleUsuarioDecision(u.id, 'verificado')}
                      disabled={u.estado_verificacion === 'verificado'}
                      className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Aprobar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUsuarioDecision(u.id, 'rechazado')}
                      disabled={u.estado_verificacion === 'rechazado'}
                      className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      <X className="h-4 w-4" />
                      Rechazar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: VEHÍCULOS */}
      {activeTab === 'vehiculos' && (
        <section className="space-y-3">
          {vehiculos.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No hay vehículos registrados en Supabase todavía.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {vehiculos.map((v) => {
                const isVerified = Boolean(v.verificado);
                return (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display text-base font-bold text-slate-900 truncate">
                          {v.marca || ''} {v.modelo || 'Vehículo'} {v.anio ? `(${v.anio})` : ''}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Color: {v.color || 'No indicado'} · Placa:{' '}
                          <span className="font-mono font-semibold text-slate-900">
                            {v.placa || 'Sin placa'}
                          </span>
                        </p>
                      </div>

                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          isVerified ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {isVerified ? 'Verificado' : 'Sin verificar'}
                      </span>
                    </div>

                    {v.foto_certificado_registro ? (
                      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              title: `Certificado Registro — ${v.placa}`,
                              url: v.foto_certificado_registro!,
                            })
                          }
                          className="shrink-0 overflow-hidden rounded-lg border border-slate-200"
                        >
                          <img
                            src={v.foto_certificado_registro}
                            alt={`Certificado de registro ${v.placa}`}
                            referrerPolicy="no-referrer"
                            className="h-14 w-14 object-cover"
                          />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-800">
                            Certificado de registro
                          </p>
                          <a
                            href={v.foto_certificado_registro}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#0077B6] hover:underline"
                          >
                            <span>Ver documento</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">
                        Sin foto de certificado de registro adjunta
                      </p>
                    )}

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-xs font-medium text-slate-600">
                        Estado de verificación vehicular
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isVerified}
                        onClick={() => handleToggleVehiculo(v.id, !isVerified)}
                        className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors ${
                          isVerified
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200'
                        }`}
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>{isVerified ? 'Verificado (true)' : 'Marcar verificado'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: MODERACIÓN DE VIAJES */}
      {activeTab === 'viajes' && (
        <section className="space-y-3">
          {trips.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No hay viajes activos en la tabla viajes.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {trips.map((trip) => (
                <div
                  key={trip.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-base font-bold text-slate-900 truncate">
                        {trip.origen} → {trip.destino}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                        ID #{trip.id} · {trip.fecha_salida} · {trip.hora_salida}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        Conductor: <strong className="text-slate-900">{trip.conductor.nombre}</strong>{' '}
                        · {trip.vehiculo.marca} {trip.vehiculo.modelo}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-base font-bold text-[#0077B6]">
                        ${trip.precio_usd} USD
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {trip.puestos_disponibles} puestos
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => setEditingTrip(trip)}
                      className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTrip(trip)}
                      className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar ruta
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 5: CONFIGURACIÓN DE CUENTAS DE PAGO */}
      {activeTab === 'configuracion' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Configuración de Cuentas de Pago
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Edita los datos de Pago Móvil y Zelle que verán los pasajeros al reservar un asiento (tabla configuracion_pagos, id = 1).
            </p>
          </div>

          <form onSubmit={handleSavePaymentConfig} className="space-y-6">
            {/* Tasa del día en Bolívares */}
            <div className="rounded-2xl border border-[#0077B6]/20 bg-[#0077B6]/5 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label
                    htmlFor="cfg-tasa-bs"
                    className="block font-display text-sm font-bold text-slate-900"
                  >
                    Tasa del día en Bolívares (tasa_bs)
                  </label>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Tasa Bs/$ usada para calcular automáticamente el monto en Bolívares al pagar con Pago Móvil.
                  </p>
                </div>
                <div className="w-full sm:w-52 shrink-0">
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3.5 text-xs font-semibold text-slate-500">
                      Bs.
                    </span>
                    <input
                      id="cfg-tasa-bs"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={paymentForm.tasa_bs}
                      onChange={(e) =>
                        setPaymentForm((prev) => ({...prev, tasa_bs: e.target.value}))
                      }
                      placeholder="Ej: 48.50"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pl-10 pr-12 font-mono tabular-nums text-sm font-semibold text-slate-900 focus:border-[#0077B6] focus:outline-none"
                    />
                    <span className="pointer-events-none absolute right-3.5 text-xs font-medium text-slate-400">
                      / USD
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Pago Móvil */}
              <div className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Cuenta Pago Móvil
                </h3>

                <div>
                  <label
                    htmlFor="cfg-pm-banco"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Banco (pm_banco)
                  </label>
                  <input
                    id="cfg-pm-banco"
                    type="text"
                    required
                    value={paymentForm.pm_banco}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({...prev, pm_banco: e.target.value}))
                    }
                    placeholder="Ej: Banesco (0134)"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#0077B6] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cfg-pm-telefono"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Teléfono (pm_telefono)
                  </label>
                  <input
                    id="cfg-pm-telefono"
                    type="text"
                    required
                    value={paymentForm.pm_telefono}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({...prev, pm_telefono: e.target.value}))
                    }
                    placeholder="Ej: 0414-0000000"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-[#0077B6] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cfg-pm-cedula"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Cédula / RIF (pm_cedula)
                  </label>
                  <input
                    id="cfg-pm-cedula"
                    type="text"
                    required
                    value={paymentForm.pm_cedula}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({...prev, pm_cedula: e.target.value}))
                    }
                    placeholder="Ej: V-20.000.000 o J-50000000-0"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
              </div>

              {/* Zelle */}
              <div className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Cuenta Zelle
                </h3>

                <div>
                  <label
                    htmlFor="cfg-zelle-correo"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Correo Zelle (zelle_correo)
                  </label>
                  <input
                    id="cfg-zelle-correo"
                    type="email"
                    required
                    value={paymentForm.zelle_correo}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({...prev, zelle_correo: e.target.value}))
                    }
                    placeholder="pagos@ejemplo.com"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-[#0077B6] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cfg-zelle-titular"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Titular de la cuenta (zelle_titular)
                  </label>
                  <input
                    id="cfg-zelle-titular"
                    type="text"
                    required
                    value={paymentForm.zelle_titular}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({...prev, zelle_titular: e.target.value}))
                    }
                    placeholder="Nombre del titular o empresa"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingPaymentConfig}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0077B6] px-6 text-sm font-semibold text-white hover:bg-[#005B8C] disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{savingPaymentConfig ? 'Guardando...' : 'Guardar Cambios'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {editingTrip && (
        <EditTripModal
          viaje={editingTrip}
          onClose={() => setEditingTrip(null)}
          onSaved={(updated) => {
            onTripUpdated(updated);
            setEditingTrip(null);
            setActionMsg(`Viaje #${updated.id} actualizado.`);
          }}
        />
      )}

      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <p className="font-display text-sm font-bold text-slate-900">
                {lightboxImage.title}
              </p>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar imagen"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-slate-100 p-4 flex justify-center">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.title}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
