/**
 * Типы для beauty-bot v3 — Мультитенант
 */

// ═══════════════════════════════════════════════════════════════════════════
// МАСТЕР (тенант)
// ═══════════════════════════════════════════════════════════════════════════

export interface Master {
  id: number;              // telegram user id
  name: string;
  username?: string;
  phone?: string;
  code: string;            // уникальный код для ссылки (m_abc123)
  workDays: number[];      // 0-6
  workStart: string;       // HH:mm
  workEnd: string;         // HH:mm
  slotDuration: number;    // минуты
  timezone: string;
  welcomeMessage?: string;
  payment: PaymentConfig;
  allowComments: boolean;
  birthdayEnabled: boolean;
  active: boolean;
  createdAt: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// УСЛУГИ
// ═══════════════════════════════════════════════════════════════════════════

export interface Service {
  id: string;
  masterId?: number;       // 🆕 привязка к мастеру (опционально для совместимости)
  name: string;
  duration: number;        // минуты
  price: number;           // рубли
  prepayment?: number;     // предоплата
  description?: string;    // описание
  photoId?: string;        // telegram file_id фото
  rebookDays?: number;     // через сколько дней предлагать повторную запись
}

export interface TimeSlot {
  date: string;      // YYYY-MM-DD
  time: string;      // HH:mm
  available: boolean;
}

export interface Booking {
  id: string;
  masterId?: number;       // 🆕 привязка к мастеру (опционально для совместимости)
  clientId: number;
  clientName: string;
  clientUsername?: string;
  clientPhone?: string;
  serviceId: string;
  date: string;
  time: string;
  comment?: string;
  createdAt: string;
  status: 'awaiting_payment' | 'pending' | 'confirmed' | 'cancelled' | 'completed';
  prepaymentConfirmed?: boolean;
  reminderSent?: boolean;
  reminder2hSent?: boolean;
  smartReminderSent?: boolean;
}

export interface BlockedSlot {
  date: string;
  time?: string;      // если пусто — весь день
  reason?: string;
  masterId?: number;  // 🆕 привязка к мастеру
}

// ═══════════════════════════════════════════════════════════════════════════
// КЛИЕНТ (привязан к мастеру)
// ═══════════════════════════════════════════════════════════════════════════

export interface Client {
  id: number;              // внутренний id или telegram user id (для совместимости)
  masterId?: number;       // 🆕 клиент конкретного мастера (опционально)
  telegramId?: number;     // 🆕 telegram user id
  name: string;
  username?: string;
  phone?: string;
  birthday?: string;
  createdAt: string;
  lastVisit?: string;
  visitsCount: number;
  birthdayGreetedYear?: number;
  referralCode?: string;
  referredBy?: number;
  referralBonusPercent: number;
  noshowCount: number;
  blacklisted: boolean;
  requirePrepay: boolean;
}

export interface PaymentConfig {
  enabled: boolean;
  phone: string;
  bankName: string;
  recipientName: string;
  defaultPrepayment: number;
}

// Глобальный конфиг бота (не мастера)
export interface GlobalConfig {
  registerSecret: string;   // секрет для регистрации мастеров
  botName: string;
  adminIds: number[];       // супер-админы
}

// Устаревшие типы для обратной совместимости
export interface Config {
  masterId: number;
  masterName: string;
  workDays: number[];
  workHoursStart: number;
  workHoursEnd: number;
  workStart: string;
  workEnd: string;
  slotDuration: number;
  allowComments: boolean;
  birthdayEnabled: boolean;
  payment: PaymentConfig;
}

export interface MasterConfig {
  masterId: number;
  masterName: string;
  masterPhone?: string;
  workDays: number[];        // 0-6
  workStart: string;         // HH:mm
  workEnd: string;           // HH:mm
  slotDuration: number;      // минуты
  timezone: string;
  welcomeMessage?: string;
  payment: PaymentConfig;
  blockedSlots: BlockedSlot[];
  requirePhone: boolean;     // требовать телефон
  allowComments: boolean;    // разрешить комментарии
}

export interface BotStats {
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  totalRevenue: number;
  lastUpdated: string;
}

export interface BotData {
  config: MasterConfig;
  services: Service[];
  bookings: Booking[];
  stats: BotStats;
}

// ═══════════════════════════════════════════════════════════════════════════
// ПОДПИСКИ (YooKassa)
// ═══════════════════════════════════════════════════════════════════════════

export interface Subscription {
  id: number;
  masterId: number;
  status: 'trial' | 'active' | 'expired' | 'cancelled';
  plan: string;
  price: number;
  startedAt?: string;
  expiresAt?: string;
  paymentId?: string;
  autoRenew: boolean;
  createdAt: string;
}
