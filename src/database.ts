/**
 * SQLite Database Layer — Мультитенант v3
 */

import Database from 'better-sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync, existsSync } from 'fs';
import type { Booking, Service, Config, PaymentConfig, Master, Client, Subscription } from './types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '..', 'data');

if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });

const db = new Database(join(dataDir, 'beauty.db'));
db.pragma('journal_mode = WAL');

// ═══════════════════════════════════════════════════════════════════════════
// SCHEMA v3 — МУЛЬТИТЕНАНТ
// ═══════════════════════════════════════════════════════════════════════════

db.exec(`
  -- Глобальный конфиг бота
  CREATE TABLE IF NOT EXISTS config (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  -- 🆕 МАСТЕРА (теnanты)
  CREATE TABLE IF NOT EXISTS masters (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    username TEXT,
    phone TEXT,
    code TEXT UNIQUE NOT NULL,
    work_days TEXT DEFAULT '[1,2,3,4,5,6]',
    work_start TEXT DEFAULT '10:00',
    work_end TEXT DEFAULT '20:00',
    slot_duration INTEGER DEFAULT 30,
    timezone TEXT DEFAULT 'Europe/Moscow',
    welcome_message TEXT,
    payment_enabled INTEGER DEFAULT 0,
    payment_phone TEXT,
    payment_bank TEXT,
    payment_recipient TEXT,
    payment_prepayment INTEGER DEFAULT 500,
    allow_comments INTEGER DEFAULT 1,
    birthday_enabled INTEGER DEFAULT 0,
    active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_masters_code ON masters(code);

  -- Услуги (привязаны к мастеру)
  CREATE TABLE IF NOT EXISTS services (
    id TEXT PRIMARY KEY,
    master_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    price INTEGER NOT NULL,
    duration INTEGER NOT NULL,
    description TEXT,
    rebook_days INTEGER DEFAULT 21,
    active INTEGER DEFAULT 1,
    FOREIGN KEY (master_id) REFERENCES masters(id)
  );
  CREATE INDEX IF NOT EXISTS idx_services_master ON services(master_id);

  -- Записи (привязаны к мастеру)
  CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    master_id INTEGER NOT NULL,
    client_id INTEGER NOT NULL,
    client_name TEXT NOT NULL,
    client_username TEXT,
    service_id TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    comment TEXT,
    created_at TEXT NOT NULL,
    reminder_sent INTEGER DEFAULT 0,
    reminder_2h_sent INTEGER DEFAULT 0,
    smart_reminder_sent INTEGER DEFAULT 0,
    day_confirm_sent INTEGER DEFAULT 0,
    day_confirmed INTEGER,
    FOREIGN KEY (master_id) REFERENCES masters(id),
    FOREIGN KEY (service_id) REFERENCES services(id)
  );
  CREATE INDEX IF NOT EXISTS idx_bookings_master ON bookings(master_id);
  CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(date);
  CREATE INDEX IF NOT EXISTS idx_bookings_client ON bookings(client_id);
  CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);

  -- Заблокированные слоты (привязаны к мастеру)
  CREATE TABLE IF NOT EXISTS blocked_slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    master_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    time TEXT,
    reason TEXT,
    UNIQUE(master_id, date, time),
    FOREIGN KEY (master_id) REFERENCES masters(id)
  );

  -- Галерея (привязана к мастеру)
  CREATE TABLE IF NOT EXISTS gallery (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    master_id INTEGER NOT NULL,
    file_id TEXT NOT NULL,
    caption TEXT,
    service_id TEXT,
    created_at TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    FOREIGN KEY (master_id) REFERENCES masters(id)
  );
  CREATE INDEX IF NOT EXISTS idx_gallery_master ON gallery(master_id);

  -- Отзывы (привязаны к мастеру)
  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    master_id INTEGER NOT NULL,
    booking_id TEXT,
    client_id INTEGER NOT NULL,
    client_name TEXT NOT NULL,
    rating INTEGER NOT NULL,
    text TEXT,
    created_at TEXT NOT NULL,
    visible INTEGER DEFAULT 1,
    FOREIGN KEY (master_id) REFERENCES masters(id)
  );
  CREATE INDEX IF NOT EXISTS idx_reviews_master ON reviews(master_id);

  -- Клиенты (привязаны к мастеру! один человек может быть клиентом нескольких мастеров)
  CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    master_id INTEGER NOT NULL,
    telegram_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    username TEXT,
    phone TEXT,
    birthday TEXT,
    created_at TEXT NOT NULL,
    last_visit TEXT,
    visits_count INTEGER DEFAULT 0,
    birthday_greeted_year INTEGER,
    referral_code TEXT,
    referred_by INTEGER,
    referral_bonus_percent INTEGER DEFAULT 0,
    noshow_count INTEGER DEFAULT 0,
    blacklisted INTEGER DEFAULT 0,
    require_prepay INTEGER DEFAULT 0,
    UNIQUE(master_id, telegram_id),
    FOREIGN KEY (master_id) REFERENCES masters(id)
  );
  CREATE INDEX IF NOT EXISTS idx_clients_master ON clients(master_id);
  CREATE INDEX IF NOT EXISTS idx_clients_telegram ON clients(telegram_id);

  -- Рефералы (привязаны к мастеру)
  CREATE TABLE IF NOT EXISTS referrals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    master_id INTEGER NOT NULL,
    referrer_id INTEGER NOT NULL,
    referred_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    referrer_bonus_used INTEGER DEFAULT 0,
    referred_bonus_used INTEGER DEFAULT 0,
    UNIQUE(master_id, referred_id),
    FOREIGN KEY (master_id) REFERENCES masters(id)
  );
  CREATE INDEX IF NOT EXISTS idx_referrals_master ON referrals(master_id);

  -- Акции (привязаны к мастеру)
  CREATE TABLE IF NOT EXISTS promotions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    master_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    discount_percent INTEGER NOT NULL,
    service_id TEXT,
    starts_at TEXT,
    ends_at TEXT,
    created_at TEXT NOT NULL,
    sent_at TEXT,
    sent_count INTEGER DEFAULT 0,
    FOREIGN KEY (master_id) REFERENCES masters(id)
  );
  CREATE INDEX IF NOT EXISTS idx_promotions_master ON promotions(master_id);

  -- Отписки от акций (привязаны к мастеру)
  CREATE TABLE IF NOT EXISTS promo_optout (
    master_id INTEGER NOT NULL,
    client_id INTEGER NOT NULL,
    PRIMARY KEY (master_id, client_id)
  );

  -- Лист ожидания (привязан к мастеру)
  CREATE TABLE IF NOT EXISTS waitlist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    master_id INTEGER NOT NULL,
    client_id INTEGER NOT NULL,
    client_name TEXT NOT NULL,
    client_username TEXT,
    service_id TEXT NOT NULL,
    preferred_date TEXT,
    created_at TEXT NOT NULL,
    notified_at TEXT,
    expires_at TEXT,
    status TEXT DEFAULT 'waiting',
    FOREIGN KEY (master_id) REFERENCES masters(id)
  );
  CREATE INDEX IF NOT EXISTS idx_waitlist_master ON waitlist(master_id);
  CREATE INDEX IF NOT EXISTS idx_waitlist_service ON waitlist(service_id, status);

  -- Подписки мастеров (YooKassa)
  CREATE TABLE IF NOT EXISTS subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    master_id INTEGER NOT NULL UNIQUE,
    status TEXT DEFAULT 'trial',
    plan TEXT DEFAULT 'basic',
    price INTEGER DEFAULT 1500,
    started_at TEXT,
    expires_at TEXT,
    payment_id TEXT,
    auto_renew INTEGER DEFAULT 1,
    created_at TEXT NOT NULL,
    FOREIGN KEY (master_id) REFERENCES masters(id)
  );
  CREATE INDEX IF NOT EXISTS idx_subscriptions_master ON subscriptions(master_id);
  CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
  CREATE INDEX IF NOT EXISTS idx_subscriptions_expires ON subscriptions(expires_at);
`);

// ═══════════════════════════════════════════════════════════════════════════
// МИГРАЦИЯ — добавляем master_id к существующим данным
// ═══════════════════════════════════════════════════════════════════════════

function runMigrations() {
  // Проверяем нужна ли миграция (есть ли колонка master_id в services)
  const tableInfo = db.prepare("PRAGMA table_info(services)").all() as any[];
  const hasMasterId = tableInfo.some(col => col.name === 'master_id');
  
  if (!hasMasterId) {
    console.log('🔄 Running migration: adding master_id to all tables...');
    
    // Получаем старый masterId из config
    const oldMasterRow = db.prepare("SELECT value FROM config WHERE key = 'masterId'").get() as any;
    const oldMasterId = oldMasterRow ? JSON.parse(oldMasterRow.value) : 0;
    
    if (oldMasterId && oldMasterId > 0) {
      // Получаем имя мастера
      const oldNameRow = db.prepare("SELECT value FROM config WHERE key = 'masterName'").get() as any;
      const oldMasterName = oldNameRow ? JSON.parse(oldNameRow.value) : 'Мастер';
      
      // Создаём мастера из старых данных
      const code = 'm_' + Math.random().toString(36).substring(2, 8);
      db.prepare(`
        INSERT OR IGNORE INTO masters (id, name, code, created_at)
        VALUES (?, ?, ?, ?)
      `).run(oldMasterId, oldMasterName, code, new Date().toISOString());
      
      // Добавляем master_id в существующие таблицы
      try {
        db.exec(`ALTER TABLE services ADD COLUMN master_id INTEGER DEFAULT ${oldMasterId}`);
        db.exec(`ALTER TABLE bookings ADD COLUMN master_id INTEGER DEFAULT ${oldMasterId}`);
        db.exec(`ALTER TABLE blocked_slots ADD COLUMN master_id INTEGER DEFAULT ${oldMasterId}`);
        db.exec(`ALTER TABLE gallery ADD COLUMN master_id INTEGER DEFAULT ${oldMasterId}`);
        db.exec(`ALTER TABLE reviews ADD COLUMN master_id INTEGER DEFAULT ${oldMasterId}`);
        db.exec(`ALTER TABLE promotions ADD COLUMN master_id INTEGER DEFAULT ${oldMasterId}`);
        db.exec(`ALTER TABLE waitlist ADD COLUMN master_id INTEGER DEFAULT ${oldMasterId}`);
        
        // Клиенты — сложнее, нужно добавить telegram_id
        db.exec(`ALTER TABLE clients ADD COLUMN master_id INTEGER DEFAULT ${oldMasterId}`);
        db.exec(`ALTER TABLE clients ADD COLUMN telegram_id INTEGER`);
        db.exec(`UPDATE clients SET telegram_id = id WHERE telegram_id IS NULL`);
        
        // Рефералы
        db.exec(`ALTER TABLE referrals ADD COLUMN master_id INTEGER DEFAULT ${oldMasterId}`);
        
        console.log('✅ Migration complete! Old master ID:', oldMasterId);
      } catch (e: any) {
        // Колонки уже существуют — это ок
        if (!e.message.includes('duplicate column')) {
          console.error('Migration error:', e.message);
        }
      }
    }
  }
}

