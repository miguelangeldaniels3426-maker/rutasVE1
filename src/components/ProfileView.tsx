import React, {useEffect, useState} from 'react';
import {
  Camera,
  CheckCircle2,
  Compass,
  FileCheck2,
  LogOut,
  ShieldCheck,
  Star,
  UserCheck,
} from 'lucide-react';
import {
  clearLocalSessionData,
  createBlankUserProfile,
  ensureUserRecordInSupabase,
  fetchUserRatingSummary,
  loadUserProfileFromSupabase,
  saveUserProfile,
  supabase,
} from '../lib/supabaseClient';
import type {DataSourceStatus, Resena, Usuario} from '../types/app';

interface ProfileViewProps {
  currentUser: Usuario;
  onProfileUpdated: (user: Usuario) => void;
  supabaseStatus: DataSourceStatus;
  onRefreshData: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  onProfileUpdated,
  onRefreshData,
}) => {
  const [nombre, setNombre] = useState(currentUser.nombre ?? '');
  const [cedula, setCedula] = useState(currentUser.cedula ?? '');
  const [telefono, setTelefono] = useState(currentUser.telefono ?? '');
  const [cedulaPreview, setCedulaPreview] = useState(currentUser.foto_cedula_url ?? '');
  const [selfiePreview, setSelfiePreview] = useState(currentUser.foto_verificacion_url ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');

  // Rating summary
  const [ratingAverage, setRatingAverage] = useState<number | null>(null);
  const [ratingCount, setRatingCount] = useState(0);
  const [recentReviews, setRecentReviews] = useState<Resena[]>([]);

  // Auth state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [signupNombre, setSignupNombre] = useState('');
  const [signupTelefono, setSignupTelefono] = useState('');
  const [signupCedula, setSignupCedula] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMsg, setAuthMsg] = useState('');
  const [isAuthed, setIsAuthed] = useState(false);

  useEffect(() => {
    setNombre(currentUser.nombre ?? '');
    setCedula(currentUser.cedula ?? '');
    setTelefono(currentUser.telefono ?? '');
    setCedulaPreview(currentUser.foto_cedula_url ?? '');
    setSelfiePreview(currentUser.foto_verificacion_url ?? '');
  }, [currentUser]);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({data: {session}}) => {
      if (!active) return;
      if (session?.user) {
        setIsAuthed(true);
        setEmail(session.user.email ?? '');
      } else {
        setIsAuthed(false);
        setEmail('');
      }
    });

    const {
      data: {subscription},
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) {
        setIsAuthed(true);
        setEmail(session.user.email ?? '');
      } else {
        setIsAuthed(false);
        setEmail('');
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isAuthed || !currentUser.id) {
      setRatingAverage(null);
      setRatingCount(0);
      setRecentReviews([]);
      return;
    }
    let active = true;
    fetchUserRatingSummary(currentUser.id).then((summary) => {
      if (!active) return;
      setRatingAverage(summary.average);
      setRatingCount(summary.count);
      setRecentReviews(summary.reviews.slice(0, 3));
    });
    return () => {
      active = false;
    };
  }, [isAuthed, currentUser.id]);

  const handleFilePreview = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setter(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice('');

    const hasDocs = Boolean(cedula.trim() && telefono.trim() && cedulaPreview && selfiePreview);
    const updated: Usuario = {
      ...currentUser,
      nombre: nombre.trim(),
      cedula: cedula.trim(),
      telefono: telefono.trim(),
      foto_cedula_url: cedulaPreview,
      foto_verificacion_url: selfiePreview,
      estado_verificacion:
        currentUser.estado_verificacion === 'verificado'
          ? 'verificado'
          : hasDocs
            ? 'pendiente'
            : 'sin_verificar',
    };

    const {profile, syncedToSupabase, errorMessage} = await saveUserProfile(updated);
    onProfileUpdated(profile);
    setSavingProfile(false);
    setProfileNotice(
      syncedToSupabase
        ? 'Tu perfil y documentos de verificación fueron guardados correctamente.'
        : errorMessage || 'No se pudieron guardar los cambios. Intenta nuevamente.',
    );
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthMsg('');
    setProfileNotice('');

    try {
      clearLocalSessionData();

      if (authMode === 'login') {
        const {data, error} = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setAuthMsg(error.message);
        } else if (data.user) {
          setIsAuthed(true);
          setPassword('');
          const nextUser = await loadUserProfileFromSupabase(data.user);
          onProfileUpdated(nextUser);
          await ensureUserRecordInSupabase(nextUser);
          setAuthMsg('Has iniciado sesión correctamente.');
          onRefreshData();
        }
      } else {
        const cleanName = signupNombre.trim();
        const cleanTel = signupTelefono.trim();
        const cleanCedula = signupCedula.trim();

        const {data, error} = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              nombre: cleanName,
              telefono: cleanTel,
              cedula: cleanCedula,
            },
          },
        });
        if (error) {
          setAuthMsg(error.message);
        } else if (data.user) {
          setPassword('');
          const newUserPayload = createBlankUserProfile({
            id: data.user.id,
            email: data.user.email ?? email.trim(),
            nombre: cleanName,
            telefono: cleanTel,
            cedula: cleanCedula,
          });

          if (data.session) {
            setIsAuthed(true);
            await ensureUserRecordInSupabase(newUserPayload);
            const hydrated = await loadUserProfileFromSupabase(data.user);
            onProfileUpdated(hydrated);
            setSignupNombre('');
            setSignupTelefono('');
            setSignupCedula('');
            setAuthMsg('Tu cuenta fue creada con éxito.');
            onRefreshData();
          } else {
            // Try writing initial profile row if policy allows before email confirmation
            try {
              await supabase.from('usuarios').upsert(
                {
                  id: data.user.id,
                  nombre: cleanName || email.trim().split('@')[0],
                  telefono: cleanTel || null,
                  cedula: cleanCedula || null,
                  estado_verificacion: 'sin_verificar',
                  calificacion_promedio: 5.0,
                },
                {onConflict: 'id'},
              );
            } catch {
              // Saved in auth user_metadata for first login
            }
            onProfileUpdated(createBlankUserProfile());
            setSignupNombre('');
            setSignupTelefono('');
            setSignupCedula('');
            setAuthMsg(
              'Cuenta creada. Revisa tu correo electrónico para confirmar tu registro e iniciar sesión.',
            );
          }
        }
      }
    } catch (err) {
      setAuthMsg(err instanceof Error ? err.message : 'Ocurrió un error al procesar tu solicitud.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    clearLocalSessionData();
    onProfileUpdated(createBlankUserProfile());
    setIsAuthed(false);
    setEmail('');
    setPassword('');
    setSignupNombre('');
    setSignupTelefono('');
    setSignupCedula('');
    setProfileNotice('');
    setAuthMsg('');
  };

  // Unauthenticated view: clean centered Welcome card without technical labels or KYC panel
  if (!isAuthed) {
    return (
      <div className="py-4 sm:py-8">
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0077B6] text-white shadow-xs">
              <Compass className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              Bienvenido a RutasVE
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Inicia sesión o crea tu cuenta para reservar asientos y publicar viajes entre ciudades.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthMsg('');
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                authMode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setAuthMsg('');
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                authMode === 'signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Crear Cuenta
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            {authMode === 'signup' && (
              <>
                <div>
                  <label
                    htmlFor="auth-signup-nombre"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Nombre completo
                  </label>
                  <input
                    id="auth-signup-nombre"
                    type="text"
                    required
                    value={signupNombre}
                    onChange={(e) => setSignupNombre(e.target.value)}
                    placeholder="Tu nombre y apellido"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="auth-signup-tel"
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Teléfono WhatsApp
                    </label>
                    <input
                      id="auth-signup-tel"
                      type="tel"
                      required
                      value={signupTelefono}
                      onChange={(e) => setSignupTelefono(e.target.value)}
                      placeholder="0414-0000000"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 font-mono text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-signup-cedula"
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Cédula
                    </label>
                    <input
                      id="auth-signup-cedula"
                      type="text"
                      required
                      value={signupCedula}
                      onChange={(e) => setSignupCedula(e.target.value)}
                      placeholder="V-00.000.000"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 font-mono text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-600 mb-1">
                Correo electrónico
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-pass" className="block text-xs font-medium text-slate-600 mb-1">
                Contraseña
              </label>
              <input
                id="auth-pass"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
              />
            </div>

            {authMsg && (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700">
                {authMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full min-h-[46px] rounded-xl bg-[#0077B6] text-sm font-semibold text-white transition-colors hover:bg-[#005B8C] disabled:opacity-60"
            >
              {authBusy
                ? 'Procesando...'
                : authMode === 'login'
                  ? 'Iniciar Sesión'
                  : 'Crear Cuenta'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const displayRating = ratingAverage ?? currentUser.calificacion ?? 5.0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Mi Perfil y Verificación
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Mantén tus datos al día y verifica tu identidad con cédula y selfie para mayor confianza.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start whitespace-nowrap"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Cerrar sesión</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Identity Verification & Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0077B6]/10 text-[#0077B6] font-display font-bold text-lg">
                {(currentUser.nombre[0] || currentUser.email?.[0] || 'U').toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-slate-900 truncate">
                  {currentUser.nombre || currentUser.email || 'Usuario RutasVE'}
                </h2>
                <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
                <p className="text-xs flex items-center gap-1.5 mt-1">
                  {currentUser.estado_verificacion === 'verificado' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Identidad Verificada
                    </span>
                  ) : currentUser.estado_verificacion === 'rechazado' ? (
                    <span className="inline-flex items-center gap-1 font-medium text-red-700">
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Verificación rechazada
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      {currentUser.estado_verificacion === 'pendiente'
                        ? 'Verificación pendiente'
                        : 'Sin verificar'}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-right">
              <div className="flex items-center justify-end gap-1 font-mono tabular-nums text-base font-bold text-slate-900">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" aria-hidden="true" />
                <span>{displayRating.toFixed(1)}</span>
              </div>
              <p className="text-[11px] text-slate-500">
                {ratingCount > 0
                  ? `${ratingCount} ${ratingCount === 1 ? 'reseña' : 'reseñas'}`
                  : 'Calificación inicial'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="prof-nombre" className="block text-xs font-medium text-slate-500 mb-1">
                Nombre completo
              </label>
              <input
                id="prof-nombre"
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Tu nombre y apellido"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prof-cedula" className="block text-xs font-medium text-slate-500 mb-1">
                Número de Cédula
              </label>
              <input
                id="prof-cedula"
                type="text"
                required
                value={cedula}
                onChange={(e) => setCedula(e.target.value)}
                placeholder="V-00.000.000"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 font-mono text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prof-tel" className="block text-xs font-medium text-slate-500 mb-1">
                Teléfono WhatsApp
              </label>
              <input
                id="prof-tel"
                type="tel"
                required
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="0414-0000000"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 font-mono text-sm text-slate-900 focus:border-[#0077B6] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Photo verification uploads */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="group cursor-pointer rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-4 text-center transition-colors hover:border-[#0077B6] hover:bg-slate-50">
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => handleFilePreview(e, setCedulaPreview)}
              />
              {cedulaPreview ? (
                <div className="space-y-2">
                  <img
                    src={cedulaPreview}
                    alt="Vista previa de cédula"
                    className="h-28 w-full rounded-xl object-cover"
                  />
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Cédula cargada
                  </span>
                </div>
              ) : (
                <div className="py-4 space-y-1.5">
                  <FileCheck2 className="mx-auto h-7 w-7 text-slate-400 group-hover:text-[#0077B6]" />
                  <p className="text-xs font-semibold text-slate-700">Subir foto de Cédula</p>
                  <p className="text-[11px] text-slate-500">JPG o PNG legible</p>
                </div>
              )}
            </label>

            <label className="group cursor-pointer rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-4 text-center transition-colors hover:border-[#0077B6] hover:bg-slate-50">
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => handleFilePreview(e, setSelfiePreview)}
              />
              {selfiePreview ? (
                <div className="space-y-2">
                  <img
                    src={selfiePreview}
                    alt="Vista previa de selfie de verificación"
                    className="h-28 w-full rounded-xl object-cover"
                  />
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Selfie cargada
                  </span>
                </div>
              ) : (
                <div className="py-4 space-y-1.5">
                  <Camera className="mx-auto h-7 w-7 text-slate-400 group-hover:text-[#0077B6]" />
                  <p className="text-xs font-semibold text-slate-700">Subir Selfie de verificación</p>
                  <p className="text-[11px] text-slate-500">Rostro iluminado sin lentes</p>
                </div>
              )}
            </label>
          </div>

          {profileNotice && (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700">
              {profileNotice}
            </p>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full min-h-[48px] rounded-xl bg-[#0077B6] px-5 text-sm font-semibold text-white hover:bg-[#005B8C] disabled:opacity-60"
          >
            {savingProfile ? 'Guardando verificación...' : 'Guardar Perfil y Verificación'}
          </button>
        </form>

        {/* Right column: Ratings & Reviews Summary */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Tu reputación
              </h2>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-sm font-bold text-slate-900">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" aria-hidden="true" />
                {displayRating.toFixed(1)}
              </span>
            </div>

            {recentReviews.length === 0 ? (
              <p className="text-xs leading-relaxed text-slate-500">
                Aún no has recibido reseñas de otros usuarios. Al finalizar tus viajes, los pasajeros o conductores podrán calificarte de 1 a 5 estrellas.
              </p>
            ) : (
              <div className="space-y-3">
                {recentReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-3.5 w-3.5 ${
                              star <= rev.puntuacion
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-slate-300'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {rev.created_at.slice(0, 10)}
                      </span>
                    </div>
                    {rev.comentario && (
                      <p className="text-xs text-slate-700 leading-relaxed">{rev.comentario}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
