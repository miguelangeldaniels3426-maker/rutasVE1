import {createClient} from '@supabase/supabase-js';
import {PREVIEW_TRIPS} from '../data/previewTrips';
import {findCityByName} from '../data/venezuelaCities';
import type {
  AdminReservaRow,
  AdminUsuarioRow,
  AdminVehiculoRow,
  ConfiguracionPagos,
  DataSourceStatus,
  Mensaje,
  PaymentMethod,
  Resena,
  Reserva,
  Usuario,
  Vehiculo,
  Viaje,
} from '../types/app';

export const ADMIN_EMAIL = 'miguelangeldaniels3426@gmail.com';

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

export const SUPABASE_URL = 'https://iuqzafftwnkxcicypevh.supabase.co';
export const SUPABASE_REST_URL = `${SUPABASE_URL}/rest/v1/`;
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_AtL1FKUQELWEV0BhRwgfBQ_uCQ33bsO';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

const STORAGE_KEYS = {
  TRIPS: 'rutasve_local_trips_v2',
  BOOKINGS: 'rutasve_local_bookings_v2',
  MESSAGES: 'rutasve_local_messages_v2',
  VEHICLES: 'rutasve_local_vehicles_v2',
  PROFILE: 'rutasve_local_profile_v2',
  REVIEWS: 'rutasve_local_reviews_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function splitIsoTimestamp(isoVal: unknown): {fecha: string; hora: string} {
  const raw = typeof isoVal === 'string' && isoVal ? isoVal : new Date().toISOString();
  const dateObj = new Date(raw);
  if (Number.isNaN(dateObj.getTime())) {
    return {
      fecha: raw.slice(0, 10) || new Date().toISOString().slice(0, 10),
      hora: raw.slice(11, 16) || '06:00',
    };
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const fecha = `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
  const hora = `${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
  return {fecha, hora};
}

function normalizeTripRow(row: Record<string, unknown>): Viaje {
  const driverObj = (row.conductor ?? row.usuarios ?? {}) as Record<string, unknown>;
  const vehicleObj = (row.vehiculo ?? row.vehiculos ?? {}) as Record<string, unknown>;
  const {fecha, hora} = splitIsoTimestamp(row.salida_en ?? row.fecha_salida ?? row.creado_en);

  return {
    id: String(row.id ?? crypto.randomUUID()),
    conductor_id: String(row.conductor_id ?? driverObj.id ?? ''),
    vehiculo_id: row.vehiculo_id ? String(row.vehiculo_id) : undefined,
    origen: String(row.origen_nombre ?? row.origen ?? 'Puerto Ordaz'),
    destino: String(row.destino_nombre ?? row.destino ?? 'Caracas'),
    fecha_salida: row.fecha_salida ? String(row.fecha_salida) : fecha,
    hora_salida: row.hora_salida ? String(row.hora_salida).slice(0, 5) : hora,
    precio_usd: Number(row.precio_por_asiento_usd ?? row.precio_usd ?? 25),
    puestos_disponibles: Number(row.asientos_disponibles ?? row.puestos_disponibles ?? 3),
    aire_acondicionado:
      row.aire_acondicionado !== undefined && row.aire_acondicionado !== null
        ? Boolean(row.aire_acondicionado)
        : Boolean(vehicleObj.aire_acondicionado ?? true),
    acepta_equipaje_grande: Boolean(row.acepta_equipaje_grande ?? false),
    acepta_mascotas: Boolean(row.acepta_mascotas ?? false),
    musica_permitida:
      row.musica_permitida !== undefined && row.musica_permitida !== null
        ? Boolean(row.musica_permitida)
        : false,
    estado: row.estado ? String(row.estado) : 'programado',
    conductor: {
      id: String(driverObj.id ?? row.conductor_id ?? ''),
      nombre: String(driverObj.nombre ?? 'Conductor RutasVE'),
      foto_url: driverObj.foto_perfil
        ? String(driverObj.foto_perfil)
        : '/src/assets/images/avatar_driver_carlos_1796399065438.jpg',
      estado_verificacion:
        driverObj.estado_verificacion === 'verificado'
          ? 'verificado'
          : driverObj.estado_verificacion === 'rechazado'
            ? 'rechazado'
            : driverObj.estado_verificacion === 'pendiente'
              ? 'pendiente'
              : 'sin_verificar',
      calificacion: Number(driverObj.calificacion_promedio ?? driverObj.calificacion ?? 5.0),
      telefono: driverObj.telefono ? String(driverObj.telefono) : undefined,
      es_conductor:
        typeof driverObj.es_conductor === 'boolean' ? driverObj.es_conductor : undefined,
    },
    vehiculo: {
      id: String(vehicleObj.id ?? row.vehiculo_id ?? ''),
      usuario_id: String(vehicleObj.conductor_id ?? row.conductor_id ?? ''),
      marca: String(vehicleObj.marca ?? ''),
      modelo: String(vehicleObj.modelo ?? 'Sedán Interurbano'),
      color: String(vehicleObj.color ?? 'Gris'),
      placa: String(vehicleObj.placa ?? ''),
      anio: vehicleObj.anio ? Number(vehicleObj.anio) : undefined,
      capacidad: Number(row.asientos_totales ?? 4),
      aire_acondicionado:
        row.aire_acondicionado !== undefined && row.aire_acondicionado !== null
          ? Boolean(row.aire_acondicionado)
          : true,
      foto_certificado_registro: vehicleObj.foto_certificado_registro
        ? String(vehicleObj.foto_certificado_registro)
        : undefined,
      verificado: typeof vehicleObj.verificado === 'boolean' ? vehicleObj.verificado : undefined,
    },
  };
}

export function createBlankUserProfile(overrides: Partial<Usuario> = {}): Usuario {
  return {
    id: '',
    nombre: '',
    email: '',
    telefono: '',
    cedula: '',
    foto_url: '',
    foto_cedula_url: '',
    foto_verificacion_url: '',
    estado_verificacion: 'sin_verificar',
    calificacion: 5.0,
    es_conductor: false,
    ...overrides,
  };
}

export function clearLocalSessionData(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.PROFILE);
    localStorage.removeItem(STORAGE_KEYS.BOOKINGS);
    localStorage.removeItem(STORAGE_KEYS.MESSAGES);
    localStorage.removeItem(STORAGE_KEYS.VEHICLES);
    localStorage.removeItem(STORAGE_KEYS.TRIPS);
  } catch {
    // Ignore storage removal errors
  }
}

export function getLocalUserProfile(): Usuario {
  const existing = readStorage<Usuario | null>(STORAGE_KEYS.PROFILE, null);
  if (
    existing &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(existing.id) &&
    existing.email !== 'pasajero@rutasve.app'
  ) {
    return existing;
  }
  if (existing && existing.email === 'pasajero@rutasve.app') {
    clearLocalSessionData();
  }
  return createBlankUserProfile();
}

export async function getAuthenticatedAuthUser() {
  try {
    const {
      data: {user},
    } = await supabase.auth.getUser();
    return user ?? null;
  } catch {
    return null;
  }
}

