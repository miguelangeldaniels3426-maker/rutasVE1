export type VerificationStatus = 'verificado' | 'pendiente' | 'rechazado' | 'sin_verificar';

export interface Usuario {
  id: string;
  nombre: string;
  email?: string;
  telefono?: string;
  cedula?: string;
  foto_url?: string;
  estado_verificacion: VerificationStatus;
  calificacion: number;
  viajes_completados?: number;
  foto_cedula_url?: string;
  foto_verificacion_url?: string;
  es_conductor?: boolean;
}

export interface Vehiculo {
  id: string;
  usuario_id: string;
  marca: string;
  modelo: string;
  color: string;
  placa: string;
  anio?: number;
  capacidad: number;
  aire_acondicionado?: boolean;
  foto_certificado_registro?: string;
  verificado?: boolean;
}

export interface Viaje {
  id: string;
  conductor_id: string;
  vehiculo_id?: string;
  origen: string;
  destino: string;
  fecha_salida: string;
  hora_salida: string;
  precio_usd: number;
  puestos_disponibles: number;
  punto_encuentro?: string;
  notas?: string;
  aire_acondicionado?: boolean;
  acepta_equipaje_grande?: boolean;
  acepta_mascotas?: boolean;
  musica_permitida?: boolean;
  estado?: string;
  conductor: Usuario;
  vehiculo: Vehiculo;
  isPreview?: boolean;
}

export type PaymentMethod = 'Pago Móvil' | 'Zelle';

export interface Reserva {
  id: string;
  viaje_id: string;
  pasajero_id: string;
  asientos: number;
  metodo_pago: PaymentMethod;
  numero_referencia: string;
  codigo_pin_abordaje: string;
  estado: 'confirmada' | 'pendiente' | 'cancelada';
  estado_pago?: string;
  monto_comision_usd?: number;
  comprobante_pago_url?: string;
  monto_total_usd: number;
  created_at: string;
  viaje?: Viaje;
  pasajero?: Usuario;
}

export interface AdminReservaRow {
  id: number;
  viaje_id: number;
  pasajero_id: string;
  cantidad_asientos: number;
  monto_comision_usd: number | null;
  referencia_pago: string | null;
  comprobante_pago_url: string | null;
  estado_pago: string | null;
  codigo_pin_abordaje: string | null;
  creado_en: string | null;
}

export interface AdminUsuarioRow {
  id: string;
  nombre: string;
  cedula: string | null;
  telefono: string | null;
  es_conductor: boolean | null;
  foto_cedula: string | null;
  foto_selfie: string | null;
  estado_verificacion: string | null;
  calificacion_promedio: number | null;
}

export interface AdminVehiculoRow {
  id: number;
  conductor_id: string;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  color: string | null;
  placa: string | null;
  foto_certificado_registro: string | null;
  verificado: boolean | null;
}

export interface Mensaje {
  id: string;
  viaje_id: string;
  reserva_id?: string;
  emisor_id: string;
  receptor_id?: string;
  emisor_nombre: string;
  contenido: string;
  bloqueado_ia?: boolean;
  motivo_bloqueo?: string;
  created_at: string;
}

export interface Resena {
  id: string;
  reserva_id: string;
  evaluador_id: string;
  evaluado_id: string;
  puntuacion: number;
  comentario: string;
  created_at: string;
}

export interface ConfiguracionPagos {
  id: number;
  pm_banco: string;
  pm_telefono: string;
  pm_cedula: string;
  zelle_correo: string;
  zelle_titular: string;
  tasa_bs: number;
}

export type DataSourceStatus = 'supabase' | 'permission_denied' | 'preview';
