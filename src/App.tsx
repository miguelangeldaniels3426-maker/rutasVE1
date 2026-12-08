import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ArrowLeftRight,
  Calendar,
  Compass,
  Database,
  PlusCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  User,
  Users,
} from 'lucide-react';
import {AdminPanelView} from './components/AdminPanelView';
import {CityAutocomplete} from './components/CityAutocomplete';
import {EditTripModal} from './components/EditTripModal';
import {MyTripsView} from './components/MyTripsView';
import {OfflineIndicator} from './components/OfflineIndicator';
import {ProfileView} from './components/ProfileView';
import {PublishTripView} from './components/PublishTripView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {TripCard} from './components/TripCard';
import {TripDetailSheet} from './components/TripDetailSheet';
import {PREVIEW_TRIPS} from './data/previewTrips';
import {
  clearLocalSessionData,
  createBlankUserProfile,
  deleteTripInSupabase,
  fetchDriverTripReservations,
  fetchMyReservations,
  fetchTripsFromSupabase,
  getLocalUserProfile,
  isAdminEmail,
  loadUserProfileFromSupabase,
  seedInitialTripsInSupabase,
  supabase,
} from './lib/supabaseClient';
import type {DataSourceStatus, Reserva, Usuario, Viaje} from './types/app';

type ActiveTab = 'buscar' | 'publicar' | 'mis-viajes' | 'perfil' | 'admin';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('buscar');
  const [currentUser, setCurrentUser] = useState<Usuario>(() => getLocalUserProfile());
  const [authenticatedEmail, setAuthenticatedEmail] = useState<string | null>(null);

  // Search filters
  const [origen, setOrigen] = useState('');
  const [destino, setDestino] = useState('');
  const [fecha, setFecha] = useState('');
  const [asientos, setAsientos] = useState(1);
  const [quickFilter, setQuickFilter] = useState<'todos' | 'verificados' | 'hoy'>('todos');

  // Data state
  const [trips, setTrips] = useState<Viaje[]>([]);
  const [reservations, setReservations] = useState<Reserva[]>([]);
  const [driverReservations, setDriverReservations] = useState<Reserva[]>([]);
  const [dataSource, setDataSource] = useState<DataSourceStatus>('supabase');
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedFeedback, setSeedFeedback] = useState('');
  const [seedRequiresAuth, setSeedRequiresAuth] = useState(false);
  const [showDemoFallback, setShowDemoFallback] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState<Viaje | null>(null);
  const [editingTrip, setEditingTrip] = useState<Viaje | null>(null);

  const isAuthenticated = Boolean(authenticatedEmail);
  const isAdmin = isAdminEmail(authenticatedEmail);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({data: {session}}) => {
      if (!active) return;
      if (session?.user) {
        setAuthenticatedEmail(session.user.email ?? null);
        const profile = await loadUserProfileFromSupabase(session.user);
        if (active) {
          setCurrentUser(profile);
        }
      } else {
        setAuthenticatedEmail(null);
        clearLocalSessionData();
        setCurrentUser(createBlankUserProfile());
      }
    });

    const {
      data: {subscription},
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!active) return;
      if (session?.user) {
        setAuthenticatedEmail(session.user.email ?? null);
        const profile = await loadUserProfileFromSupabase(session.user);
        if (active) {
          setCurrentUser(profile);
        }
      } else {
        setAuthenticatedEmail(null);
        clearLocalSessionData();
        setCurrentUser(createBlankUserProfile());
        setReservations([]);
        setDriverReservations([]);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isAdmin && activeTab === 'admin') {
      setActiveTab('buscar');
    }
  }, [isAdmin, activeTab]);

  const loadData = useCallback(async () => {
    setLoadingTrips(true);
    const [tripsRes, bookingsRes, driverBookingsRes] = await Promise.all([
      fetchTripsFromSupabase(),
      fetchMyReservations(currentUser.id),
      fetchDriverTripReservations(currentUser.id),
    ]);
    setTrips(tripsRes.trips);
    setDataSource(tripsRes.source);
    setReservations(bookingsRes);
    setDriverReservations(driverBookingsRes);
    setLoadingTrips(false);
  }, [currentUser.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const today = new Date().toISOString().slice(0, 10);

  const displayPool = useMemo(() => {
    if (trips.length > 0) return trips;
    return showDemoFallback ? PREVIEW_TRIPS : [];
  }, [trips, showDemoFallback]);

  const filteredTrips = useMemo(() => {
    return displayPool.filter((t) => {
      if (origen.trim() && !t.origen.toLowerCase().includes(origen.trim().toLowerCase())) {
        return false;
      }
      if (destino.trim() && !t.destino.toLowerCase().includes(destino.trim().toLowerCase())) {
        return false;
      }
      if (fecha && t.fecha_salida !== fecha) {
        return false;
      }
      if (t.puestos_disponibles < asientos) {
        return false;
      }
      if (quickFilter === 'verificados' && t.conductor.estado_verificacion !== 'verificado') {
        return false;
      }
      if (quickFilter === 'hoy' && t.fecha_salida !== today) {
        return false;
      }
      return true;
    });
  }, [displayPool, origen, destino, fecha, asientos, quickFilter, today]);

  const publishedByMe = useMemo(
    () => (currentUser.id ? displayPool.filter((t) => t.conductor_id === currentUser.id) : []),
    [displayPool, currentUser.id],
  );

  const handleSwapCities = () => {
    setOrigen(destino);
    setDestino(origen);
  };

  const handleSeedSupabase = async () => {
    if (!isAdmin) return;
    setSeeding(true);
    setSeedFeedback('');
    setSeedRequiresAuth(false);
    const res = await seedInitialTripsInSupabase(currentUser);
    setSeeding(false);
    if (res.ok) {
      setSeedFeedback(`Se cargaron ${res.count} viajes reales en tu base de datos Supabase.`);
      await loadData();
    } else {
      setSeedRequiresAuth(Boolean(res.requiresAuth));
      setSeedFeedback(
        res.requiresAuth
          ? res.errorMessage || 'Inicia sesión en Perfil primero.'
          : `No se pudo insertar en Supabase (${res.errorMessage}).`,
      );
    }
  };

  const handleBookingSuccess = (reserva: Reserva) => {
    setReservations((prev) => [reserva, ...prev]);
    setTrips((prev) =>
      prev.map((t) =>
        t.id === reserva.viaje_id
          ? {...t, puestos_disponibles: Math.max(0, t.puestos_disponibles - reserva.asientos)}
          : t,
      ),
    );
  };

  const handleTripPublished = (newTrip: Viaje) => {
    setTrips((prev) => [newTrip, ...prev]);
  };

  const handleTripUpdated = (updated: Viaje) => {
    setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleDeleteTrip = async (trip: Viaje) => {
    const res = await deleteTripInSupabase(trip.id);
    if (res.ok) {
      setTrips((prev) => prev.filter((t) => t.id !== trip.id));
    }
  };

  const mobileNavItems = [
    {id: 'buscar' as const, label: 'Buscar', icon: Search},
    {id: 'publicar' as const, label: 'Publicar', icon: PlusCircle},
    {id: 'mis-viajes' as const, label: 'Mis Viajes', icon: Ticket},
    {id: 'perfil' as const, label: 'Perfil', icon: User},
    ...(isAdmin ? [{id: 'admin' as const, label: 'Panel Admin', icon: ShieldAlert}] : []),
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-12 md:h-16 max-w-6xl items-center justify-between gap-4 md:gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('buscar')}
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0077B6] text-white">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              Rutas<span className="text-[#0077B6]">VE</span>
            </span>
          </button>

          {/* Zone 2: Desktop single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActiveTab('buscar')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                activeTab === 'buscar' ? 'text-[#0077B6] font-semibold' : ''
              }`}
            >
              Buscar Viajes
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('publicar')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                activeTab === 'publicar' ? 'text-[#0077B6] font-semibold' : ''
              }`}
            >
              Publicar Viaje
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mis-viajes')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                activeTab === 'mis-viajes' ? 'text-[#0077B6] font-semibold' : ''
              }`}
            >
              Mis Viajes
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('perfil')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                activeTab === 'perfil' ? 'text-[#0077B6] font-semibold' : ''
              }`}
            >
              Mi Perfil
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                  activeTab === 'admin' ? 'text-[#0077B6] font-semibold' : ''
                }`}
              >
                Panel Admin
              </button>
            )}
          </nav>

          {/* Zone 3: Primary action / PWA install */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setActiveTab('publicar')}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Publicar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 pt-5 pb-24 md:pb-12">
        {activeTab === 'buscar' && (
          <div className="space-y-6">
            {/* Hero Banner */}
            <section className="relative overflow-hidden rounded-3xl bg-slate-900">
              <img
                src="/src/assets/images/hero_venezuela_highway_1796399064943.jpg"
                alt="Autopista interurbana de Venezuela al atardecer"
                referrerPolicy="no-referrer"
                className="h-56 sm:h-64 w-full object-cover object-center opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent" />
              <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-8">
                <p className="text-xs font-semibold text-amber-300">
                  Venezuela · Conductores verificados · Pago Móvil y Zelle
                </p>
                <h1 className="mt-1.5 max-w-2xl font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white [text-wrap:balance]">
                  Viaja cómodo entre ciudades compartiendo el camino
                </h1>
              </div>
            </section>

            {/* Search Card */}
            <section
              aria-label="Buscador de viajes"
              className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-4 flex items-end gap-2">
                  <CityAutocomplete
                    id="search-origen"
                    label="Origen"
                    placeholder="¿De dónde sales?"
                    value={origen}
                    onChange={setOrigen}
                  />
                  <button
                    type="button"
                    onClick={handleSwapCities}
                    aria-label="Intercambiar origen y destino"
                    className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#0077B6]"
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="md:col-span-3">
                  <CityAutocomplete
                    id="search-destino"
                    label="Destino"
                    placeholder="¿A dónde vas?"
                    value={destino}
                    onChange={setDestino}
                  />
                </div>

                <div className="md:col-span-3">
                  <label htmlFor="search-fecha" className="block text-xs font-medium text-slate-500 mb-1">
                    Fecha
                  </label>
                  <div className="relative flex items-center">
                    <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-[#0077B6]" />
                    <input
                      id="search-fecha"
                      type="date"
                      value={fecha}
                      onChange={(e) => setFecha(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-sm font-medium text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="search-asientos" className="block text-xs font-medium text-slate-500 mb-1">
                    Asientos
                  </label>
                  <div className="relative flex items-center">
                    <Users className="pointer-events-none absolute left-3 h-4 w-4 text-[#0077B6]" />
                    <select
                      id="search-asientos"
                      value={asientos}
                      onChange={(e) => setAsientos(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 font-mono text-sm font-semibold text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                    >
                      {[1, 2, 3, 4].map((num) => (
                        <option key={num} value={num}>
                          {num} {num === 1 ? 'asiento' : 'asientos'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Popular Venezuelan routes shortcuts */}
              <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                <span className="text-xs font-medium text-slate-500 mr-1">Rutas frecuentes:</span>
                {[
                  ['Puerto Ordaz', 'Caracas'],
                  ['Caracas', 'Valencia'],
                  ['Ciudad Bolívar', 'Puerto La Cruz'],
                  ['El Tigre', 'Puerto Ordaz'],
                ].map(([o, d]) => (
                  <button
                    key={`${o}-${d}`}
                    type="button"
                    onClick={() => {
                      setOrigen(o);
                      setDestino(d);
                    }}
                    className="min-h-[34px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:border-[#0077B6]/50 hover:bg-white hover:text-[#0077B6] whitespace-nowrap"
                  >
                    {o} → {d}
                  </button>
                ))}
                {(origen || destino || fecha) && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrigen('');
                      setDestino('');
                      setFecha('');
                      setAsientos(1);
                    }}
                    className="ml-auto min-h-[34px] px-2 text-xs font-semibold text-[#0077B6] hover:underline whitespace-nowrap"
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            </section>

            {/* Results Header + Filter Tabs */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Viajes disponibles ({filteredTrips.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    {dataSource === 'supabase'
                      ? trips.length > 0
                        ? 'Conectado en vivo con tu tabla viajes en Supabase.'
                        : 'Conectado a Supabase · Tabla viajes sin registros aún.'
                      : 'Modo de vista previa local.'}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 self-start">
                  {(
                    [
                      ['todos', 'Todos'],
                      ['verificados', 'Solo Verificados'],
                      ['hoy', 'Salen Hoy'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setQuickFilter(key)}
                      className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                        quickFilter === key
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingTrips ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                    />
                  ))}
                </div>
              ) : displayPool.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center space-y-4">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0077B6]/10 text-[#0077B6]">
                    <Database className="h-6 w-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      Conexión con Supabase activa — Sin viajes publicados todavía
                    </h3>
                    <p className="text-sm text-slate-600 max-w-lg mx-auto">
                      Tu tabla <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">viajes</code> responde correctamente y está vacía. Publica el primer viaje o explora rutas de demostración.
                    </p>
                  </div>

                  {isAdmin && seedFeedback && (
                    <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-700 space-y-2">
                      <p>{seedFeedback}</p>
                      {seedRequiresAuth && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('perfil')}
                          className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          Ir a Perfil para iniciar sesión
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap justify-center gap-3 pt-1">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={handleSeedSupabase}
                        disabled={seeding}
                        className="min-h-[44px] rounded-xl bg-[#0077B6] px-5 text-xs font-semibold text-white hover:bg-[#005B8C] disabled:opacity-60"
                      >
                        {seeding ? 'Insertando en Supabase...' : 'Cargar 5 rutas en Supabase'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveTab('publicar')}
                      className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Publicar mi viaje
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDemoFallback(true)}
                      className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      Ver rutas de demostración
                    </button>
                  </div>
                </div>
              ) : filteredTrips.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
                  <p className="font-display text-base font-bold text-slate-900">
                    No encontramos viajes para esa ruta
                  </p>
                  <p className="text-sm text-slate-500 max-w-md mx-auto">
                    Prueba limpiando la fecha o cambiando la ciudad de destino. También puedes publicar tu propio viaje si vas manejando.
                  </p>
                  <div className="pt-2 flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setOrigen('');
                        setDestino('');
                        setFecha('');
                      }}
                      className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Ver todos los viajes
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('publicar')}
                      className="min-h-[44px] rounded-xl bg-[#0077B6] px-4 text-xs font-semibold text-white hover:bg-[#005B8C]"
                    >
                      Publicar viaje
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredTrips.map((viaje) => {
                    const canManage =
                      isAdmin || (isAuthenticated && viaje.conductor_id === currentUser.id);
                    return (
                      <TripCard
                        key={viaje.id}
                        viaje={viaje}
                        onSelect={(v) => setSelectedTrip(v)}
                        canManage={canManage}
                        onEdit={(v) => setEditingTrip(v)}
                        onDelete={handleDeleteTrip}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'publicar' && (
          <PublishTripView
            currentUser={currentUser}
            onTripPublished={handleTripPublished}
            onGoToSearch={() => setActiveTab('buscar')}
          />
        )}

        {activeTab === 'mis-viajes' && (
          <MyTripsView
            currentUser={currentUser}
            reservations={reservations}
            driverReservations={driverReservations}
            publishedTrips={publishedByMe}
            availableTrips={displayPool}
            onOpenSearch={() => setActiveTab('buscar')}
            onRefresh={loadData}
          />
        )}

        {activeTab === 'perfil' && (
          <ProfileView
            currentUser={currentUser}
            onProfileUpdated={setCurrentUser}
            supabaseStatus={dataSource}
            onRefreshData={loadData}
          />
        )}

        {activeTab === 'admin' && isAdmin && (
          <AdminPanelView
            trips={trips}
            onRefreshTrips={loadData}
            onTripUpdated={handleTripUpdated}
            onTripDeleted={(tripId) => setTrips((prev) => prev.filter((t) => t.id !== tripId))}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation Bar (60px height) */}
      <nav
        aria-label="Navegación principal"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe"
      >
        <div
          className={`grid h-[60px] items-center ${
            isAdmin ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive ? 'text-[#0077B6]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 2} aria-hidden="true" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Desktop quiet footer */}
      <footer className="hidden md:block border-t border-slate-200/80 bg-white py-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 text-xs text-slate-500">
          <span>RutasVE · Movilidad compartida interurbana en Venezuela</span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Viajes verificados con PIN de abordaje y chat protegido
          </span>
        </div>
      </footer>

      {/* Trip Detail Sheet with Leaflet Map + Payment Modal */}
      {selectedTrip && (
        <TripDetailSheet
          viaje={selectedTrip}
          currentUser={currentUser}
          requestedSeats={asientos}
          onClose={() => setSelectedTrip(null)}
          onGoToMyTrips={() => {
            setSelectedTrip(null);
            setActiveTab('mis-viajes');
          }}
          onBookingSuccess={handleBookingSuccess}
        />
      )}

      {/* Edit Trip Modal for owners and Admin */}
      {editingTrip && (
        <EditTripModal
          viaje={editingTrip}
          onClose={() => setEditingTrip(null)}
          onSaved={(updated) => {
            handleTripUpdated(updated);
            setEditingTrip(null);
          }}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