export async function loadUserProfileFromSupabase(authUser: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}): Promise<Usuario> {
  const existing = readStorage<Usuario | null>(STORAGE_KEYS.PROFILE, null);
  if (existing && existing.id && existing.id !== authUser.id) {
    clearLocalSessionData();
  }

  const metaName =
    typeof authUser.user_metadata?.nombre === 'string' ? authUser.user_metadata.nombre.trim() : '';
  const metaTelefono =
    typeof authUser.user_metadata?.telefono === 'string'
      ? authUser.user_metadata.telefono.trim()
      : '';
  const metaCedula =
    typeof authUser.user_metadata?.cedula === 'string' ? authUser.user_metadata.cedula.trim() : '';

  try {
    const {data, error} = await supabase
      .from('usuarios')
      .select(
        'id, nombre, telefono, cedula, estado_verificacion, foto_perfil, foto_cedula, foto_selfie, calificacion_promedio, es_conductor',
      )
      .eq('id', authUser.id)
      .maybeSingle();

    if (!error && data) {
      const row = data as Record<string, unknown>;
      const statusRaw = row.estado_verificacion;
      const estadoVerificacion =
        statusRaw === 'verificado' ||
        statusRaw === 'pendiente' ||
        statusRaw === 'rechazado' ||
        statusRaw === 'sin_verificar'
          ? statusRaw
          : 'sin_verificar';

      const hydrated: Usuario = {
        id: authUser.id,
        nombre: row.nombre ? String(row.nombre) : metaName,
        email: authUser.email ?? '',
        telefono: row.telefono ? String(row.telefono) : metaTelefono,
        cedula: row.cedula ? String(row.cedula) : metaCedula,
        foto_url: row.foto_perfil ? String(row.foto_perfil) : '',
        foto_cedula_url: row.foto_cedula ? String(row.foto_cedula) : '',
        foto_verificacion_url: row.foto_selfie ? String(row.foto_selfie) : '',
        estado_verificacion: estadoVerificacion,
        calificacion:
          row.calificacion_promedio !== null && row.calificacion_promedio !== undefined
            ? Number(row.calificacion_promedio)
            : 5.0,
        es_conductor: typeof row.es_conductor === 'boolean' ? row.es_conductor : false,
      };
      writeStorage(STORAGE_KEYS.PROFILE, hydrated);
      return hydrated;
    }
  } catch {
    // Fallback to clean profile derived exclusively from current authUser
  }

  const freshProfile = createBlankUserProfile({
    id: authUser.id,
    email: authUser.email ?? '',
    nombre: metaName,
    telefono: metaTelefono,
    cedula: metaCedula,
  });
  writeStorage(STORAGE_KEYS.PROFILE, freshProfile);
  return freshProfile;
}

export async function ensureUserRecordInSupabase(
  usuario: Usuario,
): Promise<{ok: boolean; userId?: string; error?: string}> {
  try {
    const authUser = await getAuthenticatedAuthUser();
    if (!authUser) {
      return {
        ok: false,
        error: 'Inicia sesión en Mi Perfil para guardar tus datos.',
      };
    }

    const metaNombre =
      typeof authUser.user_metadata?.nombre === 'string' ? authUser.user_metadata.nombre.trim() : '';
    const metaTelefono =
      typeof authUser.user_metadata?.telefono === 'string'
        ? authUser.user_metadata.telefono.trim()
        : '';
    const metaCedula =
      typeof authUser.user_metadata?.cedula === 'string' ? authUser.user_metadata.cedula.trim() : '';

    const {error} = await supabase.from('usuarios').upsert(
      {
        id: authUser.id,
        nombre:
          usuario.nombre.trim() ||
          metaNombre ||
          authUser.email?.split('@')[0] ||
          'Usuario RutasVE',
        telefono: usuario.telefono?.trim() || metaTelefono || null,
        cedula: usuario.cedula?.trim() || metaCedula || null,
        estado_verificacion: usuario.estado_verificacion || 'sin_verificar',
        foto_perfil: usuario.foto_url || null,
        foto_cedula: usuario.foto_cedula_url || null,
        foto_selfie: usuario.foto_verificacion_url || null,
        calificacion_promedio: usuario.calificacion ?? 5.0,
      },
      {onConflict: 'id'},
    );
    if (error) return {ok: false, error: error.message};
    return {ok: true, userId: authUser.id};
  } catch (err) {
    return {ok: false, error: err instanceof Error ? err.message : 'Error de red'};
  }
}

async function applyLiveRatingsToTrips(trips: Viaje[]): Promise<Viaje[]> {
  try {
    const ratingsMap = await fetchRatingsAverageMap();
    if (ratingsMap.size === 0) return trips;
    return trips.map((trip) => {
      const stats = ratingsMap.get(trip.conductor_id);
      if (!stats) return trip;
      return {
        ...trip,
        conductor: {
          ...trip.conductor,
          calificacion: stats.average,
        },
      };
    });
  } catch {
    return trips;
  }
}

export async function fetchTripsFromSupabase(): Promise<{
  trips: Viaje[];
  source: DataSourceStatus;
  errorMessage?: string;
}> {
  try {
    const {data, error} = await supabase
      .from('viajes')
      .select('*, conductor:usuarios(*), vehiculo:vehiculos(*)')
      .order('salida_en', {ascending: true});

    if (!error && Array.isArray(data)) {
      const normalized = data.map((item) => normalizeTripRow(item as Record<string, unknown>));
      return {
        trips: await applyLiveRatingsToTrips(normalized),
        source: 'supabase',
      };
    }

    // Retry flat select + manual hydration if FK relationships aren't named
    if (error && error.code !== '42501') {
      const flat = await supabase
        .from('viajes')
        .select('*')
        .order('salida_en', {ascending: true});

      if (!flat.error && Array.isArray(flat.data)) {
        const [{data: usersData}, {data: vehsData}] = await Promise.all([
          supabase.from('usuarios').select('*'),
          supabase.from('vehiculos').select('*'),
        ]);
        const usersMap = new Map(
          (usersData ?? []).map((u) => [String((u as Record<string, unknown>).id), u]),
        );
        const vehsMap = new Map(
          (vehsData ?? []).map((v) => [String((v as Record<string, unknown>).id), v]),
        );

        const normalized = flat.data.map((row) => {
          const r = row as Record<string, unknown>;
          return normalizeTripRow({
            ...r,
            conductor: usersMap.get(String(r.conductor_id)) ?? {},
            vehiculo: vehsMap.get(String(r.vehiculo_id)) ?? {},
          });
        });

        return {trips: await applyLiveRatingsToTrips(normalized), source: 'supabase'};
      }
    }

    const isPermDenied = error?.code === '42501' || error?.message?.includes('permission denied');
    const localTrips = readStorage<Viaje[]>(STORAGE_KEYS.TRIPS, []);
    return {
      trips: await applyLiveRatingsToTrips([...localTrips, ...PREVIEW_TRIPS]),
      source: isPermDenied ? 'permission_denied' : 'preview',
      errorMessage: error?.message,
    };
  } catch (err) {
    const localTrips = readStorage<Viaje[]>(STORAGE_KEYS.TRIPS, []);
    return {
      trips: await applyLiveRatingsToTrips([...localTrips, ...PREVIEW_TRIPS]),
      source: 'preview',
      errorMessage: err instanceof Error ? err.message : 'Sin conexión a Supabase',
    };
  }
}