runMigrations();

// ═══════════════════════════════════════════════════════════════════════════
// CONFIG
// ═══════════════════════════════════════════════════════════════════════════

const defaultConfig: Config = {
  masterId: 0,
  masterName: '',
  workDays: [1, 2, 3, 4, 5, 6],
  workHoursStart: 10,
  workHoursEnd: 20,
  workStart: '10:00',
  workEnd: '20:00',
  slotDuration: 30,
  allowComments: true,
  birthdayEnabled: false,  // по умолчанию выключено — не все хотят делиться ДР
  payment: {
    enabled: false,
    phone: '',
    bankName: '',
    recipientName: '',
    defaultPrepayment: 500
  }
};

function getConfigValue<T>(key: string, defaultValue: T): T {
  const row = db.prepare('SELECT value FROM config WHERE key = ?').get(key) as { value: string } | undefined;
  if (!row) return defaultValue;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return row.value as unknown as T;
  }
}

function setConfigValue<T>(key: string, value: T): void {
  const v = typeof value === 'string' ? value : JSON.stringify(value);
  db.prepare('INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)').run(key, v);
}

export function getConfig(): Config {
  const workHoursStart = getConfigValue('workHoursStart', defaultConfig.workHoursStart);
  const workHoursEnd = getConfigValue('workHoursEnd', defaultConfig.workHoursEnd);
  
  return {
    masterId: getConfigValue('masterId', defaultConfig.masterId),
    masterName: getConfigValue('masterName', defaultConfig.masterName),
    workDays: getConfigValue('workDays', defaultConfig.workDays),
    workHoursStart,
    workHoursEnd,
    workStart: getConfigValue('workStart', `${String(workHoursStart).padStart(2, '0')}:00`),
    workEnd: getConfigValue('workEnd', `${String(workHoursEnd).padStart(2, '0')}:00`),
    slotDuration: getConfigValue('slotDuration', defaultConfig.slotDuration),
    allowComments: getConfigValue('allowComments', defaultConfig.allowComments),
    birthdayEnabled: getConfigValue('birthdayEnabled', defaultConfig.birthdayEnabled),
    payment: getConfigValue('payment', defaultConfig.payment)
  };
}

export function setConfig(updates: Partial<Config>): void {
  for (const [key, value] of Object.entries(updates)) {
    setConfigValue(key, value);
  }
}

export function setPaymentConfig(updates: Partial<PaymentConfig>): void {
  const current = getConfig().payment;
  setConfigValue('payment', { ...current, ...updates });
}

// ═══════════════════════════════════════════════════════════════════════════
// MASTERS (мультитенант)
// ═══════════════════════════════════════════════════════════════════════════

