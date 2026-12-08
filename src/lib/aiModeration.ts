export interface ModerationResult {
  allowed: boolean;
  reason?: string;
}

const VE_PHONE_REGEX =
  /(?:\+?58[\s.-]?)?(?:0?(?:412|414|424|416|426|2\d{2}))[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/i;
const DIGITS_SEQUENCE_REGEX = /(?:[\dOIl]\s*[-._]?\s*){7,}/;
const WRITTEN_NUMBERS_REGEX =
  /\b(?:cero\s*cuatro|cuatro\s*(?:catorce|doce|veinticuatro|dieciseis|dieciséis|veintiseis|veintiséis)|whatsapp|wasap|wsp|telegram|llámame|llamame|escríbeme al|escribeme al|mi número es|mi numero es|mi cel|mi teléfono|mi telefono)\b/i;
const EMAIL_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const URL_REGEX = /(?:https?:\/\/|wa\.me\/|t\.me\/)/i;

export function inspectMessageForContactLeak(
  text: string,
  isReservationConfirmed: boolean,
): ModerationResult {
  if (isReservationConfirmed) {
    return {allowed: true};
  }

  const normalized = text.trim();
  if (!normalized) {
    return {allowed: false, reason: 'El mensaje no puede estar vacío.'};
  }

  if (
    VE_PHONE_REGEX.test(normalized) ||
    DIGITS_SEQUENCE_REGEX.test(normalized) ||
    WRITTEN_NUMBERS_REGEX.test(normalized)
  ) {
    return {
      allowed: false,
      reason:
        'Bloqueado por moderación IA: no está permitido compartir números de teléfono, WhatsApp o medios de contacto externo antes de confirmar la reserva.',
    };
  }

  if (EMAIL_REGEX.test(normalized) || URL_REGEX.test(normalized)) {
    return {
      allowed: false,
      reason:
        'Bloqueado por moderación IA: por tu seguridad, evita compartir enlaces externos o correos electrónicos antes de confirmar la reserva.',
    };
  }

  return {allowed: true};
}