export async function seedInitialTripsInSupabase(currentUser?: Usuario): Promise<{
  ok: boolean;
  count: number;
  requiresAuth?: boolean;
  errorMessage?: string;
}> {
  try {
    const authUser = await getAuthenticatedAuthUser();
    if (!authUser) {
      return {
        ok: false,
        count: 0,
        requiresAuth: true,
        errorMessage:
          'Inicia sesión primero en Perfil con tu cuenta de Supabase para crear tu registro en usuarios y asociar las 5 rutas iniciales.',
      };
    }

    const realConductorId = authUser.id;
    const nombreConductor =
      currentUser?.nombre ||
      (typeof authUser.user_metadata?.nombre === 'string'
        ? authUser.user_metadata.nombre
        : '') ||
      authUser.email?.split('@')[0] ||
      'Conductor RutasVE';

    const {error: uErr} = await supabase.from('usuarios').upsert(
      {
        id: realConductorId,
        nombre: nombreConductor,
        telefono: currentUser?.telefono?.trim() || null,
        cedula: currentUser?.cedula?.trim() || null,
        estado_verificacion: 'verificado',
        foto_perfil:
          currentUser?.foto_url || '/src/assets/images/avatar_driver_carlos_1796399065438.jpg',
        calificacion_promedio: currentUser?.calificacion ?? 4.9,
      },
      {onConflict: 'id'},
    );

    if (uErr) {
      return {ok: false, count: 0, errorMessage: `usuarios: ${uErr.message}`};
    }

    const vehicleSpecs = [
      {
        marca: 'Toyota',
        modelo: 'Corolla',
        color: 'Plata Metálico',
        placa: 'AD482KM',
        anio: 2021,
      },
      {
        marca: 'Hyundai',
        modelo: 'Tucson',
        color: 'Blanco Perla',
        placa: 'AE910TG',
        anio: 2022,
      },
      {
        marca: 'Chevrolet',
        modelo: 'Cruze',
        color: 'Gris Grafito',
        placa: 'AB319LP',
        anio: 2019,
      },
    ];

    const seedVehicles = vehicleSpecs.map((spec) => ({
      conductor_id: realConductorId,
      ...spec,
    }));

    const {data: insertedVehs, error: vErr} = await supabase
      .from('vehiculos')
      .insert(seedVehicles)
      .select('id');

    if (vErr || !insertedVehs || insertedVehs.length < 3) {
      return {
        ok: false,
        count: 0,
        errorMessage: `vehiculos: ${vErr?.message ?? 'No se pudieron crear los vehículos'}`,
      };
    }

    const vehIds = insertedVehs.map((v) => Number((v as Record<string, unknown>).id));

    const todayStr = new Date().toISOString().slice(0, 10);
    const tomorrowStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    const makeTripPayload = (
      vehiculo_id: number,
      origen: string,
      destino: string,
      fecha: string,
      hora: string,
      asientos: number,
      precio: number,
    ) => {
      const oCity = findCityByName(origen);
      const dCity = findCityByName(destino);
      return {
        conductor_id: realConductorId,
        vehiculo_id,
        origen_nombre: origen,
        destino_nombre: destino,
        origen_coords: oCity ? `SRID=4326;POINT(${oCity.lng} ${oCity.lat})` : null,
        destino_coords: dCity ? `SRID=4326;POINT(${dCity.lng} ${dCity.lat})` : null,
        salida_en: new Date(`${fecha}T${hora}:00`).toISOString(),
        asientos_totales: 4,
        asientos_disponibles: asientos,
        precio_por_asiento_usd: precio,
        acepta_mascotas: false,
        estado: 'programado',
      };
    };

    const seedTrips = [
      makeTripPayload(vehIds[0], 'Puerto Ordaz', 'Caracas', todayStr, '05:30', 3, 35),
      makeTripPayload(vehIds[1], 'Caracas', 'Valencia', todayStr, '08:15', 2, 15),
      makeTripPayload(vehIds[2], 'Ciudad Bolívar', 'Puerto La Cruz', todayStr, '06:45', 3, 22),
      makeTripPayload(vehIds[0], 'Maracay', 'Barquisimeto', tomorrowStr, '07:30', 4, 18),
      makeTripPayload(vehIds[1], 'El Tigre', 'Puerto Ordaz', todayStr, '14:30', 2, 14),
    ];

    const {error: tErr} = await supabase.from('viajes').insert(seedTrips);
    if (tErr) {
      return {ok: false, count: 0, errorMessage: `viajes: ${tErr.message}`};
    }

    return {ok: true, count: seedTrips.length};
  } catch (err) {
    return {
      ok: false,
      count: 0,
      errorMessage: err instanceof Error ? err.message : 'Error al insertar rutas',
    };
  }
}

export async function publishVehicleAndTrip(params: {
  usuario: Usuario;
  vehiculo: {
    marca: string;
    modelo: string;
    color: string;
    placa: string;
    anio: number;
    capacidad: number;
  };
  viaje: {
    origen: string;
    destino: string;
    fecha_salida: string;
    hora_salida: string;
    precio_usd: number;
    puestos_disponibles: number;
    punto_encuentro: string;
    notas: string;
    aire_acondicionado: boolean;
    acepta_equipaje_grande: boolean;
    acepta_mascotas: boolean;
    musica_permitida: boolean;
  };
}): Promise<{trip: Viaje; syncedToSupabase: boolean; note?: string}> {
  const vehicleId = crypto.randomUUID();
  const tripId = crypto.randomUUID();

  const newVehicle: Vehiculo = {
    id: vehicleId,
    usuario_id: params.usuario.id,
    ...params.vehiculo,
    aire_acondicionado: params.viaje.aire_acondicionado,
  };

  const newTrip: Viaje = {
    id: tripId,
    conductor_id: params.usuario.id,
    vehiculo_id: vehicleId,
    ...params.viaje,
    estado: 'programado',
    conductor: params.usuario,
    vehiculo: newVehicle,
  };

  let synced = false;
  let note: string | undefined;

  try {
    const userEnsure = await ensureUserRecordInSupabase(params.usuario);
    if (!userEnsure.ok || !userEnsure.userId) {
      note = userEnsure.error;
    } else {
      const realConductorId = userEnsure.userId;
      newVehicle.usuario_id = realConductorId;
      newTrip.conductor_id = realConductorId;

      const {data: vehData, error: vehErr} = await supabase
        .from('vehiculos')
        .insert({
          conductor_id: realConductorId,
          marca: params.vehiculo.marca,
          modelo: params.vehiculo.modelo,
          color: params.vehiculo.color,
          placa: params.vehiculo.placa,
          anio: params.vehiculo.anio,
        })
        .select('id')
        .single();

      if (!vehErr && vehData) {
        const actualVehicleId = Number((vehData as Record<string, unknown>).id);
        newVehicle.id = String(actualVehicleId);
        newTrip.vehiculo_id = String(actualVehicleId);

        const oCity = findCityByName(params.viaje.origen);
        const dCity = findCityByName(params.viaje.destino);
        const salidaIso = new Date(
          `${params.viaje.fecha_salida}T${params.viaje.hora_salida}:00`,
        ).toISOString();

        const basePayload = {
          conductor_id: realConductorId,
          vehiculo_id: actualVehicleId,
          origen_nombre: params.viaje.origen,
          destino_nombre: params.viaje.destino,
          origen_coords: oCity ? `SRID=4326;POINT(${oCity.lng} ${oCity.lat})` : null,
          destino_coords: dCity ? `SRID=4326;POINT(${dCity.lng} ${dCity.lat})` : null,
          salida_en: salidaIso,
          asientos_totales: params.vehiculo.capacidad,
          asientos_disponibles: params.viaje.puestos_disponibles,
          precio_por_asiento_usd: params.viaje.precio_usd,
          acepta_mascotas: params.viaje.acepta_mascotas,
          estado: 'programado',
        };

        let {data: tripData, error: tripErr} = await supabase
          .from('viajes')
          .insert({
            ...basePayload,
            aire_acondicionado: params.viaje.aire_acondicionado,
            acepta_equipaje_grande: params.viaje.acepta_equipaje_grande,
            musica_permitida: params.viaje.musica_permitida,
          })
          .select('id')
          .single();

        if (
          tripErr &&
          (tripErr.code === '42703' ||
            tripErr.code === 'PGRST204' ||
            tripErr.message.includes('column'))
        ) {
          const fallback = await supabase
            .from('viajes')
            .insert(basePayload)
            .select('id')
            .single();
          tripData = fallback.data;
          tripErr = fallback.error;
        }

        if (!tripErr && tripData) {
          synced = true;
          newTrip.id = String((tripData as Record<string, unknown>).id ?? tripId);
        } else if (tripErr) {
          note = tripErr.message;
        }
      } else if (vehErr) {
        note = vehErr.message;
      }
    }
  } catch (err) {
    note = err instanceof Error ? err.message : 'Error de red';
  }

  const existingVehicles = readStorage<Vehiculo[]>(STORAGE_KEYS.VEHICLES, []);
  writeStorage(STORAGE_KEYS.VEHICLES, [newVehicle, ...existingVehicles]);

  const existingTrips = readStorage<Viaje[]>(STORAGE_KEYS.TRIPS, []);
  writeStorage(STORAGE_KEYS.TRIPS, [newTrip, ...existingTrips]);

  return {trip: newTrip, syncedToSupabase: synced, note};
}