export function createMaster(data: {
  id: number;
  name: string;
  username?: string;
  phone?: string;
}): Master {
  const code = 'm_' + Math.random().toString(36).substring(2, 8);
  const now = new Date().toISOString();
  
  db.prepare(`
    INSERT INTO masters (id, name, username, phone, code, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(data.id, data.name, data.username || null, data.phone || null, code, now);
  
  return getMaster(data.id)!;
}

export function getMaster(id: number): Master | undefined {
  const row = db.prepare('SELECT * FROM masters WHERE id = ?').get(id) as any;
  if (!row) return undefined;
  return rowToMaster(row);
}

export function getMasterByCode(code: string): Master | undefined {
  const row = db.prepare('SELECT * FROM masters WHERE code = ?').get(code) as any;
  if (!row) return undefined;
  return rowToMaster(row);
}

export function getAllMasters(): Master[] {
  return db.prepare('SELECT * FROM masters WHERE active = 1').all().map(rowToMaster);
}

export function updateMaster(id: number, updates: Partial<Omit<Master, 'id' | 'code' | 'createdAt'>>): void {
  const fieldMap: Record<string, string> = {
    workDays: 'work_days',
    workStart: 'work_start',
    workEnd: 'work_end',
    slotDuration: 'slot_duration',
    welcomeMessage: 'welcome_message',
    allowComments: 'allow_comments',
    birthdayEnabled: 'birthday_enabled'
  };
  
  const entries = Object.entries(updates).map(([k, v]) => {
    const dbKey = fieldMap[k] || k;
    let dbValue = v;
    if (k === 'workDays') dbValue = JSON.stringify(v);
    if (typeof v === 'boolean') dbValue = v ? 1 : 0;
    return [dbKey, dbValue];
  });
  
  if (entries.length === 0) return;
  
  const fields = entries.map(([k]) => `${k} = ?`).join(', ');
  const values = entries.map(([, v]) => v);
  
  db.prepare(`UPDATE masters SET ${fields} WHERE id = ?`).run(...values, id);
}

export function updateMasterPayment(masterId: number, payment: Partial<PaymentConfig>): void {
  const updates: Record<string, any> = {};
  if (payment.enabled !== undefined) updates.payment_enabled = payment.enabled ? 1 : 0;
  if (payment.phone !== undefined) updates.payment_phone = payment.phone;
  if (payment.bankName !== undefined) updates.payment_bank = payment.bankName;
  if (payment.recipientName !== undefined) updates.payment_recipient = payment.recipientName;
  if (payment.defaultPrepayment !== undefined) updates.payment_prepayment = payment.defaultPrepayment;
  
  const fields = Object.keys(updates).map(k => `${k} = ?`).join(', ');
  const values = Object.values(updates);
  
  if (fields) {
    db.prepare(`UPDATE masters SET ${fields} WHERE id = ?`).run(...values, masterId);
  }
}

function rowToMaster(row: any): Master {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    phone: row.phone,
    code: row.code,
    workDays: JSON.parse(row.work_days || '[1,2,3,4,5,6]'),
    workStart: row.work_start || '10:00',
    workEnd: row.work_end || '20:00',
    slotDuration: row.slot_duration || 30,
    timezone: row.timezone || 'Europe/Moscow',
    welcomeMessage: row.welcome_message,
    payment: {
      enabled: Boolean(row.payment_enabled),
      phone: row.payment_phone || '',
      bankName: row.payment_bank || '',
      recipientName: row.payment_recipient || '',
      defaultPrepayment: row.payment_prepayment || 500
    },
    allowComments: Boolean(row.allow_comments),
    birthdayEnabled: Boolean(row.birthday_enabled),
    active: Boolean(row.active),
    createdAt: row.created_at
  };
}

// Хелпер: получить Config из Master (для обратной совместимости)
export function getMasterAsConfig(masterId: number): Config {
  const master = getMaster(masterId);
  if (!master) return getConfig(); // fallback к старому конфигу
  
  const [startHour] = master.workStart.split(':').map(Number);
  const [endHour] = master.workEnd.split(':').map(Number);
  
  return {
    masterId: master.id,
    masterName: master.name,
    workDays: master.workDays,
    workHoursStart: startHour,
    workHoursEnd: endHour,
    workStart: master.workStart,
    workEnd: master.workEnd,
    slotDuration: master.slotDuration,
    allowComments: master.allowComments,
    birthdayEnabled: master.birthdayEnabled,
    payment: master.payment
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// SERVICES (мультитенант)
// ═══════════════════════════════════════════════════════════════════════════

function rowToService(row: any): Service {
  return {
    id: row.id,
    masterId: row.master_id,
    name: row.name,
    price: row.price,
    duration: row.duration,
    description: row.description,
    rebookDays: row.rebook_days || 21
  };
}

// 🆕 Получить услуги конкретного мастера
export function getServicesByMaster(masterId: number): Service[] {
  return db.prepare('SELECT * FROM services WHERE master_id = ? AND active = 1').all(masterId).map(rowToService);
}

// Устаревшее (для обратной совместимости) — берёт все активные
export function getServices(): Service[] {
  return db.prepare('SELECT * FROM services WHERE active = 1').all().map(rowToService);
}

export function getService(id: string): Service | undefined {
  const row = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as any;
  if (!row) return undefined;
  return rowToService(row);
}

// 🆕 Добавить услугу с привязкой к мастеру
export function addServiceForMaster(masterId: number, service: Omit<Service, 'masterId'>): void {
  db.prepare(`
    INSERT INTO services (id, master_id, name, price, duration, description, rebook_days)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(service.id, masterId, service.name, service.price, service.duration, service.description || null, service.rebookDays || 21);
}

// Устаревшее (для обратной совместимости)
export function addService(service: Service): void {
  const masterId = service.masterId || getConfig().masterId || 0;
  db.prepare(`
    INSERT INTO services (id, master_id, name, price, duration, description, rebook_days)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(service.id, masterId, service.name, service.price, service.duration, service.description || null, service.rebookDays || 21);
}

export function updateService(id: string, updates: Partial<Service>): void {
  const fieldMap: Record<string, string> = {
    rebookDays: 'rebook_days',
    masterId: 'master_id'
  };
  
  const entries = Object.entries(updates)
    .filter(([k]) => k !== 'id')
    .map(([k, v]) => [fieldMap[k] || k, v]);
  
  if (entries.length === 0) return;
  
  const fields = entries.map(([k]) => `${k} = ?`).join(', ');
  const values = entries.map(([, v]) => v);
  
  db.prepare(`UPDATE services SET ${fields} WHERE id = ?`).run(...values, id);
}

export function deleteService(id: string): void {
  db.prepare('UPDATE services SET active = 0 WHERE id = ?').run(id);
}

export function clearServices(): void {
  db.prepare('DELETE FROM services').run();
}

// ═══════════════════════════════════════════════════════════════════════════
// BOOKINGS (мультитенант)
// ═══════════════════════════════════════════════════════════════════════════

function rowToBooking(row: any): Booking {
  return {
    id: row.id,
    masterId: row.master_id,
    clientId: row.client_id,
    clientName: row.client_name,
    clientUsername: row.client_username,
    serviceId: row.service_id,
    date: row.date,
    time: row.time,
    status: row.status,
    comment: row.comment,
    createdAt: row.created_at,
    reminderSent: Boolean(row.reminder_sent),
    reminder2hSent: Boolean(row.reminder_2h_sent),
    smartReminderSent: Boolean(row.smart_reminder_sent)
  };
}

// 🆕 Получить записи конкретного мастера
export function getBookingsByMaster(masterId: number): Booking[] {
  return db.prepare('SELECT * FROM bookings WHERE master_id = ? ORDER BY date, time').all(masterId).map(rowToBooking);
}

export function getBookings(): Booking[] {
  return db.prepare('SELECT * FROM bookings ORDER BY date, time').all().map(rowToBooking);
}

export function getBooking(id: string): Booking | undefined {
  const row = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
  return row ? rowToBooking(row) : undefined;
}

export function addBooking(booking: Booking): void {
  const masterId = booking.masterId || getConfig().masterId || 0;
  db.prepare(`
    INSERT INTO bookings (id, master_id, client_id, client_name, client_username, service_id, date, time, status, comment, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    booking.id,
    masterId,
    booking.clientId,
    booking.clientName,
    booking.clientUsername || null,
    booking.serviceId,
    booking.date,
    booking.time,
    booking.status,
    booking.comment || null,
    booking.createdAt
  );
}

export function updateBooking(id: string, updates: Partial<Booking>): void {
  const fieldMap: Record<string, string> = {
    masterId: 'master_id',
    clientId: 'client_id',
    clientName: 'client_name',
    clientUsername: 'client_username',
    serviceId: 'service_id',
    reminderSent: 'reminder_sent',
    reminder2hSent: 'reminder_2h_sent',
    smartReminderSent: 'smart_reminder_sent',
    createdAt: 'created_at'
  };
  
  const entries = Object.entries(updates)
    .filter(([k]) => k !== 'id')
    .map(([k, v]) => [fieldMap[k] || k, v]);
    
  if (entries.length === 0) return;
  
  const fields = entries.map(([k]) => `${k} = ?`).join(', ');
  const values = entries.map(([, v]) => typeof v === 'boolean' ? (v ? 1 : 0) : v);
  
  db.prepare(`UPDATE bookings SET ${fields} WHERE id = ?`).run(...values, id);
}

// 🆕 Записи клиента у конкретного мастера
export function getClientBookingsByMaster(masterId: number, clientTelegramId: number): Booking[] {
  return db.prepare(`
    SELECT * FROM bookings 
    WHERE master_id = ? AND client_id = ? AND status IN ('confirmed', 'pending', 'awaiting_payment')
    ORDER BY date, time
  `).all(masterId, clientTelegramId).map(rowToBooking);
}

export function getClientBookings(clientId: number): Booking[] {
  return db.prepare(`
    SELECT * FROM bookings 
    WHERE client_id = ? AND status IN ('confirmed', 'pending', 'awaiting_payment')
    ORDER BY date, time
  `).all(clientId).map(rowToBooking);
}

// 🆕 Ожидающие подтверждения у мастера
export function getPendingBookingsByMaster(masterId: number): Booking[] {
  return db.prepare(`
    SELECT * FROM bookings WHERE master_id = ? AND status = 'pending' ORDER BY created_at
  `).all(masterId).map(rowToBooking);
}

export function getPendingBookings(): Booking[] {
  return db.prepare(`
    SELECT * FROM bookings WHERE status = 'pending' ORDER BY created_at
  `).all().map(rowToBooking);
}

// 🆕 Предстоящие записи у мастера
export function getUpcomingBookingsByMaster(masterId: number): Booking[] {
  const today = new Date().toISOString().slice(0, 10);
  return db.prepare(`
    SELECT * FROM bookings 
    WHERE master_id = ? AND date >= ? AND status IN ('confirmed', 'pending')
    ORDER BY date, time
  `).all(masterId, today).map(rowToBooking);
}

export function getUpcomingBookings(): Booking[] {
  const today = new Date().toISOString().slice(0, 10);
  return db.prepare(`
    SELECT * FROM bookings 
    WHERE date >= ? AND status IN ('confirmed', 'pending')
    ORDER BY date, time
  `).all(today).map(rowToBooking);
}

// 🆕 Записи на дату у мастера
export function getBookingsForDateByMaster(masterId: number, date: string): Booking[] {
  return db.prepare(`
    SELECT * FROM bookings 
    WHERE master_id = ? AND date = ? AND status IN ('confirmed', 'pending', 'awaiting_payment')
    ORDER BY time
  `).all(masterId, date).map(rowToBooking);
}

export function getBookingsForDate(date: string): Booking[] {
  return db.prepare(`
    SELECT * FROM bookings 
    WHERE date = ? AND status IN ('confirmed', 'pending', 'awaiting_payment')
    ORDER BY time
  `).all(date).map(rowToBooking);
}

// Получить завершённые записи, которым пора отправить умное напоминание
export function getBookingsNeedingSmartReminder(): Array<Booking & { rebookDays: number }> {
  // Берём completed записи без отправленного smart reminder
  // Джойним с services чтобы получить rebookDays
  const rows = db.prepare(`
    SELECT b.*, s.rebook_days 
    FROM bookings b
    JOIN services s ON b.service_id = s.id
    WHERE b.status = 'completed' 
      AND b.smart_reminder_sent = 0
      AND s.rebook_days IS NOT NULL
  `).all() as any[];
  
  const now = new Date();
  
  return rows
    .map(row => ({
      ...rowToBooking(row),
      rebookDays: row.rebook_days || 21
    }))
    .filter(booking => {
      // Проверяем прошло ли достаточно дней
      const bookingDate = new Date(booking.date);
      const daysSince = Math.floor((now.getTime() - bookingDate.getTime()) / (1000 * 60 * 60 * 24));
      // Напоминаем когда прошло rebookDays (можно добавить буфер +1-2 дня)
      return daysSince >= booking.rebookDays;
    });
}

// Получить последний завершённый визит клиента
export function getLastCompletedBooking(clientId: number): Booking | undefined {
  const row = db.prepare(`
    SELECT * FROM bookings 
    WHERE client_id = ? AND status = 'completed'
    ORDER BY date DESC, time DESC
    LIMIT 1
  `).get(clientId);
  return row ? rowToBooking(row) : undefined;
}

// Проверить есть ли у клиента активная запись на услугу
export function hasActiveBookingForService(clientId: number, serviceId: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  const row = db.prepare(`
    SELECT 1 FROM bookings 
    WHERE client_id = ? 
      AND service_id = ?
      AND date >= ?
      AND status IN ('confirmed', 'pending', 'awaiting_payment')
    LIMIT 1
  `).get(clientId, serviceId, today);
  return Boolean(row);
}

// ═══════════════════════════════════════════════════════════════════════════
// BLOCKED SLOTS
// ═══════════════════════════════════════════════════════════════════════════

export function addBlockedSlot(date: string, time?: string, reason?: string): void {
  db.prepare(`
    INSERT OR IGNORE INTO blocked_slots (date, time, reason) VALUES (?, ?, ?)
  `).run(date, time || null, reason || null);
}

export function removeBlockedSlot(date: string, time?: string): void {
  if (time) {
    db.prepare('DELETE FROM blocked_slots WHERE date = ? AND time = ?').run(date, time);
  } else {
    db.prepare('DELETE FROM blocked_slots WHERE date = ? AND time IS NULL').run(date);
  }
}

export function getBlockedSlots(): { date: string; time?: string; reason?: string }[] {
  return db.prepare('SELECT date, time, reason FROM blocked_slots').all() as any[];
}

export function isSlotBlocked(date: string, time: string): boolean {
  const row = db.prepare(`
    SELECT 1 FROM blocked_slots 
    WHERE date = ? AND (time IS NULL OR time = ?)
  `).get(date, time);
  return Boolean(row);
}

// ═══════════════════════════════════════════════════════════════════════════
// STATS
// ═══════════════════════════════════════════════════════════════════════════

export function getStats() {
  const total = db.prepare('SELECT COUNT(*) as c FROM bookings').get() as { c: number };
  const completed = db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status = 'completed'").get() as { c: number };
  const cancelled = db.prepare("SELECT COUNT(*) as c FROM bookings WHERE status = 'cancelled'").get() as { c: number };

  const revenue = db.prepare(`
    SELECT COALESCE(SUM(s.price), 0) as total
    FROM bookings b
    JOIN services s ON b.service_id = s.id
    WHERE b.status = 'completed'
  `).get() as { total: number };

  return {
    totalBookings: total.c,
    completedBookings: completed.c,
    cancelledBookings: cancelled.c,
    totalRevenue: revenue.total
  };
}

export interface PeriodStats {
  total: number;
  completed: number;
  cancelled: number;
  revenue: number;
  avgCheck: number;
  conversion: number;
  topService?: string;
  comparison?: { revenue: number; bookings: number };
}

export function getStatsByPeriod(masterId: number, period: 'today' | 'week' | 'month' | 'all'): PeriodStats {
  // Calculate date range
  const now = new Date();
  let startDate: string;
  let prevStartDate: string;
  let prevEndDate: string;

  switch (period) {
    case 'today':
      startDate = now.toISOString().slice(0, 10);
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      prevStartDate = yesterday.toISOString().slice(0, 10);
      prevEndDate = yesterday.toISOString().slice(0, 10);
      break;
    case 'week':
      const weekAgo = new Date(now);
      weekAgo.setDate(weekAgo.getDate() - 7);
      startDate = weekAgo.toISOString().slice(0, 10);
      const twoWeeksAgo = new Date(now);
      twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
      prevStartDate = twoWeeksAgo.toISOString().slice(0, 10);
      prevEndDate = weekAgo.toISOString().slice(0, 10);
      break;
    case 'month':
      const monthAgo = new Date(now);
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      startDate = monthAgo.toISOString().slice(0, 10);
      const twoMonthsAgo = new Date(now);
      twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
      prevStartDate = twoMonthsAgo.toISOString().slice(0, 10);
      prevEndDate = monthAgo.toISOString().slice(0, 10);
      break;
    case 'all':
    default:
      startDate = '2020-01-01';
      prevStartDate = '';
      prevEndDate = '';
      break;
  }

  const dateCondition = period === 'all' ? '' : `AND b.date >= '${startDate}'`;

  // Current period stats
  const total = db.prepare(`
    SELECT COUNT(*) as c FROM bookings b
    JOIN services s ON b.service_id = s.id
    WHERE s.master_id = ? ${dateCondition}
  `).get(masterId) as { c: number };

  const completed = db.prepare(`
    SELECT COUNT(*) as c FROM bookings b
    JOIN services s ON b.service_id = s.id
    WHERE s.master_id = ? AND b.status = 'completed' ${dateCondition}
  `).get(masterId) as { c: number };

  const cancelled = db.prepare(`
    SELECT COUNT(*) as c FROM bookings b
    JOIN services s ON b.service_id = s.id
    WHERE s.master_id = ? AND b.status = 'cancelled' ${dateCondition}
  `).get(masterId) as { c: number };

  const revenue = db.prepare(`
    SELECT COALESCE(SUM(s.price), 0) as total
    FROM bookings b
    JOIN services s ON b.service_id = s.id
    WHERE s.master_id = ? AND b.status = 'completed' ${dateCondition}
  `).get(masterId) as { total: number };

  // Top service
  const topServiceRow = db.prepare(`
    SELECT s.name, COUNT(*) as cnt
    FROM bookings b
    JOIN services s ON b.service_id = s.id
    WHERE s.master_id = ? AND b.status = 'completed' ${dateCondition}
    GROUP BY s.id
    ORDER BY cnt DESC
    LIMIT 1
  `).get(masterId) as { name: string; cnt: number } | undefined;

  // Calculate avg check and conversion
  const avgCheck = completed.c > 0 ? Math.round(revenue.total / completed.c) : 0;
  const conversion = total.c > 0 ? Math.round((completed.c / total.c) * 100) : 0;

  // Previous period comparison (only for non-all periods)
  let comparison: { revenue: number; bookings: number } | undefined;
  if (period !== 'all' && prevStartDate && prevEndDate) {
    const prevTotal = db.prepare(`
      SELECT COUNT(*) as c FROM bookings b
      JOIN services s ON b.service_id = s.id
      WHERE s.master_id = ? AND b.date >= ? AND b.date <= ?
    `).get(masterId, prevStartDate, prevEndDate) as { c: number };

    const prevRevenue = db.prepare(`
      SELECT COALESCE(SUM(s.price), 0) as total
      FROM bookings b
      JOIN services s ON b.service_id = s.id
      WHERE s.master_id = ? AND b.status = 'completed' AND b.date >= ? AND b.date <= ?
    `).get(masterId, prevStartDate, prevEndDate) as { total: number };

    comparison = {
      revenue: prevRevenue.total,
      bookings: prevTotal.c
    };
  }

  return {
    total: total.c,
    completed: completed.c,
    cancelled: cancelled.c,
    revenue: revenue.total,
    avgCheck,
    conversion,
    topService: topServiceRow?.name,
    comparison
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// GALLERY
// ═══════════════════════════════════════════════════════════════════════════

export interface GalleryItem {
  id: number;
  masterId?: number;
  fileId: string;
  caption?: string;
  serviceId?: string;
  createdAt: string;
  sortOrder: number;
}

// 🆕 Добавить фото в галерею мастера
export function addGalleryItemForMaster(masterId: number, fileId: string, caption?: string, serviceId?: string): number {
  const result = db.prepare(`
    INSERT INTO gallery (master_id, file_id, caption, service_id, created_at, sort_order)
    VALUES (?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM gallery WHERE master_id = ?))
  `).run(masterId, fileId, caption || null, serviceId || null, new Date().toISOString(), masterId);
  return result.lastInsertRowid as number;
}

// Устаревшее (для обратной совместимости)
export function addGalleryItem(fileId: string, caption?: string, serviceId?: string): number {
  const result = db.prepare(`
    INSERT INTO gallery (file_id, caption, service_id, created_at, sort_order)
    VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM gallery))
  `).run(fileId, caption || null, serviceId || null, new Date().toISOString());
  return result.lastInsertRowid as number;
}

// 🆕 Получить галерею конкретного мастера
export function getGalleryByMaster(masterId: number, serviceId?: string): GalleryItem[] {
  let query = 'SELECT * FROM gallery WHERE master_id = ?';
  const params: (number | string)[] = [masterId];
  
  if (serviceId) {
    query += ' AND service_id = ?';
    params.push(serviceId);
  }
  
  query += ' ORDER BY sort_order DESC, id DESC';
  
  return db.prepare(query).all(...params).map((row: any) => ({
    id: row.id,
    masterId: row.master_id,
    fileId: row.file_id,
    caption: row.caption,
    serviceId: row.service_id,
    createdAt: row.created_at,
    sortOrder: row.sort_order
  }));
}

// Устаревшее (для обратной совместимости)
export function getGallery(serviceId?: string): GalleryItem[] {
  let query = 'SELECT * FROM gallery';
  const params: string[] = [];
  
  if (serviceId) {
    query += ' WHERE service_id = ?';
    params.push(serviceId);
  }
  
  query += ' ORDER BY sort_order DESC, id DESC';
  
  return db.prepare(query).all(...params).map((row: any) => ({
    id: row.id,
    masterId: row.master_id,
    fileId: row.file_id,
    caption: row.caption,
    serviceId: row.service_id,
    createdAt: row.created_at,
    sortOrder: row.sort_order
  }));
}

export function deleteGalleryItem(id: number): void {
  db.prepare('DELETE FROM gallery WHERE id = ?').run(id);
}

// 🆕 Количество фото у мастера
export function getGalleryCountByMaster(masterId: number): number {
  const row = db.prepare('SELECT COUNT(*) as c FROM gallery WHERE master_id = ?').get(masterId) as { c: number };
  return row.c;
}

// Устаревшее (для обратной совместимости)
export function getGalleryCount(): number {
  const row = db.prepare('SELECT COUNT(*) as c FROM gallery').get() as { c: number };
  return row.c;
}

// ═══════════════════════════════════════════════════════════════════════════
// REVIEWS
// ═══════════════════════════════════════════════════════════════════════════

export interface Review {
  id: number;
  masterId?: number;
  bookingId?: string;
  clientId: number;
  clientName: string;
  rating: number;
  text?: string;
  createdAt: string;
  visible: boolean;
}

// 🆕 Добавить отзыв для мастера
export function addReviewForMaster(masterId: number, review: Omit<Review, 'id' | 'createdAt' | 'visible' | 'masterId'>): number {
  const result = db.prepare(`
    INSERT INTO reviews (master_id, booking_id, client_id, client_name, rating, text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    masterId,
    review.bookingId || null,
    review.clientId,
    review.clientName,
    review.rating,
    review.text || null,
    new Date().toISOString()
  );
  return result.lastInsertRowid as number;
}

// Устаревшее (для обратной совместимости)
export function addReview(review: Omit<Review, 'id' | 'createdAt' | 'visible'>): number {
  const result = db.prepare(`
    INSERT INTO reviews (booking_id, client_id, client_name, rating, text, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    review.bookingId || null,
    review.clientId,
    review.clientName,
    review.rating,
    review.text || null,
    new Date().toISOString()
  );
  return result.lastInsertRowid as number;
}

// 🆕 Получить отзывы конкретного мастера
export function getReviewsByMaster(masterId: number, onlyVisible = true): Review[] {
  const query = onlyVisible
    ? 'SELECT * FROM reviews WHERE master_id = ? AND visible = 1 ORDER BY created_at DESC'
    : 'SELECT * FROM reviews WHERE master_id = ? ORDER BY created_at DESC';
  
  return db.prepare(query).all(masterId).map((row: any) => ({
    id: row.id,
    masterId: row.master_id,
    bookingId: row.booking_id,
    clientId: row.client_id,
    clientName: row.client_name,
    rating: row.rating,
    text: row.text,
    createdAt: row.created_at,
    visible: Boolean(row.visible)
  }));
}

// Устаревшее (для обратной совместимости)
export function getReviews(onlyVisible = true): Review[] {
  const query = onlyVisible
    ? 'SELECT * FROM reviews WHERE visible = 1 ORDER BY created_at DESC'
    : 'SELECT * FROM reviews ORDER BY created_at DESC';
  
  return db.prepare(query).all().map((row: any) => ({
    id: row.id,
    masterId: row.master_id,
    bookingId: row.booking_id,
    clientId: row.client_id,
    clientName: row.client_name,
    rating: row.rating,
    text: row.text,
    createdAt: row.created_at,
    visible: Boolean(row.visible)
  }));
}

// 🆕 Количество отзывов у мастера
export function getReviewsCountByMaster(masterId: number): number {
  const row = db.prepare('SELECT COUNT(*) as c FROM reviews WHERE master_id = ? AND visible = 1').get(masterId) as { c: number };
  return row.c;
}

// Устаревшее (для обратной совместимости)
export function getReviewsCount(): number {
  const row = db.prepare('SELECT COUNT(*) as c FROM reviews WHERE visible = 1').get() as { c: number };
  return row.c;
}

// 🆕 Средний рейтинг мастера
export function getAverageRatingByMaster(masterId: number): number {
  const row = db.prepare('SELECT AVG(rating) as avg FROM reviews WHERE master_id = ? AND visible = 1').get(masterId) as { avg: number | null };
  return row.avg ? Math.round(row.avg * 10) / 10 : 0;
}

// Устаревшее (для обратной совместимости)
export function getAverageRating(): number {
  const row = db.prepare('SELECT AVG(rating) as avg FROM reviews WHERE visible = 1').get() as { avg: number | null };
  return row.avg ? Math.round(row.avg * 10) / 10 : 0;
}

export function toggleReviewVisibility(id: number): void {
  db.prepare('UPDATE reviews SET visible = NOT visible WHERE id = ?').run(id);
}

export function deleteReview(id: number): void {
  db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
}

export function getCompletedBookingsWithoutReview(clientId: number): Booking[] {
  // Записи завершённые, без отзыва
  return db.prepare(`
    SELECT b.* FROM bookings b
    LEFT JOIN reviews r ON b.id = r.booking_id
    WHERE b.client_id = ? 
      AND b.status = 'completed'
      AND r.id IS NULL
    ORDER BY b.date DESC, b.time DESC
    LIMIT 1
  `).all(clientId).map(rowToBooking);
}

// ═══════════════════════════════════════════════════════════════════════════
// CLIENTS (мультитенант — Client импортирован из types.ts)
// ═══════════════════════════════════════════════════════════════════════════

function rowToClient(row: any): Client {
  return {
    id: row.id,
    masterId: row.master_id,
    telegramId: row.telegram_id || row.id,
    name: row.name,
    username: row.username,
    phone: row.phone,
    birthday: row.birthday,
    createdAt: row.created_at,
    lastVisit: row.last_visit,
    referralCode: row.referral_code,
    referredBy: row.referred_by,
    referralBonusPercent: row.referral_bonus_percent || 0,
    visitsCount: row.visits_count || 0,
    birthdayGreetedYear: row.birthday_greeted_year,
    noshowCount: row.noshow_count || 0,
    blacklisted: Boolean(row.blacklisted),
    requirePrepay: Boolean(row.require_prepay)
  };
}

// 🆕 Получить клиента у конкретного мастера
export function getClientByMaster(masterId: number, telegramId: number): Client | undefined {
  const row = db.prepare('SELECT * FROM clients WHERE master_id = ? AND telegram_id = ?').get(masterId, telegramId) as any;
  if (!row) return undefined;
  return rowToClient(row);
}

// Устаревшее (для обратной совместимости) — ищет по id как telegram_id
export function getClient(id: number): Client | undefined {
  // Сначала пробуем найти по telegram_id
  let row = db.prepare('SELECT * FROM clients WHERE telegram_id = ?').get(id) as any;
  // Если не найдено — пробуем по id (старая схема)
  if (!row) {
    row = db.prepare('SELECT * FROM clients WHERE id = ?').get(id) as any;
  }
  if (!row) return undefined;
  return rowToClient(row);
}

// 🆕 Создать/обновить клиента у мастера
export function upsertClientForMaster(masterId: number, client: { telegramId: number; name: string; username?: string; phone?: string; birthday?: string }): Client {
  const existing = getClientByMaster(masterId, client.telegramId);
  
  if (existing) {
    const updates: string[] = [];
    const values: any[] = [];
    
    if (client.name) { updates.push('name = ?'); values.push(client.name); }
    if (client.username !== undefined) { updates.push('username = ?'); values.push(client.username); }
    if (client.phone !== undefined) { updates.push('phone = ?'); values.push(client.phone); }
    if (client.birthday !== undefined) { updates.push('birthday = ?'); values.push(client.birthday); }
    
    if (updates.length > 0) {
      values.push(existing.id);
      db.prepare(`UPDATE clients SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }
    return getClientByMaster(masterId, client.telegramId)!;
  } else {
    db.prepare(`
      INSERT INTO clients (master_id, telegram_id, name, username, phone, birthday, created_at, visits_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      masterId,
      client.telegramId,
      client.name,
      client.username || null,
      client.phone || null,
      client.birthday || null,
      new Date().toISOString()
    );
    return getClientByMaster(masterId, client.telegramId)!;
  }
}

// Устаревшее (для обратной совместимости)
export function upsertClient(client: Partial<Client> & { id: number; name: string }): void {
  const existing = getClient(client.id);
  
  if (existing) {
    const updates: string[] = [];
    const values: any[] = [];
    
    if (client.name) { updates.push('name = ?'); values.push(client.name); }
    if (client.username !== undefined) { updates.push('username = ?'); values.push(client.username); }
    if (client.phone !== undefined) { updates.push('phone = ?'); values.push(client.phone); }
    if (client.birthday !== undefined) { updates.push('birthday = ?'); values.push(client.birthday); }
    if (client.lastVisit !== undefined) { updates.push('last_visit = ?'); values.push(client.lastVisit); }
    if (client.visitsCount !== undefined) { updates.push('visits_count = ?'); values.push(client.visitsCount); }
    if (client.birthdayGreetedYear !== undefined) { updates.push('birthday_greeted_year = ?'); values.push(client.birthdayGreetedYear); }
    
    if (updates.length > 0) {
      values.push(client.id);
      db.prepare(`UPDATE clients SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }
  } else {
    db.prepare(`
      INSERT INTO clients (id, name, username, phone, birthday, created_at, visits_count)
      VALUES (?, ?, ?, ?, ?, ?, 0)
    `).run(
      client.id,
      client.name,
      client.username || null,
      client.phone || null,
      client.birthday || null,
      new Date().toISOString()
    );
  }
}

export function setClientBirthday(clientId: number, birthday: string): void {
  db.prepare('UPDATE clients SET birthday = ? WHERE id = ?').run(birthday, clientId);
}

export function markBirthdayGreeted(clientId: number, year: number): void {
  db.prepare('UPDATE clients SET birthday_greeted_year = ? WHERE id = ?').run(year, clientId);
}

export function getTodayBirthdays(): Client[] {
  const today = new Date();
  const monthDay = `${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const currentYear = today.getFullYear();
  
  return db.prepare(`
    SELECT * FROM clients 
    WHERE birthday = ? 
      AND (birthday_greeted_year IS NULL OR birthday_greeted_year < ?)
  `).all(monthDay, currentYear).map((row: any) => ({
    id: row.id,
    name: row.name,
    username: row.username,
    phone: row.phone,
    birthday: row.birthday,
    createdAt: row.created_at,
    lastVisit: row.last_visit,
    visitsCount: row.visits_count,
    birthdayGreetedYear: row.birthday_greeted_year,
    referralCode: row.referral_code,
    referredBy: row.referred_by,
    referralBonusPercent: row.referral_bonus_percent || 0,
    noshowCount: row.noshow_count || 0,
    blacklisted: Boolean(row.blacklisted),
    requirePrepay: Boolean(row.require_prepay)
  }));
}

export function getClientsCount(): number {
  const row = db.prepare('SELECT COUNT(*) as c FROM clients').get() as { c: number };
  return row.c;
}

// ═══════════════════════════════════════════════════════════════════════════
// MIGRATION FROM JSON (if exists)
// ═══════════════════════════════════════════════════════════════════════════

export function migrateFromJson(): boolean {
  const jsonPath = join(dataDir, 'data.json');
  if (!existsSync(jsonPath)) return false;
  
  try {
    const fs = require('fs');
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
    
    // Migrate config
    if (data.config) {
      for (const [key, value] of Object.entries(data.config)) {
        setConfigValue(key, value);
      }
    }
    
    // Migrate services
    if (data.services) {
      for (const s of data.services) {
        try { addService(s); } catch {}
      }
    }
    
    // Migrate bookings
    if (data.bookings) {
      for (const b of data.bookings) {
        try { addBooking(b); } catch {}
      }
    }
    
    // Rename old file
    fs.renameSync(jsonPath, join(dataDir, 'data.json.bak'));
    console.log('✅ Migrated from JSON to SQLite');
    return true;
  } catch (e) {
    console.error('Migration failed:', e);
    return false;
  }
}

// Run migration on load
migrateFromJson();

// Schema migrations
function runSchemaMigrations() {
  // Add rebook_days column if not exists
  const svcColumns = db.prepare("PRAGMA table_info(services)").all() as { name: string }[];
  if (!svcColumns.some(c => c.name === 'rebook_days')) {
    db.exec('ALTER TABLE services ADD COLUMN rebook_days INTEGER DEFAULT 21');
    console.log('✅ Added rebook_days column to services');
  }
  
  // Add smart_reminder_sent column if not exists
  const bookingColumns = db.prepare("PRAGMA table_info(bookings)").all() as { name: string }[];
  if (!bookingColumns.some(c => c.name === 'smart_reminder_sent')) {
    db.exec('ALTER TABLE bookings ADD COLUMN smart_reminder_sent INTEGER DEFAULT 0');
    console.log('✅ Added smart_reminder_sent column to bookings');
  }
  
  // Add referral columns to clients
  const clientColumns = db.prepare("PRAGMA table_info(clients)").all() as { name: string }[];
  if (!clientColumns.some(c => c.name === 'referral_code')) {
    db.exec('ALTER TABLE clients ADD COLUMN referral_code TEXT UNIQUE');
    db.exec('ALTER TABLE clients ADD COLUMN referred_by INTEGER');
    db.exec('ALTER TABLE clients ADD COLUMN referral_bonus_percent INTEGER DEFAULT 0');
    console.log('✅ Added referral columns to clients');
  }
  
  // Create referrals table if not exists
  db.exec(`
    CREATE TABLE IF NOT EXISTS referrals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      referrer_id INTEGER NOT NULL,
      referred_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      referrer_bonus_used INTEGER DEFAULT 0,
      referred_bonus_used INTEGER DEFAULT 0,
      UNIQUE(referred_id)
    );
    CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_id);
  `);

  // === PHASE 3: Protection from losses ===
  
  // Add no-show tracking to clients
  if (!clientColumns.some(c => c.name === 'noshow_count')) {
    db.exec('ALTER TABLE clients ADD COLUMN noshow_count INTEGER DEFAULT 0');
    db.exec('ALTER TABLE clients ADD COLUMN blacklisted INTEGER DEFAULT 0');
    db.exec('ALTER TABLE clients ADD COLUMN require_prepay INTEGER DEFAULT 0');
    console.log('✅ Added no-show tracking columns to clients');
  }
  
  // Add day confirmation to bookings
  if (!bookingColumns.some(c => c.name === 'day_confirm_sent')) {
    db.exec('ALTER TABLE bookings ADD COLUMN day_confirm_sent INTEGER DEFAULT 0');
    db.exec('ALTER TABLE bookings ADD COLUMN day_confirmed INTEGER');
    console.log('✅ Added day confirmation columns to bookings');
  }
  
  // Create waitlist table if not exists
  db.exec(`
    CREATE TABLE IF NOT EXISTS waitlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL,
      client_name TEXT NOT NULL,
      client_username TEXT,
      service_id TEXT NOT NULL,
      preferred_date TEXT,
      created_at TEXT NOT NULL,
      notified_at TEXT,
      expires_at TEXT,
      status TEXT DEFAULT 'waiting'
    );
    CREATE INDEX IF NOT EXISTS idx_waitlist_service ON waitlist(service_id, status);
    CREATE INDEX IF NOT EXISTS idx_waitlist_client ON waitlist(client_id);
  `);
}

runSchemaMigrations();

// ═══════════════════════════════════════════════════════════════════════════
// REFERRALS
// ═══════════════════════════════════════════════════════════════════════════

// Генерация уникального реферального кода (включает masterId для мультитенанта)
export function generateReferralCode(masterId: number, clientDbId: number): string {
  return `ref_${masterId.toString(36)}_${clientDbId.toString(36)}`;
}

// 🆕 Получить или создать реферальный код клиента у мастера
export function getOrCreateReferralCodeByMaster(masterId: number, telegramId: number): string {
  const client = getClientByMaster(masterId, telegramId);
  if (!client) return '';
  if (client.referralCode) return client.referralCode;
  
  const code = generateReferralCode(masterId, client.id);
  db.prepare('UPDATE clients SET referral_code = ? WHERE id = ?').run(code, client.id);
  return code;
}

// Устаревшее (для обратной совместимости)
export function getOrCreateReferralCode(clientId: number): string {
  const client = getClient(clientId);
  if (client?.referralCode) return client.referralCode;
  
  const code = `ref_${clientId.toString(36)}`;
  db.prepare('UPDATE clients SET referral_code = ? WHERE id = ?').run(code, clientId);
  return code;
}

// Найти клиента по реферальному коду
export function getClientByReferralCode(code: string): Client | undefined {
  const row = db.prepare('SELECT * FROM clients WHERE referral_code = ?').get(code) as any;
  if (!row) return undefined;
  return rowToClient(row);
}

// 🆕 Создать реферальную связь у мастера
export function createReferralByMaster(masterId: number, referrerClientId: number, referredClientId: number): boolean {
  try {
    db.prepare(`
      INSERT INTO referrals (master_id, referrer_id, referred_id, created_at)
      VALUES (?, ?, ?, ?)
    `).run(masterId, referrerClientId, referredClientId, new Date().toISOString());
    
    // Отмечаем кто привёл нового клиента
    db.prepare('UPDATE clients SET referred_by = ? WHERE id = ?').run(referrerClientId, referredClientId);
    
    // Даём бонус обоим (10% скидка)
    const bonusPercent = 10;
    db.prepare('UPDATE clients SET referral_bonus_percent = referral_bonus_percent + ? WHERE id IN (?, ?)')
      .run(bonusPercent, referrerClientId, referredClientId);
    
    return true;
  } catch {
    return false; // Уже есть связь
  }
}

// Устаревшее (для обратной совместимости)
export function createReferral(referrerId: number, referredId: number): boolean {
  try {
    db.prepare(`
      INSERT INTO referrals (referrer_id, referred_id, created_at)
      VALUES (?, ?, ?)
    `).run(referrerId, referredId, new Date().toISOString());
    
    // Отмечаем кто привёл нового клиента
    db.prepare('UPDATE clients SET referred_by = ? WHERE id = ?').run(referrerId, referredId);
    
    // Даём бонус обоим (10% скидка)
    const bonusPercent = 10;
    db.prepare('UPDATE clients SET referral_bonus_percent = referral_bonus_percent + ? WHERE id IN (?, ?)')
      .run(bonusPercent, referrerId, referredId);
    
    return true;
  } catch {
    return false; // Уже есть связь
  }
}

// 🆕 Получить количество приглашённых клиентом у мастера
export function getReferralCountByMaster(masterId: number, clientDbId: number): number {
  const row = db.prepare('SELECT COUNT(*) as c FROM referrals WHERE master_id = ? AND referrer_id = ?').get(masterId, clientDbId) as { c: number };
  return row.c;
}

// Устаревшее (для обратной совместимости)
export function getReferralCount(clientId: number): number {
  const row = db.prepare('SELECT COUNT(*) as c FROM referrals WHERE referrer_id = ?').get(clientId) as { c: number };
  return row.c;
}

// Получить список приглашённых
export function getReferrals(clientId: number): Array<{ id: number; name: string; createdAt: string }> {
  return db.prepare(`
    SELECT c.id, c.name, r.created_at
    FROM referrals r
    JOIN clients c ON r.referred_id = c.id
    WHERE r.referrer_id = ?
    ORDER BY r.created_at DESC
  `).all(clientId) as any[];
}

// Использовать реферальный бонус (обнулить после использования)
export function useReferralBonus(clientId: number): number {
  const client = getClient(clientId);
  const bonus = client?.referralBonusPercent || 0;
  if (bonus > 0) {
    db.prepare('UPDATE clients SET referral_bonus_percent = 0 WHERE id = ?').run(clientId);
  }
  return bonus;
}

// 🆕 Получить бонус клиента у мастера
export function getReferralBonusByMaster(masterId: number, telegramId: number): number {
  const client = getClientByMaster(masterId, telegramId);
  return client?.referralBonusPercent || 0;
}

// Устаревшее (для обратной совместимости)
export function getReferralBonus(clientId: number): number {
  const client = getClient(clientId);
  return client?.referralBonusPercent || 0;
}

// 🆕 Топ рефереров для статистики мастера
export function getTopReferrersByMaster(masterId: number, limit: number = 5): Array<{ id: number; name: string; count: number }> {
  return db.prepare(`
    SELECT c.id, c.name, COUNT(r.id) as count
    FROM clients c
    JOIN referrals r ON c.id = r.referrer_id AND r.master_id = ?
    WHERE c.master_id = ?
    GROUP BY c.id
    ORDER BY count DESC
    LIMIT ?
  `).all(masterId, masterId, limit) as any[];
}

// Устаревшее (для обратной совместимости)
export function getTopReferrers(limit: number = 5): Array<{ id: number; name: string; count: number }> {
  return db.prepare(`
    SELECT c.id, c.name, COUNT(r.id) as count
    FROM clients c
    JOIN referrals r ON c.id = r.referrer_id
    GROUP BY c.id
    ORDER BY count DESC
    LIMIT ?
  `).all(limit) as any[];
}

// ═══════════════════════════════════════════════════════════════════════════
// PROMOTIONS
// ═══════════════════════════════════════════════════════════════════════════

export interface Promotion {
  id: number;
  masterId?: number;
  title: string;
  description?: string;
  discountPercent: number;
  serviceId?: string;
  startsAt?: string;
  endsAt?: string;
  createdAt: string;
  sentAt?: string;
  sentCount: number;
}

// 🆕 Создать акцию для мастера
export function createPromotionForMaster(masterId: number, promo: Omit<Promotion, 'id' | 'createdAt' | 'sentAt' | 'sentCount' | 'masterId'>): number {
  const result = db.prepare(`
    INSERT INTO promotions (master_id, title, description, discount_percent, service_id, starts_at, ends_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    masterId,
    promo.title,
    promo.description || null,
    promo.discountPercent,
    promo.serviceId || null,
    promo.startsAt || null,
    promo.endsAt || null,
    new Date().toISOString()
  );
  return result.lastInsertRowid as number;
}

// Устаревшее (для обратной совместимости)
export function createPromotion(promo: Omit<Promotion, 'id' | 'createdAt' | 'sentAt' | 'sentCount'>): number {
  const result = db.prepare(`
    INSERT INTO promotions (title, description, discount_percent, service_id, starts_at, ends_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    promo.title,
    promo.description || null,
    promo.discountPercent,
    promo.serviceId || null,
    promo.startsAt || null,
    promo.endsAt || null,
    new Date().toISOString()
  );
  return result.lastInsertRowid as number;
}

export function getPromotion(id: number): Promotion | undefined {
  const row = db.prepare('SELECT * FROM promotions WHERE id = ?').get(id) as any;
  if (!row) return undefined;
  return {
    id: row.id,
    masterId: row.master_id,
    title: row.title,
    description: row.description,
    discountPercent: row.discount_percent,
    serviceId: row.service_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    createdAt: row.created_at,
    sentAt: row.sent_at,
    sentCount: row.sent_count || 0
  };
}

// 🆕 Получить акции конкретного мастера
export function getPromotionsByMaster(masterId: number, limit: number = 10): Promotion[] {
  return db.prepare('SELECT * FROM promotions WHERE master_id = ? ORDER BY created_at DESC LIMIT ?').all(masterId, limit).map((row: any) => ({
    id: row.id,
    masterId: row.master_id,
    title: row.title,
    description: row.description,
    discountPercent: row.discount_percent,
    serviceId: row.service_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    createdAt: row.created_at,
    sentAt: row.sent_at,
    sentCount: row.sent_count || 0
  }));
}

// Устаревшее (для обратной совместимости)
export function getPromotions(limit: number = 10): Promotion[] {
  return db.prepare('SELECT * FROM promotions ORDER BY created_at DESC LIMIT ?').all(limit).map((row: any) => ({
    id: row.id,
    masterId: row.master_id,
    title: row.title,
    description: row.description,
    discountPercent: row.discount_percent,
    serviceId: row.service_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    createdAt: row.created_at,
    sentAt: row.sent_at,
    sentCount: row.sent_count || 0
  }));
}

export function markPromotionSent(id: number, count: number): void {
  db.prepare('UPDATE promotions SET sent_at = ?, sent_count = ? WHERE id = ?')
    .run(new Date().toISOString(), count, id);
}

export function deletePromotion(id: number): void {
  db.prepare('DELETE FROM promotions WHERE id = ?').run(id);
}

// 🆕 Получить клиентов мастера для рассылки (кто не отписался)
export function getClientsForPromoByMaster(masterId: number): Array<{ id: number; telegramId: number; name: string }> {
  return db.prepare(`
    SELECT c.id, c.telegram_id, c.name FROM clients c
    WHERE c.master_id = ? 
      AND c.id NOT IN (SELECT client_id FROM promo_optout WHERE master_id = ?)
  `).all(masterId, masterId).map((row: any) => ({
    id: row.id,
    telegramId: row.telegram_id || row.id,
    name: row.name
  }));
}

// Устаревшее (для обратной совместимости)
export function getClientsForPromo(): Array<{ id: number; name: string }> {
  return db.prepare(`
    SELECT c.id, c.name FROM clients c
    WHERE c.id NOT IN (SELECT client_id FROM promo_optout)
  `).all() as any[];
}

// 🆕 Отписаться от акций у конкретного мастера
export function optOutPromoByMaster(masterId: number, clientId: number): void {
  db.prepare('INSERT OR IGNORE INTO promo_optout (master_id, client_id) VALUES (?, ?)').run(masterId, clientId);
}

// Устаревшее (для обратной совместимости)
export function optOutPromo(clientId: number): void {
  db.prepare('INSERT OR IGNORE INTO promo_optout (client_id) VALUES (?)').run(clientId);
}

// 🆕 Подписаться обратно у конкретного мастера
export function optInPromoByMaster(masterId: number, clientId: number): void {
  db.prepare('DELETE FROM promo_optout WHERE master_id = ? AND client_id = ?').run(masterId, clientId);
}

// Устаревшее (для обратной совместимости)
export function optInPromo(clientId: number): void {
  db.prepare('DELETE FROM promo_optout WHERE client_id = ?').run(clientId);
}

// Проверить подписан ли на акции
export function isOptedInPromo(clientId: number): boolean {
  const row = db.prepare('SELECT 1 FROM promo_optout WHERE client_id = ?').get(clientId);
  return !row;
}

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 3: WAITLIST (Лист ожидания)
// ═══════════════════════════════════════════════════════════════════════════

export interface WaitlistEntry {
  id: number;
  clientId: number;
  clientName: string;
  clientUsername?: string;
  serviceId: string;
  preferredDate?: string;
  createdAt: string;
  notifiedAt?: string;
  expiresAt?: string;
  status: 'waiting' | 'notified' | 'booked' | 'expired';
}

export function addToWaitlist(entry: Omit<WaitlistEntry, 'id' | 'createdAt' | 'status'>): number {
  const result = db.prepare(`
    INSERT INTO waitlist (client_id, client_name, client_username, service_id, preferred_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    entry.clientId,
    entry.clientName,
    entry.clientUsername || null,
    entry.serviceId,
    entry.preferredDate || null,
    new Date().toISOString()
  );
  return result.lastInsertRowid as number;
}

export function getWaitlistForService(serviceId: string): WaitlistEntry[] {
  return db.prepare(`
    SELECT * FROM waitlist 
    WHERE service_id = ? AND status = 'waiting'
    ORDER BY created_at ASC
  `).all(serviceId).map((row: any) => ({
    id: row.id,
    clientId: row.client_id,
    clientName: row.client_name,
    clientUsername: row.client_username,
    serviceId: row.service_id,
    preferredDate: row.preferred_date,
    createdAt: row.created_at,
    notifiedAt: row.notified_at,
    expiresAt: row.expires_at,
    status: row.status
  }));
}

export function getWaitlistForDate(date: string): WaitlistEntry[] {
  return db.prepare(`
    SELECT * FROM waitlist 
    WHERE (preferred_date = ? OR preferred_date IS NULL) AND status = 'waiting'
    ORDER BY created_at ASC
  `).all(date).map((row: any) => ({
    id: row.id,
    clientId: row.client_id,
    clientName: row.client_name,
    clientUsername: row.client_username,
    serviceId: row.service_id,
    preferredDate: row.preferred_date,
    createdAt: row.created_at,
    notifiedAt: row.notified_at,
    expiresAt: row.expires_at,
    status: row.status
  }));
}

export function getClientWaitlist(clientId: number): WaitlistEntry[] {
  return db.prepare(`
    SELECT * FROM waitlist 
    WHERE client_id = ? AND status IN ('waiting', 'notified')
    ORDER BY created_at DESC
  `).all(clientId).map((row: any) => ({
    id: row.id,
    clientId: row.client_id,
    clientName: row.client_name,
    clientUsername: row.client_username,
    serviceId: row.service_id,
    preferredDate: row.preferred_date,
    createdAt: row.created_at,
    notifiedAt: row.notified_at,
    expiresAt: row.expires_at,
    status: row.status
  }));
}

export function updateWaitlistEntry(id: number, updates: Partial<WaitlistEntry>): void {
  const fieldMap: Record<string, string> = {
    clientId: 'client_id',
    clientName: 'client_name',
    clientUsername: 'client_username',
    serviceId: 'service_id',
    preferredDate: 'preferred_date',
    createdAt: 'created_at',
    notifiedAt: 'notified_at',
    expiresAt: 'expires_at'
  };
  
  const entries = Object.entries(updates).map(([k, v]) => [fieldMap[k] || k, v]);
  const fields = entries.map(([k]) => `${k} = ?`).join(', ');
  const values = entries.map(([, v]) => v);
  
  db.prepare(`UPDATE waitlist SET ${fields} WHERE id = ?`).run(...values, id);
}

export function markWaitlistNotified(id: number): void {
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(); // 2 hours
  db.prepare(`
    UPDATE waitlist SET status = 'notified', notified_at = ?, expires_at = ? WHERE id = ?
  `).run(new Date().toISOString(), expiresAt, id);
}

export function markWaitlistBooked(id: number): void {
  db.prepare(`UPDATE waitlist SET status = 'booked' WHERE id = ?`).run(id);
}

export function markWaitlistExpired(id: number): void {
  db.prepare(`UPDATE waitlist SET status = 'expired' WHERE id = ?`).run(id);
}

export function removeFromWaitlist(id: number): void {
  db.prepare('DELETE FROM waitlist WHERE id = ?').run(id);
}

export function getExpiredWaitlistNotifications(): WaitlistEntry[] {
  const now = new Date().toISOString();
  return db.prepare(`
    SELECT * FROM waitlist 
    WHERE status = 'notified' AND expires_at < ?
  `).all(now).map((row: any) => ({
    id: row.id,
    clientId: row.client_id,
    clientName: row.client_name,
    clientUsername: row.client_username,
    serviceId: row.service_id,
    preferredDate: row.preferred_date,
    createdAt: row.created_at,
    notifiedAt: row.notified_at,
    expiresAt: row.expires_at,
    status: row.status
  }));
}

export function isInWaitlist(clientId: number, serviceId: string): boolean {
  const row = db.prepare(`
    SELECT 1 FROM waitlist 
    WHERE client_id = ? AND service_id = ? AND status IN ('waiting', 'notified')
    LIMIT 1
  `).get(clientId, serviceId);
  return Boolean(row);
}

export function getWaitlistCount(serviceId?: string): number {
  if (serviceId) {
    const row = db.prepare(`SELECT COUNT(*) as c FROM waitlist WHERE service_id = ? AND status = 'waiting'`).get(serviceId) as { c: number };
    return row.c;
  }
  const row = db.prepare(`SELECT COUNT(*) as c FROM waitlist WHERE status = 'waiting'`).get() as { c: number };
  return row.c;
}

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 3: NO-SHOW TRACKING
// ═══════════════════════════════════════════════════════════════════════════

export function incrementNoShow(clientId: number): number {
  db.prepare('UPDATE clients SET noshow_count = noshow_count + 1 WHERE id = ?').run(clientId);
  const client = getClient(clientId);
  const count = client?.noshowCount || 0;
  
  // Auto-require prepay after 2 no-shows
  if (count >= 2) {
    db.prepare('UPDATE clients SET require_prepay = 1 WHERE id = ?').run(clientId);
  }
  
  return count;
}

export function resetNoShowCount(clientId: number): void {
  db.prepare('UPDATE clients SET noshow_count = 0, require_prepay = 0 WHERE id = ?').run(clientId);
}

export function blacklistClient(clientId: number): void {
  db.prepare('UPDATE clients SET blacklisted = 1 WHERE id = ?').run(clientId);
}

export function unblacklistClient(clientId: number): void {
  db.prepare('UPDATE clients SET blacklisted = 0, noshow_count = 0, require_prepay = 0 WHERE id = ?').run(clientId);
}

export function isClientBlacklisted(clientId: number): boolean {
  const client = getClient(clientId);
  return client?.blacklisted || false;
}

export function clientRequiresPrepay(clientId: number): boolean {
  const client = getClient(clientId);
  return client?.requirePrepay || false;
}

export function getBlacklistedClients(): Client[] {
  return db.prepare('SELECT * FROM clients WHERE blacklisted = 1').all().map((row: any) => ({
    id: row.id,
    name: row.name,
    username: row.username,
    phone: row.phone,
    birthday: row.birthday,
    createdAt: row.created_at,
    lastVisit: row.last_visit,
    visitsCount: row.visits_count,
    birthdayGreetedYear: row.birthday_greeted_year,
    referralCode: row.referral_code,
    referredBy: row.referred_by,
    referralBonusPercent: row.referral_bonus_percent || 0,
    noshowCount: row.noshow_count || 0,
    blacklisted: Boolean(row.blacklisted),
    requirePrepay: Boolean(row.require_prepay)
  }));
}

export function getProblemClients(): Client[] {
  return db.prepare('SELECT * FROM clients WHERE noshow_count > 0 ORDER BY noshow_count DESC').all().map((row: any) => ({
    id: row.id,
    name: row.name,
    username: row.username,
    phone: row.phone,
    birthday: row.birthday,
    createdAt: row.created_at,
    lastVisit: row.last_visit,
    visitsCount: row.visits_count,
    birthdayGreetedYear: row.birthday_greeted_year,
    referralCode: row.referral_code,
    referredBy: row.referred_by,
    referralBonusPercent: row.referral_bonus_percent || 0,
    noshowCount: row.noshow_count || 0,
    blacklisted: Boolean(row.blacklisted),
    requirePrepay: Boolean(row.require_prepay)
  }));
}

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 3: DAY CONFIRMATION
// ═══════════════════════════════════════════════════════════════════════════

// Get bookings that need day-before confirmation (18-24 hours before)
export function getBookingsNeedingDayConfirm(): Booking[] {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().slice(0, 10);
  
  // Get bookings for tomorrow that haven't been sent confirmation
  return db.prepare(`
    SELECT * FROM bookings 
    WHERE date = ? 
      AND status = 'confirmed' 
      AND day_confirm_sent = 0
    ORDER BY time
  `).all(tomorrowStr).map(rowToBooking);
}

// Get bookings where client didn't respond to confirmation
export function getUnconfirmedBookings(): Array<Booking & { confirmSentAt?: string }> {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  
  // Bookings for today where confirmation was sent but no response after 4+ hours
  return db.prepare(`
    SELECT * FROM bookings 
    WHERE date = ? 
      AND status = 'confirmed' 
      AND day_confirm_sent = 1 
      AND day_confirmed IS NULL
    ORDER BY time
  `).all(today).map((row: any) => ({
    ...rowToBooking(row),
    confirmSentAt: row.day_confirm_sent_at
  }));
}

export function markDayConfirmSent(bookingId: string): void {
  db.prepare(`UPDATE bookings SET day_confirm_sent = 1 WHERE id = ?`).run(bookingId);
}

export function setDayConfirmed(bookingId: string, confirmed: boolean): void {
  db.prepare(`UPDATE bookings SET day_confirmed = ? WHERE id = ?`).run(confirmed ? 1 : 0, bookingId);
}

export function isDayConfirmed(bookingId: string): boolean | null {
  const row = db.prepare('SELECT day_confirmed FROM bookings WHERE id = ?').get(bookingId) as { day_confirmed: number | null } | undefined;
  if (!row || row.day_confirmed === null) return null;
  return Boolean(row.day_confirmed);
}

// ═══════════════════════════════════════════════════════════════════════════
// SUBSCRIPTIONS (YooKassa)
// ═══════════════════════════════════════════════════════════════════════════

function rowToSubscription(row: any): Subscription {
  return {
    id: row.id,
    masterId: row.master_id,
    status: row.status,
    plan: row.plan,
    price: row.price,
    startedAt: row.started_at,
    expiresAt: row.expires_at,
    paymentId: row.payment_id,
    autoRenew: Boolean(row.auto_renew),
    createdAt: row.created_at
  };
}

// Получить подписку мастера
export function getSubscription(masterId: number): Subscription | undefined {
  const row = db.prepare('SELECT * FROM subscriptions WHERE master_id = ?').get(masterId) as any;
  if (!row) return undefined;
  return rowToSubscription(row);
}

// Создать подписку (триал по умолчанию)
export function createSubscription(masterId: number, plan: string = 'basic', trialDays: number = 14): Subscription {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
  
  db.prepare(`
    INSERT INTO subscriptions (master_id, status, plan, price, started_at, expires_at, created_at)
    VALUES (?, 'trial', ?, 1500, ?, ?, ?)
  `).run(
    masterId,
    plan,
    now.toISOString(),
    expiresAt.toISOString(),
    now.toISOString()
  );
  
  return getSubscription(masterId)!;
}

// Обновить подписку
export function updateSubscription(masterId: number, updates: Partial<Omit<Subscription, 'id' | 'masterId' | 'createdAt'>>): void {
  const fieldMap: Record<string, string> = {
    startedAt: 'started_at',
    expiresAt: 'expires_at',
    paymentId: 'payment_id',
    autoRenew: 'auto_renew'
  };
  
  const entries = Object.entries(updates).map(([k, v]) => {
    const dbKey = fieldMap[k] || k;
    let dbValue = v;
    if (typeof v === 'boolean') dbValue = v ? 1 : 0;
    return [dbKey, dbValue];
  });
  
  if (entries.length === 0) return;
  
  const fields = entries.map(([k]) => `${k} = ?`).join(', ');
  const values = entries.map(([, v]) => v);
  
  db.prepare(`UPDATE subscriptions SET ${fields} WHERE master_id = ?`).run(...values, masterId);
}

// Проверить активна ли подписка
export function isSubscriptionActive(masterId: number): boolean {
  const sub = getSubscription(masterId);
  if (!sub) return false;
  
  if (sub.status === 'cancelled' || sub.status === 'expired') return false;
  
  if (sub.expiresAt) {
    const expires = new Date(sub.expiresAt);
    if (expires < new Date()) {
      // Подписка истекла — обновляем статус
      updateSubscription(masterId, { status: 'expired' });
      return false;
    }
  }
  
  return true;
}

// Получить подписки, истекающие через N дней (для напоминаний)
export function getExpiringSubscriptions(daysAhead: number): Subscription[] {
  const now = new Date();
  const targetDate = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
  const targetDateStr = targetDate.toISOString().slice(0, 10);
  const tomorrowStr = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  
  return db.prepare(`
    SELECT * FROM subscriptions 
    WHERE status IN ('trial', 'active') 
      AND DATE(expires_at) BETWEEN ? AND ?
    ORDER BY expires_at ASC
  `).all(tomorrowStr, targetDateStr).map(rowToSubscription);
}

// Получить все подписки (для админки 0x)
export function getAllSubscriptions(): Subscription[] {
  return db.prepare('SELECT * FROM subscriptions ORDER BY created_at DESC').all().map(rowToSubscription);
}

// Продлить подписку после оплаты
export function extendSubscription(masterId: number, days: number = 30, paymentId?: string): void {
  const sub = getSubscription(masterId);
  if (!sub) return;
  
  const now = new Date();
  // Если подписка ещё активна — продлеваем от текущей даты истечения
  const baseDate = sub.expiresAt && new Date(sub.expiresAt) > now ? new Date(sub.expiresAt) : now;
  const newExpires = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
  
  const updates: Partial<Subscription> = {
    status: 'active',
    expiresAt: newExpires.toISOString()
  };
  
  if (paymentId) {
    updates.paymentId = paymentId;
  }
  
  updateSubscription(masterId, updates);
}

// ═══════════════════════════════════════════════════════════════════════════
// SUPER-ADMIN STATS (для владельца бота)
// ═══════════════════════════════════════════════════════════════════════════

export interface OverallStats {
  totalMasters: number;
  activeMasters: number;
  totalClients: number;
  totalBookings: number;
  bookingsThisMonth: number;
  subscriptions: {
    trial: number;
    active: number;
    expired: number;
    cancelled: number;
  };
  mrr: number; // Monthly Recurring Revenue
}

// Получить общую статистику для супер-админа
export function getOverallStats(): OverallStats {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  
  const totalMasters = (db.prepare('SELECT COUNT(*) as cnt FROM masters').get() as any).cnt;
  const activeMasters = (db.prepare('SELECT COUNT(*) as cnt FROM masters WHERE active = 1').get() as any).cnt;
  const totalClients = (db.prepare('SELECT COUNT(DISTINCT telegram_id) as cnt FROM clients').get() as any).cnt;
  const totalBookings = (db.prepare('SELECT COUNT(*) as cnt FROM bookings').get() as any).cnt;
  const bookingsThisMonth = (db.prepare('SELECT COUNT(*) as cnt FROM bookings WHERE date >= ?').get(monthStart) as any).cnt;
  
  const subsStats = db.prepare(`
    SELECT status, COUNT(*) as cnt FROM subscriptions GROUP BY status
  `).all() as { status: string; cnt: number }[];
  
  const subscriptions = { trial: 0, active: 0, expired: 0, cancelled: 0 };
  for (const s of subsStats) {
    if (s.status in subscriptions) {
      subscriptions[s.status as keyof typeof subscriptions] = s.cnt;
    }
  }
  
  // MRR = активные подписки × цена (1500₽)
  const mrr = subscriptions.active * 1500;
  
  return {
    totalMasters,
    activeMasters,
    totalClients,
    totalBookings,
    bookingsThisMonth,
    subscriptions,
    mrr
  };
}

// Получить список всех мастеров с подпиской
export interface MasterWithSubscription extends Master {
  subscription?: Subscription;
  clientsCount: number;
  bookingsCount: number;
}

export function getMastersWithStats(): MasterWithSubscription[] {
  const masters = getAllMasters();
  
  return masters.map(master => {
    const subscription = getSubscription(master.id);
    const clientsCount = (db.prepare('SELECT COUNT(*) as cnt FROM clients WHERE master_id = ?').get(master.id) as any).cnt;
    const bookingsCount = (db.prepare('SELECT COUNT(*) as cnt FROM bookings WHERE master_id = ?').get(master.id) as any).cnt;
    
    return {
      ...master,
      subscription,
      clientsCount,
      bookingsCount
    };
  });
}

export { db };