export function generateBoardingPin(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

export function isPaymentApproved(estadoPago?: string | null): boolean {
  const val = (estadoPago ?? '').trim().toLowerCase();
  return ['confirmado', 'aprobado', 'pagado', 'verificado'].includes(val);
}

export function normalizeReservationStatus(
  estadoPago?: string | null,
): 'confirmada' | 'pendiente' | 'cancelada' {
  const val = (estadoPago ?? '').trim().toLowerCase();
  if (isPaymentApproved(val)) return 'confirmada';
  if (val === 'rechazado' || val === 'cancelada' || val === 'cancelado') return 'cancelada';
  return 'pendiente';
}

export function formatWhatsAppVenezuela(phone?: string | null): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0058')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0')) {
    digits = `58${digits.slice(1)}`;
  } else if (!digits.startsWith('58')) {
    digits = `58${digits}`;
  }
  return digits.length >= 10 ? digits : null;
}

export async function createReservation(params: {
  viaje: Viaje;
  pasajero: Usuario;
  asientos: number;
  metodo_pago: PaymentMethod;
  numero_referencia: string;
}): Promise<{reserva: Reserva; syncedToSupabase: boolean; note?: string}> {
  const pin = generateBoardingPin();
  const reservaId = crypto.randomUUID();
  const totalUsd = Number((params.viaje.precio_usd * params.asientos).toFixed(2));
  const combinedRef = `${params.metodo_pago}: ${params.numero_referencia.trim()}`;

  const newReserva: Reserva = {
    id: reservaId,
    viaje_id: params.viaje.id,
    pasajero_id: params.pasajero.id,
    pasajero: params.pasajero,
    asientos: params.asientos,
    metodo_pago: params.metodo_pago,
    numero_referencia: params.numero_referencia.trim(),
    codigo_pin_abordaje: pin,
    estado: 'pendiente',
    estado_pago: 'pendiente',
    monto_total_usd: totalUsd,
    created_at: new Date().toISOString(),
    viaje: params.viaje,
  };

  let synced = false;
  let note: string | undefined;
  let effectivePassengerId = params.pasajero.id;

  try {
    const userEnsure = await ensureUserRecordInSupabase(params.pasajero);
    if (!userEnsure.ok || !userEnsure.userId) {
      note = userEnsure.error;
    } else {
      effectivePassengerId = userEnsure.userId;
      newReserva.pasajero_id = effectivePassengerId;

      const isNumericTrip = /^\d+$/.test(params.viaje.id);
      if (isNumericTrip) {
        const numericTripId = Number(params.viaje.id);
        const {data, error} = await supabase
          .from('reservas')
          .insert({
            viaje_id: numericTripId,
            pasajero_id: effectivePassengerId,
            cantidad_asientos: params.asientos,
            referencia_pago: combinedRef,
            codigo_pin_abordaje: pin,
            estado_pago: 'pendiente',
            abordado: false,
          })
          .select('id')
          .single();

        if (!error && data) {
          synced = true;
          newReserva.id = String((data as Record<string, unknown>).id ?? reservaId);

          const updatedSeats = Math.max(0, params.viaje.puestos_disponibles - params.asientos);
          await supabase
            .from('viajes')
            .update({asientos_disponibles: updatedSeats})
            .eq('id', numericTripId);
        } else if (error) {
          note = error.message;
        }
      }
    }
  } catch (err) {
    note = err instanceof Error ? err.message : 'Error de red';
  }

  const existingBookings = readStorage<Reserva[]>(STORAGE_KEYS.BOOKINGS, []);
  writeStorage(STORAGE_KEYS.BOOKINGS, [newReserva, ...existingBookings]);

  const firstName = params.pasajero.nombre.trim().split(' ')[0] || 'pasajero';
  const welcomeText = `¡Hola ${firstName}! Tu reserva para ${params.viaje.origen} → ${params.viaje.destino} está confirmada. Salida a las ${params.viaje.hora_salida}.`;
  try {
    if (synced && /^\d+$/.test(params.viaje.id) && params.viaje.conductor_id) {
      await supabase.from('mensajes').insert({
        viaje_id: Number(params.viaje.id),
        emisor_id: params.viaje.conductor_id,
        receptor_id: effectivePassengerId,
        contenido: welcomeText,
      });
    }
  } catch {
    // Saved locally as fallback
  }

  const existingMsgs = readStorage<Mensaje[]>(STORAGE_KEYS.MESSAGES, []);
  const welcomeMsg: Mensaje = {
    id: crypto.randomUUID(),
    viaje_id: params.viaje.id,
    reserva_id: newReserva.id,
    emisor_id: params.viaje.conductor_id || params.viaje.conductor.id,
    receptor_id: effectivePassengerId,
    emisor_nombre: params.viaje.conductor.nombre,
    contenido: welcomeText,
    created_at: new Date().toISOString(),
  };
  writeStorage(STORAGE_KEYS.MESSAGES, [...existingMsgs, welcomeMsg]);

  return {reserva: newReserva, syncedToSupabase: synced, note};
}

export async function fetchMyReservations(userId: string): Promise<Reserva[]> {
  const localBookings = readStorage<Reserva[]>(STORAGE_KEYS.BOOKINGS, []);
  try {
    const authUser = await getAuthenticatedAuthUser();
    const targetId = authUser?.id || userId;
    if (!targetId || !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(targetId)) {
      return localBookings;
    }

    const {data, error} = await supabase
      .from('reservas')
      .select('*, viaje:viajes(*, conductor:usuarios(*), vehiculo:vehiculos(*))')
      .eq('pasajero_id', targetId)
      .order('creado_en', {ascending: false});

    let rows: Record<string, unknown>[] = [];
    if (!error && Array.isArray(data)) {
      rows = data as Record<string, unknown>[];
    } else if (error) {
      const flat = await supabase
        .from('reservas')
        .select('*')
        .eq('pasajero_id', targetId)
        .order('creado_en', {ascending: false});

      if (!flat.error && Array.isArray(flat.data) && flat.data.length > 0) {
        const tripIds = Array.from(
          new Set(flat.data.map((r) => Number((r as Record<string, unknown>).viaje_id)).filter(Boolean)),
        );
        const [{data: tripsData}, {data: usersData}, {data: vehsData}] = await Promise.all([
          tripIds.length > 0
            ? supabase.from('viajes').select('*').in('id', tripIds)
            : Promise.resolve({data: []}),
          supabase.from('usuarios').select('*'),
          supabase.from('vehiculos').select('*'),
        ]);
        const usersMap = new Map(
          (usersData ?? []).map((u) => [String((u as Record<string, unknown>).id), u]),
        );
        const vehsMap = new Map(
          (vehsData ?? []).map((v) => [String((v as Record<string, unknown>).id), v]),
        );
        const tripsMap = new Map(
          (tripsData ?? []).map((t) => {
            const tr = t as Record<string, unknown>;
            return [
              String(tr.id),
              {
                ...tr,
                conductor: usersMap.get(String(tr.conductor_id)) ?? {},
                vehiculo: vehsMap.get(String(tr.vehiculo_id)) ?? {},
              },
            ];
          }),
        );

        rows = flat.data.map((row) => {
          const r = row as Record<string, unknown>;
          return {
            ...r,
            viaje: tripsMap.get(String(r.viaje_id)),
          };
        });
      }
    }

    if (rows.length > 0) {
      const remoteBookings: Reserva[] = rows.map((r) => {
        const rawRef = String(r.referencia_pago ?? '');
        const metodo: PaymentMethod = rawRef.toLowerCase().includes('zelle') ? 'Zelle' : 'Pago Móvil';
        const cleanRef = rawRef.replace(/^(Pago Móvil|Zelle):\s*/i, '');
        const viajeObj = r.viaje ? normalizeTripRow(r.viaje as Record<string, unknown>) : undefined;
        const seats = Number(r.cantidad_asientos ?? 1);
        const estadoPago = r.estado_pago ? String(r.estado_pago) : 'pendiente';

        return {
          id: String(r.id),
          viaje_id: String(r.viaje_id),
          pasajero_id: String(r.pasajero_id),
          asientos: seats,
          metodo_pago: metodo,
          numero_referencia: cleanRef,
          codigo_pin_abordaje: String(r.codigo_pin_abordaje ?? '0000'),
          estado: normalizeReservationStatus(estadoPago),
          estado_pago: estadoPago,
          monto_comision_usd:
            r.monto_comision_usd !== null && r.monto_comision_usd !== undefined
              ? Number(r.monto_comision_usd)
              : undefined,
          comprobante_pago_url: r.comprobante_pago_url
            ? String(r.comprobante_pago_url)
            : undefined,
          monto_total_usd: viajeObj ? Number((viajeObj.precio_usd * seats).toFixed(2)) : 0,
          created_at: String(r.creado_en ?? new Date().toISOString()),
          viaje: viajeObj,
        };
      });

      return [
        ...remoteBookings,
        ...localBookings.filter((lb) => !remoteBookings.some((rb) => rb.id === lb.id)),
      ];
    }
  } catch {
    // Fallback to local
  }
  return localBookings;
}

function normalizeUsuarioRow(row: Record<string, unknown>): Usuario {
  const statusRaw = row.estado_verificacion;
  const estadoVerificacion =
    statusRaw === 'verificado' ||
    statusRaw === 'pendiente' ||
    statusRaw === 'rechazado' ||
    statusRaw === 'sin_verificar'
      ? statusRaw
      : 'sin_verificar';

  return {
    id: String(row.id ?? ''),
    nombre: String(row.nombre ?? 'Pasajero RutasVE'),
    telefono: row.telefono ? String(row.telefono) : undefined,
    foto_url: row.foto_perfil ? String(row.foto_perfil) : undefined,
    estado_verificacion: estadoVerificacion,
    calificacion:
      row.calificacion_promedio !== null && row.calificacion_promedio !== undefined
        ? Number(row.calificacion_promedio)
        : 5.0,
    es_conductor: typeof row.es_conductor === 'boolean' ? row.es_conductor : undefined,
  };
}

export async function fetchDriverTripReservations(driverId: string): Promise<Reserva[]> {
  try {
    const authUser = await getAuthenticatedAuthUser();
    const targetId = authUser?.id || driverId;
    if (!targetId || !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(targetId)) {
      return [];
    }

    const {data: driverTripsData, error: tripsErr} = await supabase
      .from('viajes')
      .select('*')
      .eq('conductor_id', targetId);

    if (tripsErr || !Array.isArray(driverTripsData) || driverTripsData.length === 0) {
      return [];
    }

    const tripIds = driverTripsData
      .map((t) => Number((t as Record<string, unknown>).id))
      .filter((id) => Number.isFinite(id) && id > 0);

    if (tripIds.length === 0) {
      return [];
    }

    const {data: reservasData, error: resErr} = await supabase
      .from('reservas')
      .select('*')
      .in('viaje_id', tripIds)
      .order('creado_en', {ascending: false});

    if (resErr || !Array.isArray(reservasData) || reservasData.length === 0) {
      return [];
    }

    const passengerIds = Array.from(
      new Set(reservasData.map((r) => String((r as Record<string, unknown>).pasajero_id)).filter(Boolean)),
    );
    const vehicleIds = Array.from(
      new Set(driverTripsData.map((t) => Number((t as Record<string, unknown>).vehiculo_id)).filter(Boolean)),
    );

    const [{data: usersData}, {data: vehsData}] = await Promise.all([
      supabase.from('usuarios').select('*').in('id', [targetId, ...passengerIds]),
      vehicleIds.length > 0
        ? supabase.from('vehiculos').select('*').in('id', vehicleIds)
        : Promise.resolve({data: []}),
    ]);

    const usersMap = new Map(
      (usersData ?? []).map((u) => [String((u as Record<string, unknown>).id), u as Record<string, unknown>]),
    );
    const vehsMap = new Map(
      (vehsData ?? []).map((v) => [String((v as Record<string, unknown>).id), v as Record<string, unknown>]),
    );

    const tripsMap = new Map<string, Viaje>();
    for (const rawTrip of driverTripsData) {
      const t = rawTrip as Record<string, unknown>;
      const normalized = normalizeTripRow({
        ...t,
        conductor: usersMap.get(String(t.conductor_id)) ?? {},
        vehiculo: vehsMap.get(String(t.vehiculo_id)) ?? {},
      });
      tripsMap.set(normalized.id, normalized);
    }

    return reservasData.map((row) => {
      const r = row as Record<string, unknown>;
      const rawRef = String(r.referencia_pago ?? '');
      const metodo: PaymentMethod = rawRef.toLowerCase().includes('zelle') ? 'Zelle' : 'Pago Móvil';
      const cleanRef = rawRef.replace(/^(Pago Móvil|Zelle):\s*/i, '');
      const viajeObj = tripsMap.get(String(r.viaje_id));
      const pasajeroRow = usersMap.get(String(r.pasajero_id));
      const seats = Number(r.cantidad_asientos ?? 1);
      const estadoPago = r.estado_pago ? String(r.estado_pago) : 'pendiente';

      return {
        id: String(r.id),
        viaje_id: String(r.viaje_id),
        pasajero_id: String(r.pasajero_id),
        pasajero: pasajeroRow ? normalizeUsuarioRow(pasajeroRow) : undefined,
        asientos: seats,
        metodo_pago: metodo,
        numero_referencia: cleanRef,
        codigo_pin_abordaje: String(r.codigo_pin_abordaje ?? '0000'),
        estado: normalizeReservationStatus(estadoPago),
        estado_pago: estadoPago,
        monto_comision_usd:
          r.monto_comision_usd !== null && r.monto_comision_usd !== undefined
            ? Number(r.monto_comision_usd)
            : undefined,
        comprobante_pago_url: r.comprobante_pago_url
          ? String(r.comprobante_pago_url)
          : undefined,
        monto_total_usd: viajeObj ? Number((viajeObj.precio_usd * seats).toFixed(2)) : 0,
        created_at: String(r.creado_en ?? new Date().toISOString()),
        viaje: viajeObj,
      };
    });
  } catch {
    return [];
  }
}

export async function fetchMessagesForTrip(viajeId: string): Promise<Mensaje[]> {
  const local = readStorage<Mensaje[]>(STORAGE_KEYS.MESSAGES, []).filter(
    (m) => m.viaje_id === viajeId,
  );
  if (!/^\d+$/.test(viajeId)) {
    return local;
  }
  try {
    const numericTripId = Number(viajeId);
    const {data, error} = await supabase
      .from('mensajes')
      .select('*, emisor:usuarios!mensajes_emisor_id_fkey(nombre)')
      .eq('viaje_id', numericTripId)
      .order('creado_en', {ascending: true});

    if (!error && Array.isArray(data) && data.length > 0) {
      const remote = data.map((row) => {
        const m = row as Record<string, unknown>;
        const emisorObj = (m.emisor ?? {}) as Record<string, unknown>;
        return {
          id: String(m.id ?? crypto.randomUUID()),
          viaje_id: String(m.viaje_id ?? viajeId),
          emisor_id: String(m.emisor_id ?? ''),
          receptor_id: m.receptor_id ? String(m.receptor_id) : undefined,
          emisor_nombre: String(emisorObj.nombre ?? 'Participante'),
          contenido: String(m.contenido ?? ''),
          created_at: String(m.creado_en ?? new Date().toISOString()),
        };
      });
      return [...remote, ...local.filter((l) => !remote.some((r) => r.contenido === l.contenido))];
    }

    // Flat fallback if FK name differs
    if (error) {
      const flat = await supabase
        .from('mensajes')
        .select('*')
        .eq('viaje_id', numericTripId)
        .order('creado_en', {ascending: true});
      if (!flat.error && Array.isArray(flat.data) && flat.data.length > 0) {
        const remote = flat.data.map((row) => {
          const m = row as Record<string, unknown>;
          return {
            id: String(m.id ?? crypto.randomUUID()),
            viaje_id: String(m.viaje_id ?? viajeId),
            emisor_id: String(m.emisor_id ?? ''),
            receptor_id: m.receptor_id ? String(m.receptor_id) : undefined,
            emisor_nombre: 'Participante',
            contenido: String(m.contenido ?? ''),
            created_at: String(m.creado_en ?? new Date().toISOString()),
          };
        });
        return [...remote, ...local.filter((l) => !remote.some((r) => r.contenido === l.contenido))];
      }
    }
  } catch {
    // Ignore
  }
  return local;
}

export async function sendTripMessage(params: {
  viaje_id: string;
  reserva_id?: string;
  emisor: Usuario;
  receptor_id?: string;
  contenido: string;
}): Promise<{message: Mensaje; syncedToSupabase: boolean}> {
  const newMsg: Mensaje = {
    id: crypto.randomUUID(),
    viaje_id: params.viaje_id,
    reserva_id: params.reserva_id,
    emisor_id: params.emisor.id,
    receptor_id: params.receptor_id,
    emisor_nombre: params.emisor.nombre,
    contenido: params.contenido.trim(),
    created_at: new Date().toISOString(),
  };

  let synced = false;
  try {
    if (/^\d+$/.test(params.viaje_id)) {
      const userEnsure = await ensureUserRecordInSupabase(params.emisor);
      if (userEnsure.ok && userEnsure.userId) {
        newMsg.emisor_id = userEnsure.userId;
        const receptorUuid =
          params.receptor_id && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(params.receptor_id)
            ? params.receptor_id
            : userEnsure.userId;

        const {data, error} = await supabase
          .from('mensajes')
          .insert({
            viaje_id: Number(params.viaje_id),
            emisor_id: userEnsure.userId,
            receptor_id: receptorUuid,
            contenido: params.contenido.trim(),
          })
          .select('id')
          .single();
        if (!error && data) {
          synced = true;
          newMsg.id = String((data as Record<string, unknown>).id ?? newMsg.id);
        }
      }
    }
  } catch {
    // Saved locally as well
  }

  const all = readStorage<Mensaje[]>(STORAGE_KEYS.MESSAGES, []);
  writeStorage(STORAGE_KEYS.MESSAGES, [...all, newMsg]);
  return {message: newMsg, syncedToSupabase: synced};
}

export async function saveUserProfile(profile: Usuario): Promise<{
  profile: Usuario;
  syncedToSupabase: boolean;
  errorMessage?: string;
}> {
  const res = await ensureUserRecordInSupabase(profile);
  writeStorage(STORAGE_KEYS.PROFILE, profile);
  return {
    profile,
    syncedToSupabase: res.ok,
    errorMessage: res.error,
  };
}

export async function updateTripInSupabase(
  tripId: string,
  updates: {
    origen: string;
    destino: string;
    fecha_salida: string;
    hora_salida: string;
    precio_usd: number;
    puestos_disponibles: number;
    estado?: string;
    aire_acondicionado?: boolean;
    acepta_equipaje_grande?: boolean;
    acepta_mascotas?: boolean;
    musica_permitida?: boolean;
  },
): Promise<{ok: boolean; error?: string}> {
  const existingLocal = readStorage<Viaje[]>(STORAGE_KEYS.TRIPS, []);
  const updatedLocal = existingLocal.map((t) =>
    t.id === tripId
      ? {
          ...t,
          origen: updates.origen,
          destino: updates.destino,
          fecha_salida: updates.fecha_salida,
          hora_salida: updates.hora_salida,
          precio_usd: updates.precio_usd,
          puestos_disponibles: updates.puestos_disponibles,
          estado: updates.estado ?? t.estado,
          aire_acondicionado: updates.aire_acondicionado ?? t.aire_acondicionado,
          acepta_equipaje_grande: updates.acepta_equipaje_grande ?? t.acepta_equipaje_grande,
          acepta_mascotas: updates.acepta_mascotas ?? t.acepta_mascotas,
          musica_permitida: updates.musica_permitida ?? t.musica_permitida,
        }
      : t,
  );
  writeStorage(STORAGE_KEYS.TRIPS, updatedLocal);

  if (!/^\d+$/.test(tripId)) {
    return {ok: true};
  }

  try {
    const oCity = findCityByName(updates.origen);
    const dCity = findCityByName(updates.destino);
    const salidaIso = new Date(`${updates.fecha_salida}T${updates.hora_salida}:00`).toISOString();

    const baseUpdate: Record<string, unknown> = {
      origen_nombre: updates.origen,
      destino_nombre: updates.destino,
      origen_coords: oCity ? `SRID=4326;POINT(${oCity.lng} ${oCity.lat})` : null,
      destino_coords: dCity ? `SRID=4326;POINT(${dCity.lng} ${dCity.lat})` : null,
      salida_en: salidaIso,
      precio_por_asiento_usd: updates.precio_usd,
      asientos_disponibles: updates.puestos_disponibles,
      estado: updates.estado ?? 'programado',
    };
    if (updates.acepta_mascotas !== undefined) {
      baseUpdate.acepta_mascotas = updates.acepta_mascotas;
    }

    const fullUpdate: Record<string, unknown> = {...baseUpdate};
    if (updates.aire_acondicionado !== undefined) {
      fullUpdate.aire_acondicionado = updates.aire_acondicionado;
    }
    if (updates.acepta_equipaje_grande !== undefined) {
      fullUpdate.acepta_equipaje_grande = updates.acepta_equipaje_grande;
    }
    if (updates.musica_permitida !== undefined) {
      fullUpdate.musica_permitida = updates.musica_permitida;
    }

    let {error} = await supabase
      .from('viajes')
      .update(fullUpdate)
      .eq('id', Number(tripId));

    if (
      error &&
      (error.code === '42703' || error.code === 'PGRST204' || error.message.includes('column'))
    ) {
      const fallback = await supabase
        .from('viajes')
        .update(baseUpdate)
        .eq('id', Number(tripId));
      error = fallback.error;
    }

    if (error) return {ok: false, error: error.message};
    return {ok: true};
  } catch (err) {
    return {ok: false, error: err instanceof Error ? err.message : 'Error al actualizar viaje'};
  }
}

export async function deleteTripInSupabase(tripId: string): Promise<{ok: boolean; error?: string}> {
  const existingLocal = readStorage<Viaje[]>(STORAGE_KEYS.TRIPS, []);
  writeStorage(
    STORAGE_KEYS.TRIPS,
    existingLocal.filter((t) => t.id !== tripId),
  );

  if (!/^\d+$/.test(tripId)) {
    return {ok: true};
  }

  try {
    const numericId = Number(tripId);
    // Clean dependent rows if needed before deleting the trip
    await supabase.from('mensajes').delete().eq('viaje_id', numericId);
    await supabase.from('reservas').delete().eq('viaje_id', numericId);

    const {error} = await supabase.from('viajes').delete().eq('id', numericId);
    if (error) return {ok: false, error: error.message};
    return {ok: true};
  } catch (err) {
    return {ok: false, error: err instanceof Error ? err.message : 'Error al eliminar viaje'};
  }
}

export async function fetchAdminReservas(): Promise<{
  data: AdminReservaRow[];
  error?: string;
}> {
  try {
    const {data, error} = await supabase
      .from('reservas')
      .select(
        'id, viaje_id, pasajero_id, cantidad_asientos, monto_comision_usd, referencia_pago, comprobante_pago_url, estado_pago, codigo_pin_abordaje, creado_en',
      )
      .order('creado_en', {ascending: false});

    if (error) return {data: [], error: error.message};
    return {data: (data ?? []) as AdminReservaRow[]};
  } catch (err) {
    return {data: [], error: err instanceof Error ? err.message : 'Error al cargar reservas'};
  }
}

export async function updateReservaEstadoPago(
  reservaId: number,
  estadoPago: 'confirmado' | 'rechazado',
): Promise<{ok: boolean; error?: string}> {
  try {
    const {error} = await supabase
      .from('reservas')
      .update({estado_pago: estadoPago})
      .eq('id', reservaId);
    if (error) return {ok: false, error: error.message};
    return {ok: true};
  } catch (err) {
    return {ok: false, error: err instanceof Error ? err.message : 'Error al actualizar pago'};
  }
}

export async function fetchAdminUsuarios(): Promise<{
  data: AdminUsuarioRow[];
  error?: string;
}> {
  try {
    const {data, error} = await supabase
      .from('usuarios')
      .select(
        'id, nombre, cedula, telefono, es_conductor, foto_cedula, foto_selfie, estado_verificacion, calificacion_promedio',
      )
      .order('creado_en', {ascending: false});

    if (error) return {data: [], error: error.message};
    return {data: (data ?? []) as AdminUsuarioRow[]};
  } catch (err) {
    return {data: [], error: err instanceof Error ? err.message : 'Error al cargar usuarios'};
  }
}

export async function updateUsuarioVerificacion(
  userId: string,
  estado: 'verificado' | 'rechazado',
): Promise<{ok: boolean; error?: string}> {
  try {
    const {error} = await supabase
      .from('usuarios')
      .update({estado_verificacion: estado})
      .eq('id', userId);
    if (error) return {ok: false, error: error.message};
    return {ok: true};
  } catch (err) {
    return {ok: false, error: err instanceof Error ? err.message : 'Error al actualizar usuario'};
  }
}

export async function fetchAdminVehiculos(): Promise<{
  data: AdminVehiculoRow[];
  error?: string;
}> {
  try {
    const {data, error} = await supabase
      .from('vehiculos')
      .select(
        'id, conductor_id, marca, modelo, anio, color, placa, foto_certificado_registro, verificado',
      )
      .order('creado_en', {ascending: false});

    if (error) return {data: [], error: error.message};
    return {data: (data ?? []) as AdminVehiculoRow[]};
  } catch (err) {
    return {data: [], error: err instanceof Error ? err.message : 'Error al cargar vehículos'};
  }
}

export async function updateVehiculoVerificado(
  vehiculoId: number,
  verificado: boolean,
): Promise<{ok: boolean; error?: string}> {
  try {
    const {error} = await supabase
      .from('vehiculos')
      .update({verificado})
      .eq('id', vehiculoId);
    if (error) return {ok: false, error: error.message};
    return {ok: true};
  } catch (err) {
    return {ok: false, error: err instanceof Error ? err.message : 'Error al actualizar vehículo'};
  }
}

export async function fetchPaymentConfig(): Promise<{
  data: ConfiguracionPagos | null;
  error?: string;
}> {
  try {
    const {data, error} = await supabase
      .from('configuracion_pagos')
      .select('id, pm_banco, pm_telefono, pm_cedula, zelle_correo, zelle_titular, tasa_bs')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      return {data: null, error: error.message};
    }

    if (!data) {
      return {
        data: null,
        error: 'No se encontró la configuración de cuentas de pago (id = 1).',
      };
    }

    const row = data as Record<string, unknown>;
    return {
      data: {
        id: Number(row.id ?? 1),
        pm_banco: String(row.pm_banco ?? ''),
        pm_telefono: String(row.pm_telefono ?? ''),
        pm_cedula: String(row.pm_cedula ?? ''),
        zelle_correo: String(row.zelle_correo ?? ''),
        zelle_titular: String(row.zelle_titular ?? ''),
        tasa_bs: row.tasa_bs !== null && row.tasa_bs !== undefined ? Number(row.tasa_bs) : 0,
      },
    };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Error al consultar cuentas de pago',
    };
  }
}

export async function savePaymentConfig(
  config: Omit<ConfiguracionPagos, 'id'>,
): Promise<{ok: boolean; data?: ConfiguracionPagos; error?: string}> {
  const numericTasa = Number(config.tasa_bs);
  const payload = {
    pm_banco: config.pm_banco.trim(),
    pm_telefono: config.pm_telefono.trim(),
    pm_cedula: config.pm_cedula.trim(),
    zelle_correo: config.zelle_correo.trim(),
    zelle_titular: config.zelle_titular.trim(),
    tasa_bs: Number.isFinite(numericTasa) && numericTasa > 0 ? numericTasa : 0,
  };

  try {
    const {data: updated, error: updateErr} = await supabase
      .from('configuracion_pagos')
      .update(payload)
      .eq('id', 1)
      .select('id, pm_banco, pm_telefono, pm_cedula, zelle_correo, zelle_titular, tasa_bs')
      .maybeSingle();

    if (updateErr) {
      return {ok: false, error: updateErr.message};
    }

    if (updated) {
      const row = updated as Record<string, unknown>;
      return {
        ok: true,
        data: {
          id: Number(row.id ?? 1),
          pm_banco: String(row.pm_banco ?? ''),
          pm_telefono: String(row.pm_telefono ?? ''),
          pm_cedula: String(row.pm_cedula ?? ''),
          zelle_correo: String(row.zelle_correo ?? ''),
          zelle_titular: String(row.zelle_titular ?? ''),
          tasa_bs: row.tasa_bs !== null && row.tasa_bs !== undefined ? Number(row.tasa_bs) : 0,
        },
      };
    }

    const {data: inserted, error: insertErr} = await supabase
      .from('configuracion_pagos')
      .insert({id: 1, ...payload})
      .select('id, pm_banco, pm_telefono, pm_cedula, zelle_correo, zelle_titular, tasa_bs')
      .single();

    if (insertErr || !inserted) {
      return {ok: false, error: insertErr?.message ?? 'No se pudo guardar la configuración'};
    }

    const row = inserted as Record<string, unknown>;
    return {
      ok: true,
      data: {
        id: Number(row.id ?? 1),
        pm_banco: String(row.pm_banco ?? ''),
        pm_telefono: String(row.pm_telefono ?? ''),
        pm_cedula: String(row.pm_cedula ?? ''),
        zelle_correo: String(row.zelle_correo ?? ''),
        zelle_titular: String(row.zelle_titular ?? ''),
        tasa_bs: row.tasa_bs !== null && row.tasa_bs !== undefined ? Number(row.tasa_bs) : 0,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error al guardar cuentas de pago',
    };
  }
}

export function isTripFinished(
  viaje?: Pick<Viaje, 'estado' | 'fecha_salida' | 'hora_salida'> | null,
): boolean {
  if (!viaje) return false;
  const status = (viaje.estado ?? '').trim().toLowerCase();
  if (status === 'cancelado' || status === 'cancelada') return false;
  if (status === 'completado' || status === 'finalizado') return true;
  if (!viaje.fecha_salida) return false;
  const hora = (viaje.hora_salida || '00:00').slice(0, 5);
  const dt = new Date(`${viaje.fecha_salida}T${hora}:00`);
  if (Number.isNaN(dt.getTime())) return false;
  return dt.getTime() <= Date.now();
}

export async function fetchAllReviews(): Promise<Resena[]> {
  const local = readStorage<Resena[]>(STORAGE_KEYS.REVIEWS, []);
  try {
    const {data, error} = await supabase
      .from('resenas')
      .select('id, reserva_id, evaluador_id, evaluado_id, puntuacion, comentario, creado_en')
      .order('creado_en', {ascending: false});

    if (!error && Array.isArray(data)) {
      const remote: Resena[] = data.map((row) => {
        const r = row as Record<string, unknown>;
        return {
          id: String(r.id ?? crypto.randomUUID()),
          reserva_id: String(r.reserva_id ?? ''),
          evaluador_id: String(r.evaluador_id ?? ''),
          evaluado_id: String(r.evaluado_id ?? ''),
          puntuacion: Number(r.puntuacion ?? 5),
          comentario: String(r.comentario ?? ''),
          created_at: String(r.creado_en ?? new Date().toISOString()),
        };
      });
      return [
        ...remote,
        ...local.filter(
          (l) =>
            !remote.some(
              (r) =>
                r.reserva_id === l.reserva_id && r.evaluador_id === l.evaluador_id,
            ),
        ),
      ];
    }
  } catch {
    // Fallback to local
  }
  return local;
}

export async function fetchRatingsAverageMap(): Promise<
  Map<string, {average: number; count: number}>
> {
  const reviews = await fetchAllReviews();
  const grouped = new Map<string, {sum: number; count: number}>();
  for (const rev of reviews) {
    if (!rev.evaluado_id) continue;
    const prev = grouped.get(rev.evaluado_id) ?? {sum: 0, count: 0};
    grouped.set(rev.evaluado_id, {
      sum: prev.sum + Number(rev.puntuacion || 0),
      count: prev.count + 1,
    });
  }
  const result = new Map<string, {average: number; count: number}>();
  for (const [uid, stats] of grouped.entries()) {
    result.set(uid, {
      average: Number((stats.sum / stats.count).toFixed(1)),
      count: stats.count,
    });
  }
  return result;
}

export async function fetchUserRatingSummary(
  userId: string,
): Promise<{average: number | null; count: number; reviews: Resena[]}> {
  if (!userId) return {average: null, count: 0, reviews: []};
  const all = await fetchAllReviews();
  const mine = all.filter((r) => r.evaluado_id === userId);
  if (mine.length === 0) return {average: null, count: 0, reviews: []};
  const sum = mine.reduce((acc, r) => acc + Number(r.puntuacion || 0), 0);
  return {
    average: Number((sum / mine.length).toFixed(1)),
    count: mine.length,
    reviews: mine,
  };
}

export async function submitTripReview(params: {
  reserva_id: string;
  evaluador_id: string;
  evaluado_id: string;
  puntuacion: number;
  comentario: string;
}): Promise<{
  review: Resena;
  syncedToSupabase: boolean;
  newAverage?: number;
  errorMessage?: string;
}> {
  const cleanScore = Math.min(5, Math.max(1, Math.round(params.puntuacion)));
  const cleanComment = params.comentario.trim();
  const review: Resena = {
    id: crypto.randomUUID(),
    reserva_id: params.reserva_id,
    evaluador_id: params.evaluador_id,
    evaluado_id: params.evaluado_id,
    puntuacion: cleanScore,
    comentario: cleanComment,
    created_at: new Date().toISOString(),
  };

  let synced = false;
  let errorMessage: string | undefined;

  try {
    const authUser = await getAuthenticatedAuthUser();
    const evaluadorId = authUser?.id || params.evaluador_id;
    review.evaluador_id = evaluadorId;

    const reservaVal = /^\d+$/.test(params.reserva_id)
      ? Number(params.reserva_id)
      : params.reserva_id;

    const {data, error} = await supabase
      .from('resenas')
      .insert({
        reserva_id: reservaVal,
        evaluador_id: evaluadorId,
        evaluado_id: params.evaluado_id,
        puntuacion: cleanScore,
        comentario: cleanComment,
      })
      .select('id')
      .single();

    if (!error && data) {
      synced = true;
      review.id = String((data as Record<string, unknown>).id ?? review.id);
    } else if (error) {
      errorMessage = error.message;
    }
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : 'Error de red';
  }

  const existing = readStorage<Resena[]>(STORAGE_KEYS.REVIEWS, []);
  const deduped = existing.filter(
    (r) => !(r.reserva_id === review.reserva_id && r.evaluador_id === review.evaluador_id),
  );
  writeStorage(STORAGE_KEYS.REVIEWS, [review, ...deduped]);

  let newAverage: number | undefined;
  try {
    const summary = await fetchUserRatingSummary(params.evaluado_id);
    if (summary.average !== null) {
      newAverage = summary.average;
      await supabase
        .from('usuarios')
        .update({calificacion_promedio: summary.average})
        .eq('id', params.evaluado_id);
    }
  } catch {
    // Ignore if RLS prevents updating another user's calificacion_promedio
  }

  return {
    review,
    syncedToSupabase: synced,
    newAverage,
    errorMessage,
  };
}
