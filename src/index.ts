/**
 * Beauty Bot v5 — Мультитенант для мастеров красоты ✨
 */

import 'dotenv/config';
import { Bot, Context, InlineKeyboard, session, Keyboard } from 'grammy';
import { 
  getServices, getService, addService, updateService, deleteService, clearServices,
  getConfig, setConfig, setPaymentConfig,
  addBooking, getBookings, getBooking, updateBooking, getBookingsForDate,
  getClientBookings, getPendingBookings, getUpcomingBookings,
  getBookingsNeedingSmartReminder, hasActiveBookingForService, getLastCompletedBooking,
  addBlockedSlot, removeBlockedSlot, getBlockedSlots,
  getStats, getStatsByPeriod,
  addGalleryItem, getGallery, deleteGalleryItem, getGalleryCount,
  // 🆕 Gallery мультитенант
  addGalleryItemForMaster, getGalleryByMaster, getGalleryCountByMaster,
  addReview, getReviews, getReviewsCount, getAverageRating, getCompletedBookingsWithoutReview,
  // 🆕 Reviews мультитенант
  addReviewForMaster, getReviewsByMaster, getReviewsCountByMaster, getAverageRatingByMaster,
  getClient, upsertClient, setClientBirthday, markBirthdayGreeted, getTodayBirthdays,
  // 🆕 Clients мультитенант
  upsertClientForMaster,
  getOrCreateReferralCode, getClientByReferralCode, createReferral, getReferralCount, getReferralBonus, getTopReferrers,
  // 🆕 Referrals мультитенант
  getOrCreateReferralCodeByMaster, createReferralByMaster, getReferralCountByMaster, getReferralBonusByMaster,
  createPromotion, getPromotion, getPromotions, markPromotionSent, getClientsForPromo, optOutPromo, optInPromo,
  // 🆕 Promos мультитенант
  createPromotionForMaster, getPromotionsByMaster, getClientsForPromoByMaster, optOutPromoByMaster, optInPromoByMaster,
  // Phase 3: Waitlist
  addToWaitlist, getWaitlistForService, getWaitlistForDate, getClientWaitlist,
  markWaitlistNotified, markWaitlistBooked, markWaitlistExpired, removeFromWaitlist,
  getExpiredWaitlistNotifications, isInWaitlist, getWaitlistCount,
  // Phase 3: No-show
  incrementNoShow, resetNoShowCount, blacklistClient, unblacklistClient,
  isClientBlacklisted, clientRequiresPrepay, getBlacklistedClients, getProblemClients,
  // Phase 3: Day confirmation
  getBookingsNeedingDayConfirm, markDayConfirmSent, setDayConfirmed, getUnconfirmedBookings,
  // Мультитенант
  createMaster, getMaster, getMasterByCode, getAllMasters, updateMaster, updateMasterPayment,
  getMasterAsConfig, getServicesByMaster, addServiceForMaster,
  getBookingsByMaster, getPendingBookingsByMaster, getUpcomingBookingsByMaster,
  getClientBookingsByMaster, getBookingsForDateByMaster, getClientByMaster,
  // 🆕 Subscriptions (YooKassa)
  getSubscription, createSubscription, updateSubscription, isSubscriptionActive,
  getExpiringSubscriptions, getAllSubscriptions, extendSubscription,
  // 🆕 Super-admin stats
  getOverallStats, getMastersWithStats
} from './database.js';
import { createPayment, checkPayment, isYooKassaConfigured } from './yookassa.js';
import { 
  getAvailableDates, getAvailableSlots, formatDateRu, formatDateShort,
  needsReminder, isBookingTomorrow, getRebookDate, getFirstAvailableSlot
} from './calendar.js';
import { templates, getTemplate } from './templates.js';
import { client as t, admin as ta, onboarding as to, buttons as btn } from './texts.js';
import type { Booking, Service } from './types.js';

// ═══════════════════════════════════════════════════════════════════════════
// SESSION
// ═══════════════════════════════════════════════════════════════════════════

interface SessionData {
  // 🆕 Мультитенант
  masterId?: number;           // К какому мастеру привязан клиент
  isMaster?: boolean;          // Это сам мастер?
  // Клиент
  selectedService?: string;
  selectedDate?: string;
  selectedTime?: string;
  awaitingComment?: boolean;
  pendingBookingId?: string;
  // Мастер (админка)
  awaitingName?: boolean;
  awaitingServiceEdit?: { id: string; field: 'name' | 'price' | 'duration' };
  awaitingNewService?: 'name' | 'price' | 'duration';
  newService?: Partial<Service>;
  awaitingPaymentPhone?: boolean;
  awaitingPaymentBank?: boolean;
  awaitingPaymentName?: boolean;
  awaitingPaymentAmount?: boolean;
  // Регистрация мастера
  registeringMaster?: boolean;
  registerStep?: 'name' | 'phone' | 'services' | 'schedule' | 'payment';
  awaitingMasterName?: boolean;
  // Галерея
  awaitingGalleryPhoto?: boolean;
  // Отзывы
  pendingReviewBookingId?: string;
  pendingReviewRating?: number;
  awaitingReviewText?: boolean;
  // День рождения
  awaitingBirthday?: boolean;
  // Акции
  awaitingPromoTitle?: boolean;
  awaitingPromoDiscount?: boolean;
  awaitingPromoDescription?: boolean;
  newPromo?: { title?: string; discount?: number; description?: string };
  // Подписка
  selectedTariff?: { months: number; price: number };
  awaitingPaymentConfirmation?: boolean;
}

type MyContext = Context & { session: SessionData };

// ═══════════════════════════════════════════════════════════════════════════
// BOT
// ═══════════════════════════════════════════════════════════════════════════

const BOT_TOKEN = process.env.BOT_TOKEN;
if (!BOT_TOKEN) { console.error('❌ BOT_TOKEN!'); process.exit(1); }

// Super-admin (владелец бота) — может видеть статистику всех мастеров
const SUPER_ADMIN_ID = process.env.SUPER_ADMIN_ID ? parseInt(process.env.SUPER_ADMIN_ID) : null;

const bot = new Bot<MyContext>(BOT_TOKEN);
bot.use(session({ initial: (): SessionData => ({}) }));

bot.catch((err: unknown) => {
  const e = err as { error?: { message?: string }; message?: string };
  console.error('⚠️', e.error?.message || e.message || 'Unknown error');
});
process.on('uncaughtException', (e) => console.error('💥', e.message));
process.on('unhandledRejection', (e: any) => console.error('💥', e?.message));

// ═══════════════════════════════════════════════════════════════════════════
// НАПОМИНАНИЯ
// ═══════════════════════════════════════════════════════════════════════════

setInterval(async () => {
  for (const b of getUpcomingBookings()) {
    const svc = getService(b.serviceId);
    if (!b.reminderSent && isBookingTomorrow(b)) {
      try {
        await bot.api.sendMessage(b.clientId,
          t.reminder24h(svc?.name || '', formatDateRu(b.date), b.time),
          { parse_mode: 'Markdown' });
        updateBooking(b.id, { reminderSent: true });
      } catch {}
    }
    if (!b.reminder2hSent && needsReminder(b, 2)) {
      try {
        await bot.api.sendMessage(b.clientId,
          t.reminder2h(svc?.name || '', b.time),
          { parse_mode: 'Markdown' });
        updateBooking(b.id, { reminder2hSent: true });
      } catch {}
    }
  }
}, 60000);

// ═══════════════════════════════════════════════════════════════════════════
// ПОЗДРАВЛЕНИЯ С ДР (проверка каждый час)
// ═══════════════════════════════════════════════════════════════════════════

setInterval(async () => {
  const cfg = getConfig();
  
  // Если ДР выключены — пропускаем
  if (!cfg.birthdayEnabled) return;
  
  const birthdayDiscount = 15; // Скидка на ДР
  
  for (const client of getTodayBirthdays()) {
    try {
      await bot.api.sendMessage(client.id,
        t.birthdayGreeting(client.name, birthdayDiscount),
        {
          parse_mode: 'Markdown',
          reply_markup: new InlineKeyboard().text(btn.book, 'book')
        }
      );
      markBirthdayGreeted(client.id, new Date().getFullYear());
      
      // Уведомляем мастера
      if (cfg.masterId) {
        await bot.api.sendMessage(cfg.masterId,
          `🎂 Сегодня ДР у *${client.name}*${client.username ? ` @${client.username}` : ''}!\n\nОтправила поздравление со скидкой ${birthdayDiscount}%`,
          { parse_mode: 'Markdown' }
        );
      }
    } catch {}
  }
}, 60 * 60 * 1000); // каждый час

// ═══════════════════════════════════════════════════════════════════════════
// УМНЫЕ НАПОМИНАНИЯ (проверка каждые 6 часов)
// ═══════════════════════════════════════════════════════════════════════════

setInterval(async () => {
  const bookings = getBookingsNeedingSmartReminder();
  
  for (const booking of bookings) {
    // Пропускаем если у клиента уже есть активная запись на эту услугу
    if (hasActiveBookingForService(booking.clientId, booking.serviceId)) {
      updateBooking(booking.id, { smartReminderSent: true });
      continue;
    }
    
    const svc = getService(booking.serviceId);
    if (!svc) continue;
    
    const bookingDate = new Date(booking.date);
    const now = new Date();
    const daysSince = Math.floor((now.getTime() - bookingDate.getTime()) / (1000 * 60 * 60 * 24));
    
    try {
      await bot.api.sendMessage(booking.clientId,
        t.smartReminder(svc.name, daysSince),
        {
          parse_mode: 'Markdown',
          reply_markup: new InlineKeyboard()
            .text(btn.smartYes, `smart_book:${booking.serviceId}`).row()
            .text(btn.smartLater, `smart_later:${booking.id}`).row()
            .text(btn.smartNo, `smart_stop:${booking.id}`)
        }
      );
      updateBooking(booking.id, { smartReminderSent: true });
    } catch {
      // Если не удалось отправить (юзер заблокировал бота) — помечаем как отправленное
      updateBooking(booking.id, { smartReminderSent: true });
    }
  }
}, 6 * 60 * 60 * 1000); // каждые 6 часов

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 3: ПОДТВЕРЖДЕНИЕ ЗА ДЕНЬ (проверка каждые 30 мин)
// ═══════════════════════════════════════════════════════════════════════════

setInterval(async () => {
  const cfg = getConfig();
  
  // Отправляем подтверждения для завтрашних записей
  const bookingsNeedingConfirm = getBookingsNeedingDayConfirm();
  
  for (const booking of bookingsNeedingConfirm) {
    const svc = getService(booking.serviceId);
    if (!svc) continue;
    
    try {
      await bot.api.sendMessage(booking.clientId,
        t.dayConfirmRequest(svc.name, booking.time),
        {
          parse_mode: 'Markdown',
          reply_markup: new InlineKeyboard()
            .text(btn.dayConfirmYes, `dayconf_yes:${booking.id}`).row()
            .text(btn.dayConfirmNo, `dayconf_no:${booking.id}`)
        }
      );
      markDayConfirmSent(booking.id);
    } catch {
      // Если не удалось отправить — всё равно помечаем
      markDayConfirmSent(booking.id);
    }
  }
  
  // Проверяем неподтверждённые записи (уведомляем мастера)
  const unconfirmed = getUnconfirmedBookings();
  const now = new Date();
  const currentHour = now.getHours();
  
  // Уведомляем мастера вечером (после 18:00) если нет ответа
  if (currentHour >= 18 && cfg.masterId) {
    for (const booking of unconfirmed) {
      const svc = getService(booking.serviceId);
      if (!svc) continue;
      
      try {
        await bot.api.sendMessage(cfg.masterId,
          ta.dayConfirmNoResponse(booking.clientName, booking.clientUsername, svc.name, booking.time),
          {
            parse_mode: 'Markdown',
            reply_markup: new InlineKeyboard()
              .text('📞 Позвоню сама', `dayconf_ack:${booking.id}`).row()
              .text('❌ Отменить запись', `m_no:${booking.id}`)
          }
        );
        // Помечаем что уже уведомили (через day_confirmed = -1 как маркер)
        setDayConfirmed(booking.id, false);
      } catch {}
    }
  }
}, 30 * 60 * 1000); // каждые 30 минут

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 3: WAITLIST — ПРОВЕРКА ИСТЁКШИХ (каждые 15 мин)
// ═══════════════════════════════════════════════════════════════════════════

setInterval(async () => {
  const expired = getExpiredWaitlistNotifications();
  
  for (const entry of expired) {
    // Помечаем как expired
    markWaitlistExpired(entry.id);
    
    // Уведомляем клиента
    try {
      await bot.api.sendMessage(entry.clientId, t.waitlistExpired, { parse_mode: 'Markdown' });
    } catch {}
    
    // Ищем следующего в очереди и уведомляем
    const nextInQueue = getWaitlistForService(entry.serviceId)[0];
    if (nextInQueue && entry.preferredDate) {
      await notifyWaitlistClient(nextInQueue, entry.preferredDate);
    }
  }
}, 15 * 60 * 1000); // каждые 15 минут

// Функция уведомления клиента из очереди
async function notifyWaitlistClient(entry: { id: number; clientId: number; serviceId: string }, date: string) {
  const svc = getService(entry.serviceId);
  if (!svc) return;
  
  const slots = getAvailableSlots(date, svc.duration).filter(s => s.available);
  if (slots.length === 0) return;
  
  const firstSlot = slots[0];
  
  try {
    await bot.api.sendMessage(entry.clientId,
      t.waitlistNotify(svc.name, formatDateRu(date), firstSlot.time),
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text(btn.waitlistBook, `wl_book:${entry.id}:${date}:${firstSlot.time}`).row()
          .text(btn.waitlistSkip, `wl_skip:${entry.id}`)
      }
    );
    markWaitlistNotified(entry.id);
  } catch {
    // Если не удалось отправить — пропускаем к следующему
    markWaitlistExpired(entry.id);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// /start — для всех
// ═══════════════════════════════════════════════════════════════════════════

bot.command('start', async (ctx) => {
  const userName = ctx.from?.first_name || 'Красотка';
  const payload = ctx.match;
  
  // ═══════════════════════════════════════════════════════════════════════
  // МУЛЬТИТЕНАНТ: Определяем мастера по ссылке
  // ═══════════════════════════════════════════════════════════════════════
  
  // 1. Регистрация нового мастера: /start register
  if (payload === 'register' && ctx.from) {
    const existingMaster = getMaster(ctx.from.id);
    if (existingMaster) {
      ctx.session.masterId = existingMaster.id;
      ctx.session.isMaster = true;
      return ctx.reply(
        `👋 С возвращением, *${existingMaster.name}*!\n\n` +
        `Твоя ссылка для клиентов:\n\`t.me/${ctx.me.username}?start=${existingMaster.code}\`\n\n` +
        `Нажми /admin чтобы открыть панель управления.`,
        { parse_mode: 'Markdown' }
      );
    }

    // Новый мастер — спрашиваем имя
    ctx.session.awaitingMasterName = true;
    return ctx.reply(
      to.askMasterName,
      { parse_mode: 'Markdown' }
    );
  }
  
  // 2. Клиент пришёл по ссылке мастера: /start m_xxxxx
  if (payload && payload.startsWith('m_') && ctx.from) {
    const master = getMasterByCode(payload);
    if (!master) {
      return ctx.reply('😔 Мастер не найден. Проверь ссылку!');
    }
    
    ctx.session.masterId = master.id;
    ctx.session.isMaster = false;
    
    // Проверяем реферальный бонус в payload (может быть m_xxx_ref_yyy)
    // Пока просто показываем меню мастера
    return showClientMenu(ctx, master);
  }
  
  // 3. Реферальная ссылка: /start ref_xxxxx
  if (payload && payload.startsWith('ref_') && ctx.from) {
    const referrer = getClientByReferralCode(payload);
    if (referrer && referrer.id !== ctx.from.id) {
      // Используем masterId из сессии или от реферера
      const masterId = ctx.session.masterId || referrer.masterId;
      if (masterId) {
        ctx.session.masterId = masterId;
        
        upsertClient({
          id: ctx.from.id,
          name: ctx.from.first_name,
          username: ctx.from.username
        });
        
        const created = createReferral(referrer.id, ctx.from.id);
        
        if (created) {
          try {
            await bot.api.sendMessage(referrer.id,
              t.referralSuccess(ctx.from.first_name, 10),
              { parse_mode: 'Markdown' }
            );
          } catch {}
        }
        
        const master = getMaster(masterId);
        if (master) {
          await ctx.reply(t.referralWelcome(referrer.name || 'подруга', 10), { parse_mode: 'Markdown' });
          return showClientMenu(ctx, master);
        }
      }
    }
  }
  
  // 4. Обычный /start — проверяем есть ли мастер в сессии или пользователь сам мастер
  if (ctx.from) {
    // Проверяем, может это мастер?
    const asMaster = getMaster(ctx.from.id);
    if (asMaster) {
      ctx.session.masterId = asMaster.id;
      ctx.session.isMaster = true;
      
      return ctx.reply(
        `👋 Привет, *${asMaster.name}*!\n\n` +
        `Ты в режиме мастера.\n\n` +
        `📎 Ссылка для клиентов:\n\`t.me/${ctx.me.username}?start=${asMaster.code}\`\n\n` +
        `/admin — панель управления`,
        { parse_mode: 'Markdown' }
      );
    }
    
    // Есть мастер в сессии — показываем его меню
    if (ctx.session.masterId) {
      const master = getMaster(ctx.session.masterId);
      if (master) {
        return showClientMenu(ctx, master);
      }
    }
  }
  
  // 5. Нет мастера — показываем список или приветствие
  const allMasters = getAllMasters();
  
  if (allMasters.length === 0) {
    // Нет мастеров — показываем приветствие с фичами
    return ctx.reply(
      to.welcome,
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard().text(btn.imMaster, 'register_master')
      }
    );
  }
  
  if (allMasters.length === 1) {
    // Один мастер — сразу к нему
    const master = allMasters[0];
    ctx.session.masterId = master.id;
    return showClientMenu(ctx, master);
  }
  
  // Несколько мастеров — показываем выбор
  const kb = new InlineKeyboard();
  for (const master of allMasters) {
    kb.text(`💅 ${master.name}`, `select_master:${master.id}`).row();
  }
  
  await ctx.reply(
    `👋 *Привет, ${userName}!*\n\n` +
    `Выбери мастера для записи:`,
    { parse_mode: 'Markdown', reply_markup: kb }
  );
});

// Хелпер: показать клиентское меню для мастера
async function showClientMenu(ctx: MyContext, master: { id: number; name: string; code: string }) {
  const userName = ctx.from?.first_name || 'Красотка';
  const services = getServicesByMaster(master.id);
  const galleryCount = getGalleryCountByMaster(master.id);
  const reviewsCount = getReviewsCountByMaster(master.id);
  const lastBooking = ctx.from ? getLastCompletedBooking(ctx.from.id) : undefined;
  
  const kb = new InlineKeyboard();
  
  if (lastBooking) {
    kb.text(btn.quickRebook, 'quick_rebook').row();
  }
  
  kb.text(btn.book, 'book').row()
    .text(btn.myBookings, 'my_bookings').row()
    .text(btn.services, 'services');
  
  if (galleryCount > 0) kb.text(btn.gallery, 'gallery');
  if (reviewsCount > 0) kb.text(btn.reviews, 'reviews');
  if (galleryCount > 0 || reviewsCount > 0) kb.row();
  
  kb.text(btn.referral, 'referral');
  
  await ctx.reply(
    t.welcome(master.name, userName),
    { parse_mode: 'Markdown', reply_markup: kb }
  );
}

// Выбор мастера из списка
bot.callbackQuery(/^select_master:(\d+)$/, async (ctx) => {
  const masterId = parseInt(ctx.match![1]);
  const master = getMaster(masterId);
  
  if (!master) {
    return ctx.answerCallbackQuery({ text: 'Мастер не найден' });
  }
  
  ctx.session.masterId = master.id;
  ctx.session.isMaster = false;
  
  await ctx.deleteMessage();
  await showClientMenu(ctx, master);
  await ctx.answerCallbackQuery();
});

// Кнопка "Регистрация мастера"
bot.callbackQuery('register_master', async (ctx) => {
  if (!ctx.from) return ctx.answerCallbackQuery({ text: 'Ошибка' });

  const existingMaster = getMaster(ctx.from.id);
  if (existingMaster) {
    ctx.session.masterId = existingMaster.id;
    ctx.session.isMaster = true;
    await ctx.editMessageText(
      `👋 Ты уже зарегистрирована!\n\n` +
      `Твоя ссылка: \`t.me/${ctx.me.username}?start=${existingMaster.code}\`\n\n` +
      `/admin — панель управления`,
      { parse_mode: 'Markdown' }
    );
    return ctx.answerCallbackQuery();
  }

  // Спрашиваем имя мастера
  ctx.session.awaitingMasterName = true;

  await ctx.editMessageText(
    to.askMasterName,
    { parse_mode: 'Markdown' }
  );
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// /help — справка для мастеров и клиентов
// ═══════════════════════════════════════════════════════════════════════════

bot.command('help', async (ctx) => {
  if (!ctx.from) return;
  
  const master = getMaster(ctx.from.id);
  
  if (master) {
    // Справка для мастера
    const helpText = `
📚 *Справка для мастера*

*Основные команды:*
/admin — панель управления
/subscription — статус подписки
/help — эта справка

*Как добавить услуги:*
1. /admin → 💅 Услуги → ➕ Добавить
2. Введи название, цену и длительность
3. Услуга появится в меню клиентов

*Как настроить СБП:*
1. /admin → ⚙️ Настройки → 💳 СБП
2. Укажи номер телефона и банк
3. Клиенты смогут оплачивать предоплату

*Как отменить запись:*
1. /admin → 📅 Записи
2. Выбери запись → ❌ Отменить

*Как заблокировать время:*
1. /admin → 📅 Записи → 🚫 Заблокировать
2. Выбери дату и время

*Твоя ссылка для клиентов:*
\`t.me/${ctx.me.username}?start=${master.code}\`

Отправь её клиентам — они смогут записаться!

❓ Есть вопросы? Напиши @support
`.trim();
    
    return ctx.reply(helpText, { parse_mode: 'Markdown' });
  }
  
  // Справка для клиента
  const clientHelp = `
📚 *Справка*

*Как записаться:*
1. Нажми "📅 Записаться"
2. Выбери услугу и удобное время
3. Подтверди запись

*Как посмотреть мои записи:*
Нажми "📋 Мои записи"

*Как отменить запись:*
В разделе "📋 Мои записи" выбери запись и нажми "Отменить"

*Как оставить отзыв:*
После визита бот предложит оставить отзыв

❓ Есть вопросы? Обратись к мастеру
`.trim();
  
  return ctx.reply(clientHelp, { parse_mode: 'Markdown' });
});

// ═══════════════════════════════════════════════════════════════════════════
// /admin — только для мастера
// ═══════════════════════════════════════════════════════════════════════════

bot.command('admin', async (ctx) => {
  if (!ctx.from) return;
  
  // Мультитенант: проверяем что пользователь — мастер
  const master = getMaster(ctx.from.id);
  
  if (!master) {
    return ctx.reply(
      '🚫 Ты не зарегистрирована как мастер.\n\n' +
      'Чтобы стать мастером, перейди по ссылке:\n' +
      `t.me/${ctx.me.username}?start=register`
    );
  }
  
  ctx.session.masterId = master.id;
  ctx.session.isMaster = true;
  
  return showAdminHome(ctx);
});

// ═══════════════════════════════════════════════════════════════════════════
// SUPER-ADMIN COMMANDS (только для владельца бота)
// ═══════════════════════════════════════════════════════════════════════════

// /stats — общая статистика для супер-админа
bot.command('stats', async (ctx) => {
  if (!ctx.from || !SUPER_ADMIN_ID || ctx.from.id !== SUPER_ADMIN_ID) {
    return; // Молча игнорируем
  }
  
  const stats = getOverallStats();
  
  const text = `
📊 *Статистика Beauty Bot*

👥 *Мастера*
├ Всего: ${stats.totalMasters}
└ Активных: ${stats.activeMasters}

💳 *Подписки*
├ Trial: ${stats.subscriptions.trial}
├ Активных: ${stats.subscriptions.active}
├ Истекших: ${stats.subscriptions.expired}
└ Отменённых: ${stats.subscriptions.cancelled}

💰 *MRR*: ${stats.mrr.toLocaleString('ru')}₽/мес

📋 *Записи*
├ Всего: ${stats.totalBookings}
└ В этом месяце: ${stats.bookingsThisMonth}

👤 *Уникальных клиентов*: ${stats.totalClients}
`.trim();
  
  await ctx.reply(text, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text('👥 Список мастеров', 'sa_masters')
  });
});

// /masters — список мастеров для супер-админа
bot.command('masters', async (ctx) => {
  if (!ctx.from || !SUPER_ADMIN_ID || ctx.from.id !== SUPER_ADMIN_ID) {
    return;
  }
  
  return showMastersList(ctx);
});

// Хелпер: показать список мастеров
async function showMastersList(ctx: MyContext, page: number = 0) {
  const masters = getMastersWithStats();
  const perPage = 10;
  const start = page * perPage;
  const end = start + perPage;
  const pageMasters = masters.slice(start, end);
  const totalPages = Math.ceil(masters.length / perPage);
  
  if (masters.length === 0) {
    const text = '👥 *Мастера*\n\nПока никто не зарегистрировался.';
    if (ctx.callbackQuery) {
      return ctx.editMessageText(text, { parse_mode: 'Markdown' });
    }
    return ctx.reply(text, { parse_mode: 'Markdown' });
  }
  
  let text = `👥 *Мастера* (${masters.length})\n\n`;
  
  for (const m of pageMasters) {
    const sub = m.subscription;
    let statusEmoji = '⚪';
    let statusText = 'нет подписки';
    
    if (sub) {
      if (sub.status === 'trial') {
        const daysLeft = sub.expiresAt 
          ? Math.ceil((new Date(sub.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
          : 0;
        statusEmoji = '🎁';
        statusText = `trial (${daysLeft}д)`;
      } else if (sub.status === 'active') {
        statusEmoji = '✅';
        statusText = 'активна';
      } else if (sub.status === 'expired') {
        statusEmoji = '🔴';
        statusText = 'истекла';
      } else if (sub.status === 'cancelled') {
        statusEmoji = '❌';
        statusText = 'отменена';
      }
    }
    
    text += `${statusEmoji} *${m.name}*${m.username ? ` @${m.username}` : ''}\n`;
    text += `   📋 ${m.bookingsCount} записей · 👤 ${m.clientsCount} клиентов\n`;
    text += `   ${statusText}\n\n`;
  }
  
  const kb = new InlineKeyboard();
  
  // Пагинация
  if (totalPages > 1) {
    if (page > 0) kb.text('◀️', `sa_masters:${page - 1}`);
    kb.text(`${page + 1}/${totalPages}`, 'noop');
    if (page < totalPages - 1) kb.text('▶️', `sa_masters:${page + 1}`);
    kb.row();
  }
  
  kb.text('📊 Статистика', 'sa_stats');
  
  if (ctx.callbackQuery) {
    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: kb });
    return ctx.answerCallbackQuery();
  }
  return ctx.reply(text, { parse_mode: 'Markdown', reply_markup: kb });
}

// Callback: показать список мастеров
bot.callbackQuery(/^sa_masters(?::(\d+))?$/, async (ctx) => {
  if (!ctx.from || !SUPER_ADMIN_ID || ctx.from.id !== SUPER_ADMIN_ID) {
    return ctx.answerCallbackQuery('🚫 Доступ запрещён');
  }
  const page = ctx.match?.[1] ? parseInt(ctx.match[1]) : 0;
  return showMastersList(ctx, page);
});

// Callback: показать статистику
bot.callbackQuery('sa_stats', async (ctx) => {
  if (!ctx.from || !SUPER_ADMIN_ID || ctx.from.id !== SUPER_ADMIN_ID) {
    return ctx.answerCallbackQuery('🚫 Доступ запрещён');
  }
  
  const stats = getOverallStats();
  
  const text = `
📊 *Статистика Beauty Bot*

👥 *Мастера*
├ Всего: ${stats.totalMasters}
└ Активных: ${stats.activeMasters}

💳 *Подписки*
├ Trial: ${stats.subscriptions.trial}
├ Активных: ${stats.subscriptions.active}
├ Истекших: ${stats.subscriptions.expired}
└ Отменённых: ${stats.subscriptions.cancelled}

💰 *MRR*: ${stats.mrr.toLocaleString('ru')}₽/мес

📋 *Записи*
├ Всего: ${stats.totalBookings}
└ В этом месяце: ${stats.bookingsThisMonth}

👤 *Уникальных клиентов*: ${stats.totalClients}
`.trim();
  
  await ctx.editMessageText(text, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text('👥 Список мастеров', 'sa_masters')
  });
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// ОНБОРДИНГ МАСТЕРА
// ═══════════════════════════════════════════════════════════════════════════

bot.callbackQuery('setup_start', async (ctx) => {
  if (!ctx.from) return;
  
  setConfig({ masterId: ctx.from.id, masterName: ctx.from.first_name });
  
  await ctx.editMessageText(
    `Отлично, *${ctx.from.first_name}*! 🎉\n\n` +
    `Давайте настроим бота за пару минут.\n\n` +
    `Сначала выберите вашу нишу:`,
    {
      parse_mode: 'Markdown',
      reply_markup: buildTemplatesKeyboard()
    }
  );
  await ctx.answerCallbackQuery();
});

function buildTemplatesKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const t of templates) {
    kb.text(`${t.emoji} ${t.name}`, `tpl:${t.id}`).row();
  }
  kb.text('🔧 Настрою сама', 'tpl:custom');
  return kb;
}

bot.callbackQuery(/^tpl:(.+)$/, async (ctx) => {
  const tplId = ctx.match![1];
  const existingServices = getServices();
  
  // Если есть услуги и это не онбординг — спрашиваем подтверждение
  if (existingServices.length > 0 && getConfig().masterId !== 0) {
    await ctx.editMessageText(
      `⚠️ *Внимание!*\n\n` +
      `У вас уже есть ${existingServices.length} услуг.\n` +
      `Загрузка шаблона *удалит* их все.\n\n` +
      `Продолжить?`,
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text('✅ Да, заменить', `tpl_confirm:${tplId}`)
          .text('❌ Отмена', 'a_services')
      }
    );
    return ctx.answerCallbackQuery();
  }
  
  // Онбординг или нет услуг — загружаем сразу
  await applyTemplate(ctx, tplId);
});

// Подтверждённая загрузка шаблона
bot.callbackQuery(/^tpl_confirm:(.+)$/, async (ctx) => {
  const tplId = ctx.match![1];
  await applyTemplate(ctx, tplId);
});

async function applyTemplate(ctx: MyContext, tplId: string) {
  if (tplId !== 'custom') {
    const tpl = getTemplate(tplId);
    if (tpl) {
      clearServices();
      for (let i = 0; i < tpl.services.length; i++) {
        addService({
          ...tpl.services[i],
          id: `${tplId}_${i}`
        });
      }
    }
  }
  
  await ctx.editMessageText(
    `✅ Услуги добавлены!\n\n` +
    `Теперь настроим расписание.\n` +
    `В какие дни вы работаете?`,
    {
      parse_mode: 'Markdown',
      reply_markup: buildDaysKeyboard(getConfig().workDays)
    }
  );
  await ctx.answerCallbackQuery();
}

function buildDaysKeyboard(selected: number[]): InlineKeyboard {
  const days = [
    { id: 1, name: 'Пн' }, { id: 2, name: 'Вт' }, { id: 3, name: 'Ср' },
    { id: 4, name: 'Чт' }, { id: 5, name: 'Пт' }, { id: 6, name: 'Сб' }, { id: 0, name: 'Вс' }
  ];
  
  const kb = new InlineKeyboard();
  const row1 = days.slice(0, 4);
  const row2 = days.slice(4);
  
  for (const d of row1) {
    const icon = selected.includes(d.id) ? '✅' : '⬜';
    kb.text(`${icon} ${d.name}`, `day:${d.id}`);
  }
  kb.row();
  for (const d of row2) {
    const icon = selected.includes(d.id) ? '✅' : '⬜';
    kb.text(`${icon} ${d.name}`, `day:${d.id}`);
  }
  kb.row();
  kb.text('✅ Готово', 'days_done');
  
  return kb;
}

bot.callbackQuery(/^day:(\d)$/, async (ctx) => {
  const day = parseInt(ctx.match![1]);
  const cfg = getConfig();
  
  let days = [...cfg.workDays];
  if (days.includes(day)) {
    days = days.filter(d => d !== day);
  } else {
    days.push(day);
  }
  days.sort((a, b) => a - b);
  
  setConfig({ workDays: days });
  
  await ctx.editMessageReplyMarkup({ reply_markup: buildDaysKeyboard(days) });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('days_done', async (ctx) => {
  await ctx.editMessageText(
    `✅ Расписание сохранено!\n\n` +
    `Время работы по умолчанию: 10:00 — 20:00\n\n` +
    `Хотите настроить предоплату через СБП?`,
    {
      reply_markup: new InlineKeyboard()
        .text('💳 Да, настроить СБП', 'setup_payment').row()
        .text('⏭ Пропустить', 'setup_done')
    }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('setup_payment', async (ctx) => {
  ctx.session.awaitingPaymentPhone = true;
  
  await ctx.editMessageText(
    `💳 *Настройка СБП*\n\n` +
    `Введите номер телефона для переводов:\n\n` +
    `_Например: +79991234567_`,
    { parse_mode: 'Markdown' }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('setup_done', async (ctx) => {
  const cfg = getConfig();
  
  await ctx.editMessageText(
    `🎉 *Бот настроен!*\n\n` +
    `Теперь можете отправить клиентам ссылку:\n` +
    `t.me/${ctx.me.username}\n\n` +
    `Или вставьте в Instagram 💕`,
    { parse_mode: 'Markdown' }
  );
  
  // Показываем главное меню админки
  setTimeout(() => showAdminHome(ctx, true), 1500);
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// АДМИНКА — ГЛАВНОЕ МЕНЮ
// ═══════════════════════════════════════════════════════════════════════════

async function showAdminHome(ctx: MyContext, sendNew = false) {
  // Мультитенант: берём данные мастера из сессии
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.reply('❌ Ошибка: мастер не определён. Напиши /admin');
    return;
  }
  
  const master = getMaster(masterId);
  if (!master) {
    await ctx.reply('❌ Ошибка: мастер не найден.');
    return;
  }
  
  // Получаем статистику для этого мастера
  const pending = getPendingBookingsByMaster(masterId).length;
  const upcoming = getUpcomingBookingsByMaster(masterId).length;
  const galleryCount = getGalleryCountByMaster(masterId);
  const reviewsCount = getReviewsCountByMaster(masterId);
  const avgRating = getAverageRatingByMaster(masterId);
  
  // 🆕 Статус подписки
  const subscription = getSubscription(masterId);
  let subStatus = '❓ Нет подписки';
  let subIcon = '❓';
  
  if (subscription) {
    const isActive = isSubscriptionActive(masterId);
    const daysLeft = subscription.expiresAt 
      ? Math.ceil((new Date(subscription.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      : 0;
    
    if (subscription.status === 'trial') {
      subIcon = '🎁';
      subStatus = `🎁 Trial${daysLeft > 0 ? ` (${daysLeft} дн.)` : ' (истёк)'}`;
    } else if (subscription.status === 'active') {
      subIcon = '✅';
      subStatus = `✅ Активна${daysLeft > 0 ? ` (${daysLeft} дн.)` : ''}`;
    } else if (subscription.status === 'expired') {
      subIcon = '⚠️';
      subStatus = '⚠️ Истекла';
    } else if (subscription.status === 'cancelled') {
      subIcon = '❌';
      subStatus = '❌ Отменена';
    }
  }
  
  const text = 
    `🏠 *Панель мастера*\n\n` +
    `👤 ${master.name}\n` +
    `📅 Записей: ${upcoming}\n` +
    `${pending > 0 ? `⏳ Ожидают: ${pending}\n` : ''}` +
    `📸 Фото: ${galleryCount}\n` +
    `${reviewsCount > 0 ? `⭐ Рейтинг: ${avgRating} (${reviewsCount})\n` : ''}` +
    `💳 СБП: ${master.payment.enabled ? '✅' : '❌'}\n` +
    `${subStatus}\n\n` +
    `Ссылка для клиентов:\n\`t.me/${ctx.me.username}?start=${master.code}\``;
  
  const kb = new InlineKeyboard()
    .text(`📋 Записи${pending > 0 ? ` (${pending}⏳)` : ''}`, 'a_bookings').row()
    .text('💅 Услуги', 'a_services').text('📸 Галерея', 'a_gallery').row()
    .text('⭐ Отзывы', 'a_reviews').text('📢 Акции', 'a_promos').row()
    .text('📊 Статистика', 'a_stats').text('⚙️ Настройки', 'a_settings').row()
    .text(`${subIcon} Подписка`, 'a_subscription');
  
  if (sendNew) {
    await ctx.reply(text, { parse_mode: 'Markdown', reply_markup: kb });
  } else if (ctx.callbackQuery) {
    await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: kb });
    await ctx.answerCallbackQuery();
  } else {
    await ctx.reply(text, { parse_mode: 'Markdown', reply_markup: kb });
  }
}

bot.callbackQuery('a_home', async (ctx) => {
  await showAdminHome(ctx);
});

// ═══════════════════════════════════════════════════════════════════════════
// АДМИНКА — ЗАПИСИ
// ═══════════════════════════════════════════════════════════════════════════

bot.callbackQuery('a_bookings', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const pending = getPendingBookingsByMaster(masterId);
  const upcoming = getUpcomingBookingsByMaster(masterId).filter(b => b.status === 'confirmed');
  
  let text = '📋 *Записи*\n\n';
  
  if (pending.length > 0) {
    text += `⏳ *Ожидают подтверждения:* ${pending.length}\n\n`;
  }
  
  if (upcoming.length > 0) {
    text += `📅 *Ближайшие:*\n`;
    for (const b of upcoming.slice(0, 5)) {
      const svc = getService(b.serviceId);
      text += `• ${formatDateShort(b.date)} ${b.time} — ${b.clientName}\n`;
    }
  } else {
    text += `_Записей пока нет_`;
  }
  
  const kb = new InlineKeyboard();
  if (pending.length > 0) {
    kb.text(`⏳ Подтвердить (${pending.length})`, 'a_pending').row();
  }
  kb.text('📅 Все записи', 'a_all_bookings').row();
  kb.text('« Назад', 'a_home');
  
  await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: kb });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_pending', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const pending = getPendingBookingsByMaster(masterId);
  
  if (pending.length === 0) {
    await ctx.answerCallbackQuery({ text: '✨ Нет ожидающих' });
    return;
  }
  
  // Показываем первую ожидающую
  const b = pending[0];
  const svc = getService(b.serviceId);
  
  await ctx.editMessageText(
    `⏳ *Ожидает подтверждения*\n` +
    `(${pending.length} всего)\n\n` +
    `👤 ${b.clientName}${b.clientUsername ? ` @${b.clientUsername}` : ''}\n` +
    `${b.clientPhone ? `📱 ${b.clientPhone}\n` : ''}` +
    `✨ ${svc?.name}\n` +
    `📅 ${formatDateRu(b.date)} в ${b.time}\n` +
    `💰 ${svc?.price}₽\n` +
    `${b.comment ? `💬 "${b.comment}"` : ''}`,
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .text('✅ Подтвердить', `m_ok:${b.id}`).text('❌ Отклонить', `m_no:${b.id}`).row()
        .text('« Назад', 'a_bookings')
    }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_all_bookings', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const all = getUpcomingBookingsByMaster(masterId).slice(0, 10);
  
  if (all.length === 0) {
    await ctx.editMessageText(
      '📭 *Нет записей*\n\nПоделитесь ссылкой на бота с клиентами!',
      { parse_mode: 'Markdown', reply_markup: new InlineKeyboard().text('« Назад', 'a_bookings') }
    );
    return ctx.answerCallbackQuery();
  }
  
  let text = '📅 *Все записи:*\n\nНажми на запись чтобы отметить выполненной:\n\n';
  
  const statusIcons: Record<string, string> = {
    'confirmed': '✅',
    'pending': '⏳',
    'awaiting_payment': '💳',
    'completed': '✔️',
    'cancelled': '❌'
  };
  
  const kb = new InlineKeyboard();
  for (const b of all) {
    const svc = getService(b.serviceId);
    const icon = statusIcons[b.status] || '❓';
    kb.text(`${icon} ${formatDateShort(b.date)} ${b.time} • ${b.clientName}`, `a_booking:${b.id}`).row();
  }
  kb.text('« Назад', 'a_bookings');
  
  await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: kb });
  await ctx.answerCallbackQuery();
});

// Детали записи для мастера
bot.callbackQuery(/^a_booking:(.+)$/, async (ctx) => {
  const bookingId = ctx.match![1];
  const b = getBooking(bookingId);
  if (!b) return ctx.answerCallbackQuery({ text: 'Не найдено' });
  
  const svc = getService(b.serviceId);
  const client = getClient(b.clientId);
  const noshowInfo = client && client.noshowCount > 0 ? ` (${client.noshowCount} пропусков ⚠️)` : '';
  
  const kb = new InlineKeyboard();
  if (b.status === 'confirmed') {
    kb.text(btn.completed, `m_complete:${b.id}`)
      .text(btn.noShow, `m_noshow:${b.id}`).row();
  }
  kb.text('❌ Отменить', `m_no:${b.id}`).row();
  kb.text('« Назад', 'a_all_bookings');
  
  await ctx.editMessageText(
    `📋 *Запись*\n\n` +
    `👤 ${b.clientName}${noshowInfo}${b.clientUsername ? ` @${b.clientUsername}` : ''}\n` +
    `✨ ${svc?.name}\n` +
    `📅 ${formatDateRu(b.date)} в ${b.time}\n` +
    `💰 ${svc?.price}₽\n` +
    `${b.comment ? `💬 "${b.comment}"` : ''}\n\n` +
    `Статус: ${b.status === 'confirmed' ? '✅ Подтверждена' : '⏳ Ожидает'}`,
    { parse_mode: 'Markdown', reply_markup: kb }
  );
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// АДМИНКА — УСЛУГИ
// ═══════════════════════════════════════════════════════════════════════════

bot.callbackQuery('a_services', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }

  const services = getServicesByMaster(masterId);

  // Используем текст из texts.ts с инструкцией
  let text = ta.services(services.length);

  if (services.length > 0) {
    for (const s of services) {
      text += `• ${s.name}\n  ⏱ ${s.duration} мин • 💰 ${s.price}₽\n\n`;
    }
  }

  const kb = new InlineKeyboard()
    .text('➕ Добавить услугу', 'a_add_service').row();

  if (services.length > 0) {
    kb.text('✏️ Редактировать', 'a_edit_services').row();
  }

  kb.text(btn.templates, 'a_templates').row();
  kb.text('« Назад', 'a_home');

  await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: kb });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_templates', async (ctx) => {
  await ctx.editMessageText(
    ta.templates,
    { parse_mode: 'Markdown', reply_markup: buildTemplatesKeyboard().row().text('« Назад', 'a_services') }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_add_service', async (ctx) => {
  ctx.session.awaitingNewService = 'name';
  ctx.session.newService = {};
  
  await ctx.editMessageText(
    '➕ *Новая услуга*\n\n' +
    'Введите название:\n\n' +
    '_Например: 💅 Маникюр с дизайном_',
    { parse_mode: 'Markdown' }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_edit_services', async (ctx) => {
  const services = getServices();
  const kb = new InlineKeyboard();
  
  for (const s of services) {
    kb.text(`${s.name}`, `a_edit_svc:${s.id}`).row();
  }
  kb.text('« Назад', 'a_services');
  
  await ctx.editMessageText(
    '✏️ *Выберите услугу для редактирования:*',
    { parse_mode: 'Markdown', reply_markup: kb }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^a_edit_svc:(.+)$/, async (ctx) => {
  const svcId = ctx.match![1];
  const svc = getService(svcId);
  if (!svc) return ctx.answerCallbackQuery({ text: 'Не найдено' });
  
  await ctx.editMessageText(
    `✏️ *${svc.name}*\n\n` +
    `⏱ Длительность: ${svc.duration} мин\n` +
    `💰 Цена: ${svc.price}₽\n\n` +
    `Что изменить?`,
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .text('📝 Название', `a_svc_name:${svcId}`).row()
        .text('⏱ Время', `a_svc_dur:${svcId}`).text('💰 Цена', `a_svc_price:${svcId}`).row()
        .text('🗑 Удалить', `a_svc_del:${svcId}`).row()
        .text('« Назад', 'a_edit_services')
    }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^a_svc_(name|dur|price):(.+)$/, async (ctx) => {
  const field = ctx.match![1] as 'name' | 'price' | 'duration';
  const svcId = ctx.match![2];
  const fieldMap = { name: 'name', dur: 'duration', price: 'price' } as const;
  
  ctx.session.awaitingServiceEdit = { id: svcId, field: fieldMap[field as keyof typeof fieldMap] };
  
  const prompts = {
    name: 'Введите новое название:',
    dur: 'Введите длительность в минутах:',
    price: 'Введите новую цену:'
  };
  
  await ctx.editMessageText(prompts[field as keyof typeof prompts]);
  await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^a_svc_del:(.+)$/, async (ctx) => {
  const svcId = ctx.match![1];
  const svc = getService(svcId);
  
  await ctx.editMessageText(
    `🗑 Удалить "${svc?.name}"?`,
    {
      reply_markup: new InlineKeyboard()
        .text('✅ Да, удалить', `a_svc_del_yes:${svcId}`)
        .text('❌ Нет', `a_edit_svc:${svcId}`)
    }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^a_svc_del_yes:(.+)$/, async (ctx) => {
  const svcId = ctx.match![1];
  deleteService(svcId);
  
  await ctx.answerCallbackQuery({ text: '✅ Удалено' });
  
  // Возвращаемся к списку
  const services = getServices();
  if (services.length === 0) {
    await ctx.editMessageText(
      '💅 *Услуги*\n\n_Услуг пока нет_',
      { parse_mode: 'Markdown', reply_markup: new InlineKeyboard().text('➕ Добавить', 'a_add_service').row().text('« Назад', 'a_home') }
    );
  } else {
    // Показываем список для редактирования
    const kb = new InlineKeyboard();
    for (const s of services) {
      kb.text(`${s.name}`, `a_edit_svc:${s.id}`).row();
    }
    kb.text('« Назад', 'a_services');
    await ctx.editMessageText('✏️ *Выберите услугу:*', { parse_mode: 'Markdown', reply_markup: kb });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// АДМИНКА — НАСТРОЙКИ
// ═══════════════════════════════════════════════════════════════════════════

bot.callbackQuery('a_settings', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const master = getMaster(masterId);
  if (!master) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не найден' });
    return;
  }
  
  const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const workDaysStr = master.workDays.map(d => days[d]).join(', ');
  const blacklistCount = getBlacklistedClients().length;
  const waitlistCount = getWaitlistCount();
  
  await ctx.editMessageText(
    `⚙️ *Настройки*\n\n` +
    `👤 Имя: ${master.name}\n` +
    `📅 Рабочие дни: ${workDaysStr}\n` +
    `🕐 Время: ${master.workStart} — ${master.workEnd}\n` +
    `💳 СБП: ${master.payment.enabled ? `✅ ${master.payment.phone}` : '❌ выключен'}\n` +
    `🎂 Дни рождения: ${master.birthdayEnabled ? '✅ спрашиваем' : '❌ выключено'}\n` +
    `${blacklistCount > 0 ? `🚫 Чёрный список: ${blacklistCount}\n` : ''}` +
    `${waitlistCount > 0 ? `📋 В очереди: ${waitlistCount}\n` : ''}`,
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .text('👤 Изменить имя', 'a_set_name').row()
        .text('📅 Рабочие дни', 'a_set_days').row()
        .text('💳 Настроить СБП', 'a_set_payment').row()
        .text(master.birthdayEnabled ? '🎂 Выкл. дни рождения' : '🎂 Вкл. дни рождения', 'a_toggle_birthday').row()
        .text('🚫 Заблокировать дату', 'a_block').row()
        .text(btn.problemClients, 'a_problem_clients').text(btn.waitlistMenu, 'a_waitlist').row()
        .text('« Назад', 'a_home')
    }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_toggle_birthday', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const master = getMaster(masterId);
  if (!master) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не найден' });
    return;
  }
  
  const newState = !master.birthdayEnabled;
  updateMaster(masterId, { birthdayEnabled: newState });
  
  await ctx.answerCallbackQuery(newState ? '🎂 Дни рождения включены' : '🎂 Дни рождения выключены');
  
  // Обновляем меню настроек
  const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const workDaysStr = master.workDays.map(d => days[d]).join(', ');
  
  await ctx.editMessageText(
    `⚙️ *Настройки*\n\n` +
    `👤 Имя: ${master.name}\n` +
    `📅 Рабочие дни: ${workDaysStr}\n` +
    `🕐 Время: ${master.workStart} — ${master.workEnd}\n` +
    `💳 СБП: ${master.payment.enabled ? `✅ ${master.payment.phone}` : '❌ выключен'}\n` +
    `🎂 Дни рождения: ${newState ? '✅ спрашиваем' : '❌ выключено'}`,
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .text('👤 Изменить имя', 'a_set_name').row()
        .text('📅 Рабочие дни', 'a_set_days').row()
        .text('💳 Настроить СБП', 'a_set_payment').row()
        .text(newState ? '🎂 Выкл. дни рождения' : '🎂 Вкл. дни рождения', 'a_toggle_birthday').row()
        .text('🚫 Заблокировать дату', 'a_block').row()
        .text('« Назад', 'a_home')
    }
  );
});

bot.callbackQuery('a_set_name', async (ctx) => {
  ctx.session.awaitingName = true;
  await ctx.editMessageText('👤 Введите ваше имя:');
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_set_days', async (ctx) => {
  await ctx.editMessageText(
    '📅 *Рабочие дни*\n\nНажмите чтобы вкл/выкл:',
    { parse_mode: 'Markdown', reply_markup: buildDaysKeyboard(getConfig().workDays) }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_set_payment', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const master = getMaster(masterId);
  if (!master) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не найден' });
    return;
  }
  
  if (master.payment.enabled) {
    await ctx.editMessageText(
      `💳 *СБП настроен*\n\n` +
      `📱 ${master.payment.phone}\n` +
      `🏦 ${master.payment.bankName}\n` +
      `👤 ${master.payment.recipientName}\n` +
      `💰 Предоплата: ${master.payment.defaultPrepayment}₽`,
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text('✏️ Изменить', 'a_pay_edit').row()
          .text('❌ Отключить СБП', 'a_pay_off').row()
          .text('« Назад', 'a_settings')
      }
    );
  } else {
    await ctx.editMessageText(
      `💳 *СБП не настроен*\n\n` +
      `Хотите принимать предоплату от клиентов?`,
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text('✅ Настроить СБП', 'a_pay_edit').row()
          .text('« Назад', 'a_settings')
      }
    );
  }
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_pay_edit', async (ctx) => {
  ctx.session.awaitingPaymentPhone = true;
  await ctx.editMessageText(
    '💳 *Настройка СБП*\n\nВведите номер телефона:\n_+79991234567_',
    { parse_mode: 'Markdown' }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_pay_off', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  updateMasterPayment(masterId, { enabled: false });
  await ctx.answerCallbackQuery({ text: '✅ СБП отключен' });
  
  await ctx.editMessageText(
    `💳 *СБП отключен*\n\nКлиенты будут записываться без предоплаты.`,
    { parse_mode: 'Markdown', reply_markup: new InlineKeyboard().text('« Назад', 'a_settings') }
  );
});

bot.callbackQuery('a_block', async (ctx) => {
  const blocked = getBlockedSlots();
  const dates = getAvailableDates(14);
  
  let text = '🚫 *Заблокировать дату*\n\n';
  
  if (blocked.length > 0) {
    text += 'Заблокировано:\n';
    blocked.forEach((s, i) => {
      text += `• ${formatDateRu(s.date)}${s.time ? ` ${s.time}` : ''}\n`;
    });
    text += '\n';
  }
  
  text += 'Выберите дату для блокировки:';
  
  const kb = new InlineKeyboard();
  for (let i = 0; i < Math.min(dates.length, 8); i += 2) {
    if (dates[i + 1]) {
      kb.text(formatDateShort(dates[i]), `a_block_d:${dates[i]}`)
        .text(formatDateShort(dates[i + 1]), `a_block_d:${dates[i + 1]}`).row();
    } else {
      kb.text(formatDateShort(dates[i]), `a_block_d:${dates[i]}`).row();
    }
  }
  
  if (blocked.length > 0) {
    kb.text('🔓 Разблокировать', 'a_unblock').row();
  }
  kb.text('« Назад', 'a_settings');
  
  await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: kb });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^a_block_d:(.+)$/, async (ctx) => {
  const date = ctx.match![1];
  addBlockedSlot(date);
  await ctx.answerCallbackQuery({ text: `✅ ${formatDateShort(date)} заблокирован` });
  
  // Обновляем меню блокировки
  const blocked = getBlockedSlots();
  const dates = getAvailableDates(14);
  
  let text = '🚫 *Заблокировать дату*\n\nЗаблокировано:\n';
  blocked.forEach(s => {
    text += `• ${formatDateRu(s.date)}${s.time ? ` ${s.time}` : ''}\n`;
  });
  
  const kb = new InlineKeyboard();
  for (let i = 0; i < Math.min(dates.length, 8); i += 2) {
    if (dates[i + 1]) {
      kb.text(formatDateShort(dates[i]), `a_block_d:${dates[i]}`)
        .text(formatDateShort(dates[i + 1]), `a_block_d:${dates[i + 1]}`).row();
    } else {
      kb.text(formatDateShort(dates[i]), `a_block_d:${dates[i]}`).row();
    }
  }
  kb.text('🔓 Разблокировать', 'a_unblock').row();
  kb.text('« Назад', 'a_settings');
  
  await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: kb });
});

bot.callbackQuery('a_unblock', async (ctx) => {
  const blocked = getBlockedSlots();
  const kb = new InlineKeyboard();
  
  for (const s of blocked) {
    kb.text(`🔓 ${formatDateShort(s.date)}`, `a_unblock_d:${s.date}`).row();
  }
  kb.text('« Назад', 'a_block');
  
  await ctx.editMessageText('🔓 *Выберите дату для разблокировки:*', { parse_mode: 'Markdown', reply_markup: kb });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^a_unblock_d:(.+)$/, async (ctx) => {
  const date = ctx.match![1];
  removeBlockedSlot(date);
  await ctx.answerCallbackQuery({ text: '✅ Разблокировано' });
  
  // Возвращаемся
  const blocked = getBlockedSlots();
  if (blocked.length === 0) {
    await ctx.editMessageText(
      '🚫 *Нет заблокированных дат*',
      { parse_mode: 'Markdown', reply_markup: new InlineKeyboard().text('« Назад', 'a_settings') }
    );
  } else {
    const kb = new InlineKeyboard();
    for (const s of blocked) {
      kb.text(`🔓 ${formatDateShort(s.date)}`, `a_unblock_d:${s.date}`).row();
    }
    kb.text('« Назад', 'a_block');
    await ctx.editMessageText('🔓 *Выберите дату:*', { parse_mode: 'Markdown', reply_markup: kb });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// АДМИНКА — СТАТИСТИКА
// ═══════════════════════════════════════════════════════════════════════════

// Показать статистику с выбранным периодом
async function showStats(ctx: MyContext, period: 'today' | 'week' | 'month' | 'all' = 'week') {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }

  const stats = getStatsByPeriod(masterId, period);

  const periodNames = {
    today: 'сегодня',
    week: 'неделя',
    month: 'месяц',
    all: 'всё время'
  };

  const text = ta.stats(
    periodNames[period],
    stats.total,
    stats.completed,
    stats.cancelled,
    stats.revenue,
    stats.avgCheck,
    stats.conversion,
    stats.topService,
    stats.comparison
  );

  // Кнопки периодов с выделением текущего
  const kb = new InlineKeyboard();

  const periods: Array<{ key: 'today' | 'week' | 'month' | 'all'; label: string }> = [
    { key: 'today', label: period === 'today' ? '• Сегодня' : 'Сегодня' },
    { key: 'week', label: period === 'week' ? '• Неделя' : 'Неделя' },
    { key: 'month', label: period === 'month' ? '• Месяц' : 'Месяц' },
    { key: 'all', label: period === 'all' ? '• Всё' : 'Всё' }
  ];

  kb.text(periods[0].label, 'a_stats:today')
    .text(periods[1].label, 'a_stats:week')
    .text(periods[2].label, 'a_stats:month')
    .text(periods[3].label, 'a_stats:all').row();
  kb.text('« Назад', 'a_home');

  await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: kb });
  await ctx.answerCallbackQuery();
}

bot.callbackQuery('a_stats', async (ctx) => {
  await showStats(ctx, 'week');
});

bot.callbackQuery(/^a_stats:(today|week|month|all)$/, async (ctx) => {
  const period = ctx.match![1] as 'today' | 'week' | 'month' | 'all';
  await showStats(ctx, period);
});

// ═══════════════════════════════════════════════════════════════════════════
// ОБРАБОТКА ТЕКСТА (для админки)
// ═══════════════════════════════════════════════════════════════════════════

bot.on('message:text', async (ctx, next) => {
  const masterId = ctx.session.masterId;
  const text = ctx.message.text.trim();
  const isMaster = ctx.session.isMaster && masterId;

  // Регистрация нового мастера — ввод имени
  if (ctx.session.awaitingMasterName && ctx.from) {
    ctx.session.awaitingMasterName = false;

    const newMaster = createMaster({
      id: ctx.from.id,
      name: text, // Используем введённое имя
      username: ctx.from.username
    });

    // Создаём trial подписку на 14 дней
    createSubscription(newMaster.id, 'basic', 14);

    ctx.session.masterId = newMaster.id;
    ctx.session.isMaster = true;

    await ctx.reply(
      to.registered(newMaster.name, ctx.me.username, newMaster.code),
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text('✨ Настроить услуги', 'a_services').row()
          .text('📅 Расписание', 'a_set_days').row()
          .text('💳 СБП', 'a_set_payment')
      }
    );
    return;
  }

  if (!isMaster) return next();
  
  // Имя
  if (ctx.session.awaitingName) {
    ctx.session.awaitingName = false;
    updateMaster(masterId!, { name: text });
    await ctx.reply(`✅ Имя изменено: ${text}`, {
      reply_markup: new InlineKeyboard().text('« Назад', 'a_settings')
    });
    return;
  }
  
  // Новая услуга
  if (ctx.session.awaitingNewService === 'name') {
    ctx.session.newService = { name: text };
    ctx.session.awaitingNewService = 'price';
    await ctx.reply('💰 Введите цену:');
    return;
  }
  if (ctx.session.awaitingNewService === 'price') {
    ctx.session.newService!.price = parseInt(text) || 1000;
    ctx.session.awaitingNewService = 'duration';
    await ctx.reply('⏱ Введите длительность в минутах:');
    return;
  }
  if (ctx.session.awaitingNewService === 'duration') {
    ctx.session.newService!.duration = parseInt(text) || 60;
    
    const svc: Service = {
      id: 'svc_' + Date.now(),
      name: ctx.session.newService!.name!,
      price: ctx.session.newService!.price!,
      duration: ctx.session.newService!.duration!
    };
    addServiceForMaster(masterId!, svc);

    ctx.session.awaitingNewService = undefined;
    ctx.session.newService = undefined;

    await ctx.reply(
      ta.serviceAdded(svc.name, svc.duration, svc.price),
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text(btn.addMoreService, 'a_add_service').row()
          .text('« К услугам', 'a_services')
      }
    );
    return;
  }
  
  // Редактирование услуги
  if (ctx.session.awaitingServiceEdit) {
    const { id, field } = ctx.session.awaitingServiceEdit;
    let value: string | number = text;
    if (field === 'price' || field === 'duration') {
      value = parseInt(text) || 0;
    }
    updateService(id, { [field]: value });
    ctx.session.awaitingServiceEdit = undefined;
    
    await ctx.reply('✅ Сохранено!', {
      reply_markup: new InlineKeyboard().text('« Назад', `a_edit_svc:${id}`)
    });
    return;
  }
  
  // СБП настройка
  if (ctx.session.awaitingPaymentPhone) {
    ctx.session.awaitingPaymentPhone = false;
    updateMasterPayment(masterId!, { phone: text });
    ctx.session.awaitingPaymentBank = true;
    await ctx.reply('🏦 Введите название банка:\n_Сбер, Тинькофф, Альфа..._', { parse_mode: 'Markdown' });
    return;
  }
  if (ctx.session.awaitingPaymentBank) {
    ctx.session.awaitingPaymentBank = false;
    updateMasterPayment(masterId!, { bankName: text });
    ctx.session.awaitingPaymentName = true;
    await ctx.reply('👤 Введите имя получателя:\n_Как отображается в СБП_', { parse_mode: 'Markdown' });
    return;
  }
  if (ctx.session.awaitingPaymentName) {
    ctx.session.awaitingPaymentName = false;
    updateMasterPayment(masterId!, { recipientName: text });
    ctx.session.awaitingPaymentAmount = true;
    await ctx.reply('💰 Введите сумму предоплаты:\n_Например: 500_', { parse_mode: 'Markdown' });
    return;
  }
  if (ctx.session.awaitingPaymentAmount) {
    ctx.session.awaitingPaymentAmount = false;
    updateMasterPayment(masterId!, { defaultPrepayment: parseInt(text) || 500, enabled: true });
    
    const master = getMaster(masterId!);
    if (master) {
      await ctx.reply(
        `✅ *СБП настроен!*\n\n` +
        `📱 ${master.payment.phone}\n` +
        `🏦 ${master.payment.bankName}\n` +
        `👤 ${master.payment.recipientName}\n` +
        `💰 ${master.payment.defaultPrepayment}₽`,
        { parse_mode: 'Markdown', reply_markup: new InlineKeyboard().text('« Назад', 'a_settings') }
      );
    }
    return;
  }
  
  // Комментарий от клиента
  if (ctx.session.awaitingComment && ctx.session.pendingBookingId) {
    ctx.session.awaitingComment = false;
    const bookingId = ctx.session.pendingBookingId;
    ctx.session.pendingBookingId = undefined;
    
    updateBooking(bookingId, { comment: text });
    const booking = getBooking(bookingId);
    if (booking) await finalizeBooking(ctx, booking);
    return;
  }
  
  await next();
});

// ═══════════════════════════════════════════════════════════════════════════
// КЛИЕНТСКАЯ ЧАСТЬ
// ═══════════════════════════════════════════════════════════════════════════

bot.callbackQuery('services', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Выбери мастера через /start' });
    return;
  }
  
  const services = getServicesByMaster(masterId);
  let text = '✨ *Услуги и цены:*\n\n';
  for (const s of services) {
    text += `*${s.name}*\n⏱ ${s.duration} мин • 💰 ${s.price}₽\n\n`;
  }
  
  await ctx.editMessageText(text, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text('💅 Записаться', 'book').row().text('« Назад', 'home')
  });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('book', async (ctx) => {
  // Очищаем состояние записи при входе в флоу
  ctx.session.selectedService = undefined;
  ctx.session.selectedDate = undefined;
  ctx.session.selectedTime = undefined;
  ctx.session.awaitingComment = false;
  ctx.session.pendingBookingId = undefined;
  
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.editMessageText('😔 Сначала выбери мастера через /start', {
      reply_markup: new InlineKeyboard().text('« Назад', 'home')
    });
    return ctx.answerCallbackQuery();
  }
  
  const services = getServicesByMaster(masterId);
  if (services.length === 0) {
    await ctx.editMessageText('😔 Услуги пока не добавлены', {
      reply_markup: new InlineKeyboard().text('« Назад', 'home')
    });
    return ctx.answerCallbackQuery();
  }
  
  const kb = new InlineKeyboard();
  for (const s of services) {
    kb.text(`${s.name} • ${s.price}₽`, `svc:${s.id}`).row();
  }
  kb.text('« Назад', 'home');
  
  await ctx.editMessageText('Выберите услугу 💅', { reply_markup: kb });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^svc:(.+)$/, async (ctx) => {
  const svcId = ctx.match![1];
  ctx.session.selectedService = svcId;
  
  const dates = getAvailableDates(14);
  if (dates.length === 0) {
    await ctx.editMessageText('😔 Нет доступных дат', {
      reply_markup: new InlineKeyboard().text('« Назад', 'book')
    });
    return ctx.answerCallbackQuery();
  }
  
  const kb = new InlineKeyboard();
  for (let i = 0; i < dates.length; i += 2) {
    if (dates[i + 1]) {
      kb.text(formatDateRu(dates[i]), `dt:${dates[i]}`)
        .text(formatDateRu(dates[i + 1]), `dt:${dates[i + 1]}`).row();
    } else {
      kb.text(formatDateRu(dates[i]), `dt:${dates[i]}`).row();
    }
  }
  kb.text('« Назад', 'book');
  
  await ctx.editMessageText('Выберите дату 📅', { reply_markup: kb });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^dt:(.+)$/, async (ctx) => {
  const date = ctx.match![1];
  ctx.session.selectedDate = date;
  
  const svc = getService(ctx.session.selectedService!);
  if (!svc) return ctx.answerCallbackQuery({ text: 'Ошибка' });
  
  const slots = getAvailableSlots(date, svc.duration).filter(s => s.available);
  
  if (slots.length === 0) {
    // Phase 3: Offer waitlist
    const kb = new InlineKeyboard()
      .text(btn.joinWaitlist, `waitlist:${svc.id}`).row()
      .text('« Другой день', `svc:${svc.id}`);
    
    await ctx.editMessageText(t.waitlistOffer(svc.name), {
      parse_mode: 'Markdown',
      reply_markup: kb
    });
    return ctx.answerCallbackQuery();
  }
  
  const kb = new InlineKeyboard();
  for (let i = 0; i < slots.length; i += 3) {
    const row = slots.slice(i, i + 3);
    for (const slot of row) kb.text(slot.time, `tm:${slot.time}`);
    kb.row();
  }
  kb.text('« Назад', `svc:${svc.id}`);
  
  await ctx.editMessageText(`Время на *${formatDateRu(date)}* 🕐`, { parse_mode: 'Markdown', reply_markup: kb });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^tm:(.+)$/, async (ctx) => {
  const time = ctx.match![1];
  ctx.session.selectedTime = time;
  
  const svc = getService(ctx.session.selectedService!);
  const date = ctx.session.selectedDate!;
  
  await ctx.editMessageText(
    t.confirmBooking(svc?.name || '', formatDateRu(date), time, svc?.price || 0),
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .text(btn.confirm, 'confirm').row()
        .text(btn.back, `dt:${date}`)
    }
  );
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('confirm', async (ctx) => {
  const { selectedService, selectedDate, selectedTime } = ctx.session;
  if (!selectedService || !selectedDate || !selectedTime || !ctx.from) {
    return ctx.answerCallbackQuery({ text: 'Ошибка' });
  }
  
  // Phase 3: Check if client is blacklisted
  if (isClientBlacklisted(ctx.from.id)) {
    await ctx.editMessageText(t.clientBlocked, { parse_mode: 'Markdown' });
    return ctx.answerCallbackQuery();
  }
  
  const cfg = getConfig();
  
  // Phase 3: Check if client requires prepay due to no-shows
  const client = getClient(ctx.from.id);
  const requiresFullPrepay = client?.requirePrepay || false;
  
  const booking: Booking = {
    id: `${Date.now()}-${ctx.from.id}`,
    clientId: ctx.from.id,
    clientName: ctx.from.first_name,
    clientUsername: ctx.from.username,
    serviceId: selectedService,
    date: selectedDate,
    time: selectedTime,
    createdAt: new Date().toISOString(),
    status: cfg.payment.enabled ? 'awaiting_payment' : 'confirmed'
  };
  
  addBooking(booking);
  ctx.session.pendingBookingId = booking.id;
  ctx.session.selectedService = undefined;
  ctx.session.selectedDate = undefined;
  ctx.session.selectedTime = undefined;
  
  if (cfg.allowComments) {
    ctx.session.awaitingComment = true;
    await ctx.editMessageText(t.askComment, {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard().text(btn.skipComment, `skip:${booking.id}`)
    });
  } else {
    await ctx.deleteMessage();
    await finalizeBooking(ctx, booking);
  }
  
  await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^skip:(.+)$/, async (ctx) => {
  ctx.session.awaitingComment = false;
  const booking = getBooking(ctx.match![1]);
  if (booking) {
    await ctx.deleteMessage();
    await finalizeBooking(ctx, booking);
  }
  await ctx.answerCallbackQuery();
});

async function finalizeBooking(ctx: MyContext, booking: Booking) {
  const cfg = getConfig();
  const svc = getService(booking.serviceId);
  
  // Сохраняем/обновляем клиента
  if (ctx.from) {
    upsertClient({
      id: ctx.from.id,
      name: ctx.from.first_name,
      username: ctx.from.username
    });
  }
  
  if (cfg.payment.enabled) {
    await ctx.reply(
      t.awaitingPayment(
        cfg.payment.defaultPrepayment,
        cfg.payment.phone,
        cfg.payment.bankName,
        cfg.payment.recipientName
      ),
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text(btn.paid, `paid:${booking.id}`).row()
          .text(btn.cancel, `cancel:${booking.id}`)
      }
    );
  } else {
    updateBooking(booking.id, { status: 'confirmed' });
    await ctx.reply(
      t.bookingSuccess(svc?.name || '', formatDateRu(booking.date), booking.time),
      { parse_mode: 'Markdown' }
    );
    await notifyMaster(booking, false);
    
    // Спрашиваем ДР если включено и не знаем
    if (cfg.birthdayEnabled && ctx.from) {
      const client = getClient(ctx.from.id);
      if (!client?.birthday) {
        setTimeout(async () => {
          try {
            await bot.api.sendMessage(booking.clientId, t.askBirthday, {
              parse_mode: 'Markdown',
              reply_markup: new InlineKeyboard().text(btn.skipReview, 'skip_birthday')
            });
          } catch {}
        }, 3000);
      }
    }
  }
}

async function notifyMaster(booking: Booking, needsConfirm: boolean) {
  const cfg = getConfig();
  if (cfg.masterId === 0) return;
  
  const svc = getService(booking.serviceId);
  const kb = needsConfirm 
    ? new InlineKeyboard().text('✅', `m_ok:${booking.id}`).text('❌', `m_no:${booking.id}`)
    : undefined;
  
  const text = needsConfirm
    ? ta.pendingBooking(booking.clientName, booking.clientUsername, svc?.name || '', formatDateRu(booking.date), booking.time, booking.comment)
    : ta.newBooking(booking.clientName, booking.clientUsername, svc?.name || '', formatDateRu(booking.date), booking.time, booking.comment);
  
  try {
    await bot.api.sendMessage(cfg.masterId, text, { parse_mode: 'Markdown', reply_markup: kb });
  } catch {}
}

bot.callbackQuery(/^paid:(.+)$/, async (ctx) => {
  updateBooking(ctx.match![1], { status: 'pending' });
  await ctx.editMessageText(t.awaitingConfirmation);
  const b = getBooking(ctx.match![1]);
  if (b) await notifyMaster(b, true);
  await ctx.answerCallbackQuery({ text: '✅' });
});

bot.callbackQuery(/^cancel:(.+)$/, async (ctx) => {
  const bookingId = ctx.match![1];
  const booking = getBooking(bookingId);
  
  updateBooking(bookingId, { status: 'cancelled' });
  
  await ctx.editMessageText('❌ Запись отменена\n\nЖдём вас! 💕', {
    reply_markup: new InlineKeyboard().text('💅 Записаться', 'book')
  });
  
  // Phase 3: Check waitlist when slot is freed
  if (booking) {
    await checkAndNotifyWaitlist(booking.serviceId, booking.date, booking.time);
  }
  
  await ctx.answerCallbackQuery();
});

// Phase 3: Helper to notify waitlist when slot freed
async function checkAndNotifyWaitlist(serviceId: string, date: string, time: string) {
  const waitlist = getWaitlistForService(serviceId);
  const relevantEntry = waitlist.find(e => !e.preferredDate || e.preferredDate === date);
  
  if (relevantEntry) {
    const svc = getService(serviceId);
    if (!svc) return;
    
    try {
      await bot.api.sendMessage(relevantEntry.clientId,
        t.waitlistNotify(svc.name, formatDateRu(date), time),
        {
          parse_mode: 'Markdown',
          reply_markup: new InlineKeyboard()
            .text(btn.waitlistBook, `wl_book:${relevantEntry.id}:${date}:${time}`).row()
            .text(btn.waitlistSkip, `wl_skip:${relevantEntry.id}`)
        }
      );
      markWaitlistNotified(relevantEntry.id);
      
      // Notify master
      const cfg = getConfig();
      if (cfg.masterId) {
        try {
          await bot.api.sendMessage(cfg.masterId,
            ta.slotFreed(svc.name, formatDateRu(date), time, relevantEntry.clientName),
            { parse_mode: 'Markdown' }
          );
        } catch {}
      }
    } catch {
      markWaitlistExpired(relevantEntry.id);
    }
  }
}

bot.callbackQuery(/^m_ok:(.+)$/, async (ctx) => {
  const cfg = getConfig();
  if (ctx.from?.id !== cfg.masterId) return;
  
  const b = getBooking(ctx.match![1]);
  if (!b) return ctx.answerCallbackQuery({ text: '?' });
  
  updateBooking(b.id, { status: 'confirmed' });
  await ctx.editMessageText(`✅ ${b.clientName} подтверждена`);
  
  const svc = getService(b.serviceId);
  try {
    await bot.api.sendMessage(b.clientId,
      `✅ *Запись подтверждена!*\n\n✨ ${svc?.name}\n📅 ${formatDateRu(b.date)}\n🕐 ${b.time}\n\nЖдём! 💕`,
      { parse_mode: 'Markdown' });
  } catch {}
  await ctx.answerCallbackQuery({ text: '✅' });
});

bot.callbackQuery(/^m_no:(.+)$/, async (ctx) => {
  const cfg = getConfig();
  if (ctx.from?.id !== cfg.masterId) return;
  
  const b = getBooking(ctx.match![1]);
  if (!b) return;
  
  updateBooking(b.id, { status: 'cancelled' });
  await ctx.editMessageText(`❌ ${b.clientName} отклонена`);
  
  try {
    await bot.api.sendMessage(b.clientId, '😔 Запись не подтверждена. Попробуйте другое время 💕', {
      reply_markup: new InlineKeyboard().text('💅 Записаться', 'book')
    });
  } catch {}
  await ctx.answerCallbackQuery({ text: '❌' });
});

bot.callbackQuery('my_bookings', async (ctx) => {
  if (!ctx.from) return;
  
  const bookings = getClientBookings(ctx.from.id);
  
  if (bookings.length === 0) {
    await ctx.editMessageText('📭 У вас нет записей\n\nЗаписаться? 💕', {
      reply_markup: new InlineKeyboard().text('💅 Да!', 'book').row().text('« Назад', 'home')
    });
    return ctx.answerCallbackQuery();
  }
  
  let text = '📋 *Ваши записи:*\n\n';
  const kb = new InlineKeyboard();
  
  for (const b of bookings.slice(0, 5)) {
    const svc = getService(b.serviceId);
    const icon = b.status === 'confirmed' ? '✅' : '⏳';
    text += `${icon} *${formatDateShort(b.date)}* ${b.time} • ${svc?.name}\n\n`;
    kb.text(`❌ Отменить ${formatDateShort(b.date)}`, `cancel:${b.id}`).row();
  }
  
  kb.text('💅 Новая запись', 'book').row().text('« Назад', 'home');
  
  await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: kb });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('home', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Выбери мастера через /start' });
    return;
  }
  
  const master = getMaster(masterId);
  if (!master) {
    await ctx.answerCallbackQuery({ text: 'Мастер не найден' });
    return;
  }
  
  // Клиентское меню для всех (включая мастера)
  // Админка только через /admin или кнопки a_*
  
  const galleryCount = getGalleryCountByMaster(masterId);
  const reviewsCount = getReviewsCountByMaster(masterId);
  const lastBooking = ctx.from ? getLastCompletedBooking(ctx.from.id) : undefined;
  
  const kb = new InlineKeyboard();
  
  if (lastBooking) {
    kb.text(btn.quickRebook, 'quick_rebook').row();
  }
  
  kb.text(btn.book, 'book').row()
    .text(btn.myBookings, 'my_bookings').row()
    .text(btn.services, 'services');
  
  if (galleryCount > 0) {
    kb.text(btn.gallery, 'gallery');
  }
  if (reviewsCount > 0) {
    kb.text(btn.reviews, 'reviews');
  }
  if (galleryCount > 0 || reviewsCount > 0) {
    kb.row();
  }
  
  kb.text(btn.referral, 'referral');
  
  await ctx.editMessageText(t.welcome(master.name, ctx.from?.first_name || 'Красотка'), {
    parse_mode: 'Markdown',
    reply_markup: kb
  });
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// ГАЛЕРЕЯ — КЛИЕНТ
// ═══════════════════════════════════════════════════════════════════════════

bot.callbackQuery('gallery', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Выбери мастера через /start' });
    return;
  }
  
  const items = getGalleryByMaster(masterId);
  
  if (items.length === 0) {
    await ctx.answerCallbackQuery({ text: 'Галерея пока пуста 💫' });
    return;
  }
  
  // Отправляем фото одним альбомом (до 10)
  const photos = items.slice(0, 10).map((item, i) => ({
    type: 'photo' as const,
    media: item.fileId,
    caption: i === 0 ? t.gallery(items.length) : item.caption,
    parse_mode: 'Markdown' as const
  }));
  
  await ctx.deleteMessage().catch(() => {});
  await ctx.replyWithMediaGroup(photos);
  
  // Кнопка назад
  await ctx.reply('Вернуться в меню?', {
    reply_markup: new InlineKeyboard()
      .text(btn.book, 'book').row()
      .text(btn.home, 'home_new')
  });
  
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('home_new', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Выбери мастера через /start' });
    return;
  }
  
  const master = getMaster(masterId);
  if (!master) {
    await ctx.answerCallbackQuery({ text: 'Мастер не найден' });
    return;
  }
  
  const galleryCount = getGalleryCountByMaster(masterId);
  const reviewsCount = getReviewsCountByMaster(masterId);
  const lastBooking = ctx.from ? getLastCompletedBooking(ctx.from.id) : undefined;
  
  const kb = new InlineKeyboard();
  
  if (lastBooking) {
    kb.text(btn.quickRebook, 'quick_rebook').row();
  }
  
  kb.text(btn.book, 'book').row()
    .text(btn.myBookings, 'my_bookings').row()
    .text(btn.services, 'services');
  
  if (galleryCount > 0) {
    kb.text(btn.gallery, 'gallery');
  }
  if (reviewsCount > 0) {
    kb.text(btn.reviews, 'reviews');
  }
  if (galleryCount > 0 || reviewsCount > 0) {
    kb.row();
  }
  
  kb.text(btn.referral, 'referral');
  
  await ctx.editMessageText(t.welcome(master.name, ctx.from?.first_name || 'Красотка'), {
    parse_mode: 'Markdown',
    reply_markup: kb
  });
  await ctx.answerCallbackQuery();
});

// Заглушка для пустых кнопок
bot.callbackQuery('noop', async (ctx) => {
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// ГАЛЕРЕЯ — АДМИН
// ═══════════════════════════════════════════════════════════════════════════

bot.callbackQuery('a_gallery', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const count = getGalleryCountByMaster(masterId);
  
  const kb = new InlineKeyboard()
    .text(btn.addPhoto, 'a_gallery_add').row();
  
  if (count > 0) {
    kb.text(btn.viewGallery, 'a_gallery_view')
      .text(btn.deletePhoto, 'a_gallery_delete').row();
  }
  
  kb.text(btn.back, 'a_home');
  
  await ctx.editMessageText(ta.gallery(count), {
    parse_mode: 'Markdown',
    reply_markup: kb
  });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_gallery_add', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId || !ctx.session.isMaster) {
    await ctx.answerCallbackQuery({ text: 'Нет доступа' });
    return;
  }
  
  ctx.session.awaitingGalleryPhoto = true;
  
  await ctx.editMessageText(ta.galleryUpload, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text(btn.cancel, 'a_gallery')
  });
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_gallery_view', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const items = getGalleryByMaster(masterId);
  
  if (items.length === 0) {
    await ctx.answerCallbackQuery({ text: 'Галерея пуста' });
    return;
  }
  
  const photos = items.slice(0, 10).map((item, i) => ({
    type: 'photo' as const,
    media: item.fileId,
    caption: item.caption || undefined
  }));
  
  await ctx.deleteMessage().catch(() => {});
  await ctx.replyWithMediaGroup(photos);
  await ctx.reply('Управление галереей', {
    reply_markup: new InlineKeyboard()
      .text(btn.addPhoto, 'a_gallery_add').row()
      .text(btn.back, 'a_home')
  });
  
  await ctx.answerCallbackQuery();
});

bot.callbackQuery('a_gallery_delete', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const items = getGalleryByMaster(masterId);
  
  const kb = new InlineKeyboard();
  for (const item of items.slice(0, 8)) {
    kb.text(`🗑 #${item.id}`, `a_gal_del:${item.id}`).row();
  }
  kb.text(btn.back, 'a_gallery');
  
  await ctx.editMessageText('Выбери фото для удаления:', { reply_markup: kb });
  await ctx.answerCallbackQuery();
});

// Подтверждение удаления фото
bot.callbackQuery(/^a_gal_del:(\d+)$/, async (ctx) => {
  const id = parseInt(ctx.match![1]);
  
  await ctx.editMessageText(`🗑 Удалить фото #${id}?`, {
    reply_markup: new InlineKeyboard()
      .text('✅ Да, удалить', `a_gal_del_yes:${id}`)
      .text('❌ Нет', 'a_gallery_delete')
  });
  await ctx.answerCallbackQuery();
});

// Фактическое удаление фото
bot.callbackQuery(/^a_gal_del_yes:(\d+)$/, async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const id = parseInt(ctx.match![1]);
  deleteGalleryItem(id);
  
  await ctx.answerCallbackQuery({ text: ta.galleryDeleted });
  
  // Возвращаемся в галерею
  const count = getGalleryCountByMaster(masterId);
  const kb = new InlineKeyboard()
    .text(btn.addPhoto, 'a_gallery_add').row();
  
  if (count > 0) {
    kb.text(btn.viewGallery, 'a_gallery_view')
      .text(btn.deletePhoto, 'a_gallery_delete').row();
  }
  
  kb.text(btn.back, 'a_home');
  
  await ctx.editMessageText(ta.gallery(count), {
    parse_mode: 'Markdown',
    reply_markup: kb
  });
});

// Обработка фото для галереи
bot.on('message:photo', async (ctx) => {
  const masterId = ctx.session.masterId;
  
  if (!masterId || !ctx.session.isMaster || !ctx.session.awaitingGalleryPhoto) {
    return;
  }
  
  ctx.session.awaitingGalleryPhoto = false;
  
  const photo = ctx.message.photo[ctx.message.photo.length - 1]; // Самое большое фото
  const caption = ctx.message.caption;
  
  addGalleryItemForMaster(masterId, photo.file_id, caption);
  
  await ctx.reply(ta.galleryAdded, {
    reply_markup: new InlineKeyboard()
      .text(btn.addPhoto, 'a_gallery_add').row()
      .text(btn.back, 'a_gallery')
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// БЫСТРАЯ ПЕРЕЗАПИСЬ
// ═══════════════════════════════════════════════════════════════════════════

// "Как в прошлый раз" — находит последнюю услугу и первый свободный слот
bot.callbackQuery('quick_rebook', async (ctx) => {
  if (!ctx.from) return ctx.answerCallbackQuery({ text: 'Ошибка' });
  
  const lastBooking = getLastCompletedBooking(ctx.from.id);
  if (!lastBooking) {
    await ctx.answerCallbackQuery({ text: 'У тебя ещё не было визитов' });
    return;
  }
  
  const svc = getService(lastBooking.serviceId);
  if (!svc) {
    await ctx.answerCallbackQuery({ text: 'Услуга больше не доступна' });
    return;
  }
  
  // Ищем первый свободный слот
  const dates = getAvailableDates(14);
  let foundDate: string | null = null;
  let foundTime: string | null = null;
  
  for (const date of dates) {
    const slot = getFirstAvailableSlot(date, svc.duration);
    if (slot) {
      foundDate = date;
      foundTime = slot;
      break;
    }
  }
  
  if (!foundDate || !foundTime) {
    await ctx.editMessageText(t.quickNoSlots, {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .text(btn.book, 'book').row()
        .text(btn.back, 'home')
    });
    return ctx.answerCallbackQuery();
  }
  
  await ctx.editMessageText(
    t.quickRebook(svc.name, formatDateRu(foundDate), foundTime),
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .text(btn.quickConfirm, `quick_confirm:${svc.id}:${foundDate}:${foundTime}`).row()
        .text(btn.quickOtherTime, `rebook_choose:${svc.id}`).row()
        .text(btn.back, 'home')
    }
  );
  await ctx.answerCallbackQuery();
});

// Подтверждение быстрой записи
bot.callbackQuery(/^quick_confirm:(.+):(.+):(.+)$/, async (ctx) => {
  const serviceId = ctx.match![1];
  const dateStr = ctx.match![2];
  const time = ctx.match![3];
  
  if (!ctx.from) return ctx.answerCallbackQuery({ text: 'Ошибка' });
  
  const svc = getService(serviceId);
  const cfg = getConfig();
  
  if (!svc) return ctx.answerCallbackQuery({ text: 'Услуга не найдена' });
  
  // Проверяем что слот ещё свободен
  const slots = getAvailableSlots(dateStr, svc.duration);
  const slotAvailable = slots.some(s => s.time === time && s.available);
  
  if (!slotAvailable) {
    await ctx.editMessageText(
      `😔 Упс, это время уже занято!\n\nДавай выберем другое:`,
      {
        reply_markup: new InlineKeyboard()
          .text(btn.quickOtherTime, `rebook_choose:${serviceId}`).row()
          .text(btn.back, 'home')
      }
    );
    return ctx.answerCallbackQuery();
  }
  
  // Создаём запись
  const booking: Booking = {
    id: `${Date.now()}-${ctx.from.id}`,
    clientId: ctx.from.id,
    clientName: ctx.from.first_name,
    clientUsername: ctx.from.username,
    serviceId,
    date: dateStr,
    time,
    createdAt: new Date().toISOString(),
    status: cfg.payment.enabled ? 'awaiting_payment' : 'confirmed'
  };
  
  addBooking(booking);
  
  if (cfg.payment.enabled) {
    await ctx.editMessageText(
      t.awaitingPayment(
        cfg.payment.defaultPrepayment,
        cfg.payment.phone,
        cfg.payment.bankName,
        cfg.payment.recipientName
      ),
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text(btn.paid, `paid:${booking.id}`).row()
          .text(btn.cancel, `cancel:${booking.id}`)
      }
    );
  } else {
    await ctx.editMessageText(
      t.rebookSuccess(svc.name, formatDateRu(dateStr), time),
      { parse_mode: 'Markdown' }
    );
    
    // Уведомляем мастера
    if (cfg.masterId) {
      try {
        await bot.api.sendMessage(cfg.masterId,
          ta.newBooking(ctx.from.first_name, ctx.from.username, svc.name, formatDateRu(dateStr), time),
          { parse_mode: 'Markdown' }
        );
      } catch {}
    }
  }
  
  await ctx.answerCallbackQuery({ text: '✅ Записала!' });
});

// ═══════════════════════════════════════════════════════════════════════════
// ПОВТОРНАЯ ЗАПИСЬ (после визита)
// ═══════════════════════════════════════════════════════════════════════════

// Быстрая повторная запись на предложенную дату
bot.callbackQuery(/^rebook:(.+):(.+):(.+)$/, async (ctx) => {
  const serviceId = ctx.match![1];
  const dateStr = ctx.match![2];
  const time = ctx.match![3];
  
  if (!ctx.from) return ctx.answerCallbackQuery({ text: 'Ошибка' });
  
  const svc = getService(serviceId);
  const cfg = getConfig();
  
  if (!svc) return ctx.answerCallbackQuery({ text: 'Услуга не найдена' });
  
  // Проверяем что слот ещё свободен
  const slots = getAvailableSlots(dateStr, svc.duration);
  const slotAvailable = slots.some(s => s.time === time && s.available);
  
  if (!slotAvailable) {
    // Слот занят, предлагаем выбрать другое время
    await ctx.editMessageText(
      `😔 Упс, это время уже занято!\n\nДавай выберем другое:`,
      {
        reply_markup: new InlineKeyboard()
          .text(btn.rebookChooseDate, `rebook_choose:${serviceId}`).row()
          .text(btn.rebookNo, 'rebook_no')
      }
    );
    return ctx.answerCallbackQuery();
  }
  
  // Создаём запись
  const booking: Booking = {
    id: `${Date.now()}-${ctx.from.id}`,
    clientId: ctx.from.id,
    clientName: ctx.from.first_name,
    clientUsername: ctx.from.username,
    serviceId,
    date: dateStr,
    time,
    createdAt: new Date().toISOString(),
    status: cfg.payment.enabled ? 'awaiting_payment' : 'confirmed'
  };
  
  addBooking(booking);
  
  if (cfg.payment.enabled) {
    await ctx.editMessageText(
      t.awaitingPayment(
        cfg.payment.defaultPrepayment,
        cfg.payment.phone,
        cfg.payment.bankName,
        cfg.payment.recipientName
      ),
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text(btn.paid, `paid:${booking.id}`).row()
          .text(btn.cancel, `cancel:${booking.id}`)
      }
    );
  } else {
    await ctx.editMessageText(
      t.rebookSuccess(svc.name, formatDateRu(dateStr), time),
      { parse_mode: 'Markdown' }
    );
    
    // Уведомляем мастера
    if (cfg.masterId) {
      try {
        await bot.api.sendMessage(cfg.masterId,
          ta.newBooking(ctx.from.first_name, ctx.from.username, svc.name, formatDateRu(dateStr), time),
          { parse_mode: 'Markdown' }
        );
      } catch {}
    }
  }
  
  await ctx.answerCallbackQuery({ text: '✅ Записала!' });
});

// Выбор другой даты для повторной записи
bot.callbackQuery(/^rebook_choose:(.+)$/, async (ctx) => {
  const serviceId = ctx.match![1];
  ctx.session.selectedService = serviceId;
  
  const dates = getAvailableDates(14);
  if (dates.length === 0) {
    await ctx.editMessageText('😔 Нет доступных дат', {
      reply_markup: new InlineKeyboard().text(btn.rebookNo, 'rebook_no')
    });
    return ctx.answerCallbackQuery();
  }
  
  const kb = new InlineKeyboard();
  for (let i = 0; i < dates.length; i += 2) {
    if (dates[i + 1]) {
      kb.text(formatDateRu(dates[i]), `dt:${dates[i]}`)
        .text(formatDateRu(dates[i + 1]), `dt:${dates[i + 1]}`).row();
    } else {
      kb.text(formatDateRu(dates[i]), `dt:${dates[i]}`).row();
    }
  }
  kb.text(btn.rebookNo, 'rebook_no');
  
  await ctx.editMessageText('📅 Выбери удобную дату:', { reply_markup: kb });
  await ctx.answerCallbackQuery();
});

// Отказ от повторной записи
bot.callbackQuery('rebook_no', async (ctx) => {
  await ctx.editMessageText(t.rebookDeclined, { parse_mode: 'Markdown' });
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// УМНЫЕ НАПОМИНАНИЯ — ОБРАБОТЧИКИ
// ═══════════════════════════════════════════════════════════════════════════

// Записаться по умному напоминанию
bot.callbackQuery(/^smart_book:(.+)$/, async (ctx) => {
  const serviceId = ctx.match![1];
  ctx.session.selectedService = serviceId;
  
  const dates = getAvailableDates(14);
  if (dates.length === 0) {
    await ctx.editMessageText('😔 Нет доступных дат, попробуй позже!');
    return ctx.answerCallbackQuery();
  }
  
  const kb = new InlineKeyboard();
  for (let i = 0; i < dates.length; i += 2) {
    if (dates[i + 1]) {
      kb.text(formatDateRu(dates[i]), `dt:${dates[i]}`)
        .text(formatDateRu(dates[i + 1]), `dt:${dates[i + 1]}`).row();
    } else {
      kb.text(formatDateRu(dates[i]), `dt:${dates[i]}`).row();
    }
  }
  kb.text('❌ Отмена', 'smart_cancel');
  
  await ctx.editMessageText('📅 Выбери удобную дату:', { reply_markup: kb });
  await ctx.answerCallbackQuery();
});

// Напомнить позже (через неделю отправим ещё раз)
bot.callbackQuery(/^smart_later:(.+)$/, async (ctx) => {
  // Просто закрываем, напоминание уже помечено как отправленное
  // В следующий раз проверка не сработает т.к. smartReminderSent = true
  // Но можно сделать более сложную логику с повторными напоминаниями
  await ctx.editMessageText('⏰ Хорошо, напомню позже! 💕');
  await ctx.answerCallbackQuery();
});

// Больше не напоминать об этой услуге
bot.callbackQuery(/^smart_stop:(.+)$/, async (ctx) => {
  await ctx.editMessageText('🙅‍♀️ Поняла, больше не буду напоминать об этом визите.\n\nКогда захочешь записаться — просто напиши /start 💕');
  await ctx.answerCallbackQuery();
});

// Отмена записи из умного напоминания
bot.callbackQuery('smart_cancel', async (ctx) => {
  ctx.session.selectedService = undefined;
  await ctx.editMessageText('Хорошо! Когда захочешь — просто напиши /start 💕');
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 3: WAITLIST HANDLERS
// ═══════════════════════════════════════════════════════════════════════════

// Join waitlist
bot.callbackQuery(/^waitlist:(.+)$/, async (ctx) => {
  const serviceId = ctx.match![1];
  if (!ctx.from) return ctx.answerCallbackQuery({ text: 'Ошибка' });
  
  // Check if already in waitlist
  if (isInWaitlist(ctx.from.id, serviceId)) {
    await ctx.editMessageText(t.waitlistAlready, { parse_mode: 'Markdown' });
    return ctx.answerCallbackQuery();
  }
  
  addToWaitlist({
    clientId: ctx.from.id,
    clientName: ctx.from.first_name,
    clientUsername: ctx.from.username,
    serviceId
  });
  
  await ctx.editMessageText(t.waitlistAdded, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text(btn.book, 'book').row().text(btn.home, 'home')
  });
  await ctx.answerCallbackQuery({ text: '📋 В очереди!' });
});

// Book from waitlist notification
bot.callbackQuery(/^wl_book:(\d+):(.+):(.+)$/, async (ctx) => {
  const waitlistId = parseInt(ctx.match![1]);
  const date = ctx.match![2];
  const time = ctx.match![3];
  
  if (!ctx.from) return ctx.answerCallbackQuery({ text: 'Ошибка' });
  
  // Get waitlist entry to find service
  const waitlist = getClientWaitlist(ctx.from.id);
  const entry = waitlist.find(e => e.id === waitlistId);
  if (!entry) {
    await ctx.editMessageText(t.waitlistExpired, { parse_mode: 'Markdown' });
    return ctx.answerCallbackQuery();
  }
  
  const svc = getService(entry.serviceId);
  if (!svc) return ctx.answerCallbackQuery({ text: 'Услуга не найдена' });
  
  // Check if slot still available
  const slots = getAvailableSlots(date, svc.duration);
  const slotAvailable = slots.some(s => s.time === time && s.available);
  
  if (!slotAvailable) {
    await ctx.editMessageText(
      `😔 Упс, это время уже занято!\n\nНо ты остаёшься в очереди — напишу когда ещё что-то освободится 💫`,
      { reply_markup: new InlineKeyboard().text(btn.home, 'home') }
    );
    markWaitlistExpired(waitlistId);
    return ctx.answerCallbackQuery();
  }
  
  const cfg = getConfig();
  
  // Create booking
  const booking: Booking = {
    id: `${Date.now()}-${ctx.from.id}`,
    clientId: ctx.from.id,
    clientName: ctx.from.first_name,
    clientUsername: ctx.from.username,
    serviceId: entry.serviceId,
    date,
    time,
    createdAt: new Date().toISOString(),
    status: cfg.payment.enabled ? 'awaiting_payment' : 'confirmed'
  };
  
  addBooking(booking);
  markWaitlistBooked(waitlistId);
  
  if (cfg.payment.enabled) {
    await ctx.editMessageText(
      t.awaitingPayment(cfg.payment.defaultPrepayment, cfg.payment.phone, cfg.payment.bankName, cfg.payment.recipientName),
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text(btn.paid, `paid:${booking.id}`).row()
          .text(btn.cancel, `cancel:${booking.id}`)
      }
    );
  } else {
    await ctx.editMessageText(t.waitlistBooked, { parse_mode: 'Markdown' });
    await notifyMaster(booking, false);
  }
  
  await ctx.answerCallbackQuery({ text: '✅ Записала!' });
});

// Skip waitlist offer
bot.callbackQuery(/^wl_skip:(\d+)$/, async (ctx) => {
  const waitlistId = parseInt(ctx.match![1]);
  
  // Mark as expired, stay in queue for next time
  markWaitlistExpired(waitlistId);
  
  await ctx.editMessageText(t.waitlistSkipped, { parse_mode: 'Markdown' });
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 3: DAY CONFIRMATION HANDLERS
// ═══════════════════════════════════════════════════════════════════════════

// Client confirms attendance
bot.callbackQuery(/^dayconf_yes:(.+)$/, async (ctx) => {
  const bookingId = ctx.match![1];
  setDayConfirmed(bookingId, true);
  
  await ctx.editMessageText(t.dayConfirmed, { parse_mode: 'Markdown' });
  await ctx.answerCallbackQuery({ text: '✅ Подтверждено!' });
});

// Client cancels
bot.callbackQuery(/^dayconf_no:(.+)$/, async (ctx) => {
  const bookingId = ctx.match![1];
  const booking = getBooking(bookingId);
  
  updateBooking(bookingId, { status: 'cancelled' });
  setDayConfirmed(bookingId, false);
  
  await ctx.editMessageText(t.dayCancelled, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text(btn.book, 'book')
  });
  
  // Check waitlist
  if (booking) {
    await checkAndNotifyWaitlist(booking.serviceId, booking.date, booking.time);
  }
  
  await ctx.answerCallbackQuery();
});

// Master acknowledges no response
bot.callbackQuery(/^dayconf_ack:(.+)$/, async (ctx) => {
  await ctx.editMessageText('👍 Ок, разберёшься сама!');
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 3: NO-SHOW HANDLERS (Admin)
// ═══════════════════════════════════════════════════════════════════════════

// Mark client as no-show
bot.callbackQuery(/^m_noshow:(.+)$/, async (ctx) => {
  const cfg = getConfig();
  if (ctx.from?.id !== cfg.masterId) return;
  
  const bookingId = ctx.match![1];
  const booking = getBooking(bookingId);
  if (!booking) return ctx.answerCallbackQuery({ text: 'Не найдено' });
  
  // Update booking status
  updateBooking(bookingId, { status: 'cancelled' });
  
  // Increment no-show counter
  const noshowCount = incrementNoShow(booking.clientId);
  
  await ctx.editMessageText(
    ta.clientNoShow(booking.clientName, noshowCount),
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .text(btn.blacklist, `blacklist:${booking.clientId}`).row()
        .text(btn.back, 'a_bookings')
    }
  );
  
  // Check waitlist
  await checkAndNotifyWaitlist(booking.serviceId, booking.date, booking.time);
  
  await ctx.answerCallbackQuery({ text: '👻 Отмечено' });
});

// Blacklist client
bot.callbackQuery(/^blacklist:(\d+)$/, async (ctx) => {
  const cfg = getConfig();
  if (ctx.from?.id !== cfg.masterId) return;
  
  const clientId = parseInt(ctx.match![1]);
  const client = getClient(clientId);
  
  blacklistClient(clientId);
  
  await ctx.editMessageText(
    ta.clientBlacklisted(client?.name || 'Клиент'),
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard().text(btn.back, 'a_settings')
    }
  );
  await ctx.answerCallbackQuery({ text: '🚫 Заблокирован' });
});

// Unblacklist client
bot.callbackQuery(/^unblacklist:(\d+)$/, async (ctx) => {
  const cfg = getConfig();
  if (ctx.from?.id !== cfg.masterId) return;
  
  const clientId = parseInt(ctx.match![1]);
  const client = getClient(clientId);
  
  unblacklistClient(clientId);
  
  await ctx.editMessageText(
    ta.clientUnblacklisted(client?.name || 'Клиент'),
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard().text(btn.back, 'a_blacklist')
    }
  );
  await ctx.answerCallbackQuery({ text: '✅ Разблокирован' });
});

// Blacklist menu
bot.callbackQuery('a_blacklist', async (ctx) => {
  const cfg = getConfig();
  if (ctx.from?.id !== cfg.masterId) return;
  
  const blacklisted = getBlacklistedClients();
  
  if (blacklisted.length === 0) {
    await ctx.editMessageText(ta.blacklistEmpty, {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard().text(btn.back, 'a_settings')
    });
    return ctx.answerCallbackQuery();
  }
  
  const kb = new InlineKeyboard();
  for (const client of blacklisted.slice(0, 10)) {
    kb.text(`✅ ${client.name}`, `unblacklist:${client.id}`).row();
  }
  kb.text(btn.back, 'a_settings');
  
  await ctx.editMessageText(ta.blacklistTitle(blacklisted.length), {
    parse_mode: 'Markdown',
    reply_markup: kb
  });
  await ctx.answerCallbackQuery();
});

// Problem clients menu
bot.callbackQuery('a_problem_clients', async (ctx) => {
  const cfg = getConfig();
  if (ctx.from?.id !== cfg.masterId) return;
  
  const problems = getProblemClients();
  
  if (problems.length === 0) {
    await ctx.editMessageText('✅ Нет проблемных клиентов!', {
      reply_markup: new InlineKeyboard().text(btn.back, 'a_settings')
    });
    return ctx.answerCallbackQuery();
  }
  
  let text = ta.problemClientsTitle(problems.length) + '\n\n';
  for (const client of problems.slice(0, 10)) {
    text += `• ${client.name} — ${client.noshowCount} пропусков${client.requirePrepay ? ' 💳' : ''}${client.blacklisted ? ' 🚫' : ''}\n`;
  }
  
  const kb = new InlineKeyboard()
    .text(btn.blacklistMenu, 'a_blacklist').row()
    .text(btn.back, 'a_settings');
  
  await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: kb });
  await ctx.answerCallbackQuery();
});

// Waitlist admin menu
bot.callbackQuery('a_waitlist', async (ctx) => {
  const cfg = getConfig();
  if (ctx.from?.id !== cfg.masterId) return;
  
  const count = getWaitlistCount();
  
  if (count === 0) {
    await ctx.editMessageText(ta.waitlistEmpty, {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard().text(btn.back, 'a_home')
    });
    return ctx.answerCallbackQuery();
  }
  
  await ctx.editMessageText(ta.waitlistTitle(count), {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text(btn.back, 'a_home')
  });
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// РЕФЕРАЛЬНАЯ СИСТЕМА
// ═══════════════════════════════════════════════════════════════════════════

// Показать реферальную ссылку
bot.callbackQuery('referral', async (ctx) => {
  if (!ctx.from) return ctx.answerCallbackQuery({ text: 'Ошибка' });
  
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Выбери мастера через /start' });
    return;
  }
  
  // Создаём/обновляем клиента у мастера
  upsertClientForMaster(masterId, {
    telegramId: ctx.from.id,
    name: ctx.from.first_name,
    username: ctx.from.username
  });
  
  const code = getOrCreateReferralCodeByMaster(masterId, ctx.from.id);
  if (!code) {
    await ctx.answerCallbackQuery({ text: 'Ошибка создания ссылки' });
    return;
  }
  
  const link = `t.me/${ctx.me.username}?start=${code}`;
  const bonus = 10; // % скидки
  
  await ctx.editMessageText(t.referralInvite(link, bonus), {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard()
      .text(btn.referralStats, 'referral_stats').row()
      .text(btn.back, 'home')
  });
  await ctx.answerCallbackQuery();
});

// Статистика приглашений
bot.callbackQuery('referral_stats', async (ctx) => {
  if (!ctx.from) return ctx.answerCallbackQuery({ text: 'Ошибка' });
  
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Выбери мастера через /start' });
    return;
  }
  
  const client = getClientByMaster(masterId, ctx.from.id);
  if (!client) {
    await ctx.answerCallbackQuery({ text: 'Ты ещё не записывалась' });
    return;
  }
  
  const count = getReferralCountByMaster(masterId, client.id);
  const bonus = getReferralBonusByMaster(masterId, ctx.from.id);
  
  await ctx.editMessageText(t.referralStats(count, bonus), {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard()
      .text(btn.referral, 'referral').row()
      .text(btn.back, 'home')
  });
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// ОТЗЫВЫ — СБОР
// ═══════════════════════════════════════════════════════════════════════════

// Функция запроса отзыва
async function requestReview(clientId: number, bookingId: string) {
  const booking = getBooking(bookingId);
  if (!booking) return;
  
  const svc = getService(booking.serviceId);
  
  try {
    await bot.api.sendMessage(clientId, t.askReview(svc?.name || '', formatDateRu(booking.date)), {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .text('⭐', `rev:1:${bookingId}`)
        .text('⭐⭐', `rev:2:${bookingId}`)
        .text('⭐⭐⭐', `rev:3:${bookingId}`)
        .text('⭐⭐⭐⭐', `rev:4:${bookingId}`)
        .text('⭐⭐⭐⭐⭐', `rev:5:${bookingId}`)
    });
  } catch {}
}

// Обработка оценки
bot.callbackQuery(/^rev:(\d):(.+)$/, async (ctx) => {
  const rating = parseInt(ctx.match![1]);
  const bookingId = ctx.match![2];
  
  ctx.session.pendingReviewBookingId = bookingId;
  ctx.session.pendingReviewRating = rating;
  ctx.session.awaitingReviewText = true;
  
  await ctx.editMessageText(t.askReviewText, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text(btn.skipReview, `rev_skip:${bookingId}`)
  });
  await ctx.answerCallbackQuery({ text: `${'⭐'.repeat(rating)} Спасибо!` });
});

// Пропуск текста отзыва
bot.callbackQuery(/^rev_skip:(.+)$/, async (ctx) => {
  const bookingId = ctx.match![1];
  const rating = ctx.session.pendingReviewRating || 5;
  
  const booking = getBooking(bookingId);
  if (booking && ctx.from) {
    const masterId = booking.masterId || ctx.session.masterId;
    
    if (masterId) {
      addReviewForMaster(masterId, {
        bookingId,
        clientId: ctx.from.id,
        clientName: ctx.from.first_name,
        rating
      });
    } else {
      addReview({
        bookingId,
        clientId: ctx.from.id,
        clientName: ctx.from.first_name,
        rating
      });
    }
    
    // Уведомляем мастера
    const targetMasterId = masterId || getConfig().masterId;
    if (targetMasterId) {
      try {
        await bot.api.sendMessage(targetMasterId,
          ta.newReview(ctx.from.first_name, rating),
          { parse_mode: 'Markdown' }
        );
      } catch {}
    }
  }
  
  ctx.session.pendingReviewBookingId = undefined;
  ctx.session.pendingReviewRating = undefined;
  ctx.session.awaitingReviewText = false;
  
  await ctx.editMessageText(t.reviewThanks, { parse_mode: 'Markdown' });
  await ctx.answerCallbackQuery();
});

// Завершение записи (мастер)
bot.callbackQuery(/^m_complete:(.+)$/, async (ctx) => {
  const cfg = getConfig();
  if (ctx.from?.id !== cfg.masterId) return;
  
  const bookingId = ctx.match![1];
  updateBooking(bookingId, { status: 'completed' });
  
  const booking = getBooking(bookingId);
  if (booking) {
    await ctx.editMessageText(`✅ ${booking.clientName} — выполнено!`);
    
    const svc = getService(booking.serviceId);
    
    // Предлагаем повторную запись
    if (svc) {
      const rebookDays = svc.rebookDays || 21;
      const rebookDateStr = getRebookDate(rebookDays);
      
      if (rebookDateStr) {
        const firstSlot = getFirstAvailableSlot(rebookDateStr, svc.duration);
        
        if (firstSlot) {
          try {
            await bot.api.sendMessage(booking.clientId,
              t.rebookOffer(svc.name, formatDateRu(rebookDateStr)),
              {
                parse_mode: 'Markdown',
                reply_markup: new InlineKeyboard()
                  .text(btn.rebookYes, `rebook:${booking.serviceId}:${rebookDateStr}:${firstSlot}`).row()
                  .text(btn.rebookChooseDate, `rebook_choose:${booking.serviceId}`).row()
                  .text(btn.rebookNo, 'rebook_no')
              }
            );
          } catch {}
        }
      }
    }
    
    // Запрашиваем отзыв через 2 часа
    setTimeout(() => requestReview(booking.clientId, bookingId), 2 * 60 * 60 * 1000);
  }
  
  await ctx.answerCallbackQuery({ text: '✅ Завершено' });
});

// Обработка текста отзыва
bot.on('message:text', async (ctx, next) => {
  if (ctx.session.awaitingReviewText && ctx.session.pendingReviewBookingId && ctx.from) {
    const bookingId = ctx.session.pendingReviewBookingId;
    const rating = ctx.session.pendingReviewRating || 5;
    const text = ctx.message.text;
    
    const booking = getBooking(bookingId);
    const masterId = booking?.masterId || ctx.session.masterId;
    
    if (masterId) {
      addReviewForMaster(masterId, {
        bookingId,
        clientId: ctx.from.id,
        clientName: ctx.from.first_name,
        rating,
        text
      });
    } else {
      addReview({
        bookingId,
        clientId: ctx.from.id,
        clientName: ctx.from.first_name,
        rating,
        text
      });
    }
    
    // Уведомляем мастера
    const targetMasterId = masterId || getConfig().masterId;
    if (targetMasterId) {
      try {
        await bot.api.sendMessage(targetMasterId,
          ta.newReview(ctx.from.first_name, rating, text),
          { parse_mode: 'Markdown' }
        );
      } catch {}
    }
    
    ctx.session.pendingReviewBookingId = undefined;
    ctx.session.pendingReviewRating = undefined;
    ctx.session.awaitingReviewText = false;
    
    await ctx.reply(t.reviewThanks, { parse_mode: 'Markdown' });
    return;
  }
  
  return next();
});

// ═══════════════════════════════════════════════════════════════════════════
// ОТЗЫВЫ — ПРОСМОТР (клиент)
// ═══════════════════════════════════════════════════════════════════════════

bot.callbackQuery('reviews', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Выбери мастера через /start' });
    return;
  }
  
  const reviews = getReviewsByMaster(masterId).slice(0, 5);
  const count = getReviewsCountByMaster(masterId);
  const avg = getAverageRatingByMaster(masterId);
  
  let text = t.reviews(count, avg);
  
  if (reviews.length > 0) {
    text += '\n\n';
    for (const r of reviews) {
      text += `${'⭐'.repeat(r.rating)} *${r.clientName}*\n`;
      if (r.text) text += `"${r.text}"\n`;
      text += '\n';
    }
  }
  
  await ctx.editMessageText(text, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text(btn.back, 'home')
  });
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// ОТЗЫВЫ — АДМИН
// ═══════════════════════════════════════════════════════════════════════════

bot.callbackQuery('a_reviews', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const count = getReviewsCountByMaster(masterId);
  const avg = getAverageRatingByMaster(masterId);
  const reviews = getReviewsByMaster(masterId, false).slice(0, 5);
  
  let text = ta.reviews(count, avg);
  
  if (reviews.length > 0) {
    text += '\n\n';
    for (const r of reviews) {
      const vis = r.visible ? '👁' : '🙈';
      text += `${vis} ${'⭐'.repeat(r.rating)} ${r.clientName}\n`;
      if (r.text) text += `"${r.text}"\n`;
      text += '\n';
    }
  }
  
  await ctx.editMessageText(text, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text(btn.back, 'a_home')
  });
  await ctx.answerCallbackQuery();
});

// ═══════════════════════════════════════════════════════════════════════════
// АКЦИИ — АДМИН
// ═══════════════════════════════════════════════════════════════════════════

bot.callbackQuery('a_promos', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
    return;
  }
  
  const promos = getPromotionsByMaster(masterId, 5);
  
  let text = ta.promoList(promos.length);
  
  if (promos.length > 0) {
    text += '\n\n*Последние:*\n';
    for (const p of promos) {
      const sent = p.sentAt ? `✅ ${p.sentCount}` : '⏳';
      text += `• ${p.title} (${p.discountPercent}%) ${sent}\n`;
    }
  }
  
  await ctx.editMessageText(text, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard()
      .text(btn.createPromo, 'a_promo_new').row()
      .text(btn.back, 'a_home')
  });
  await ctx.answerCallbackQuery();
});

// Создание новой акции
bot.callbackQuery('a_promo_new', async (ctx) => {
  ctx.session.awaitingPromoTitle = true;
  ctx.session.newPromo = {};

  await ctx.editMessageText(ta.promoAskTitle, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text(btn.back, 'a_promos')
  });
  await ctx.answerCallbackQuery();
});

// Обработка текста для акций
bot.on('message:text', async (ctx, next) => {
  const cfg = getConfig();
  const text = ctx.message.text.trim();
  const isMaster = ctx.from?.id === cfg.masterId;
  
  if (!isMaster) return next();
  
  // Название акции
  if (ctx.session.awaitingPromoTitle) {
    ctx.session.awaitingPromoTitle = false;
    ctx.session.newPromo = { title: text };
    ctx.session.awaitingPromoDiscount = true;
    await ctx.reply(ta.promoAskDiscount, {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard().text(btn.back, 'a_promo_back_title')
    });
    return;
  }
  
  // Скидка
  if (ctx.session.awaitingPromoDiscount) {
    const discount = parseInt(text);
    if (isNaN(discount) || discount < 1 || discount > 100) {
      await ctx.reply('❌ Введи число от 1 до 100');
      return;
    }
    ctx.session.awaitingPromoDiscount = false;
    ctx.session.newPromo!.discount = discount;
    ctx.session.awaitingPromoDescription = true;
    await ctx.reply(ta.promoAskDescription, {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .text(btn.skipDescription, 'a_promo_skip_desc').row()
        .text(btn.back, 'a_promo_back_discount')
    });
    return;
  }
  
  // Описание
  if (ctx.session.awaitingPromoDescription) {
    ctx.session.awaitingPromoDescription = false;
    ctx.session.newPromo!.description = text;
    await finishPromoCreation(ctx);
    return;
  }
  
  return next();
});

bot.callbackQuery('a_promo_skip_desc', async (ctx) => {
  ctx.session.awaitingPromoDescription = false;
  await finishPromoCreation(ctx);
  await ctx.answerCallbackQuery();
});

// Назад к вводу названия акции
bot.callbackQuery('a_promo_back_title', async (ctx) => {
  ctx.session.awaitingPromoDiscount = false;
  ctx.session.awaitingPromoTitle = true;
  ctx.session.newPromo = {};

  await ctx.editMessageText(ta.promoAskTitle, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text(btn.back, 'a_promos')
  });
  await ctx.answerCallbackQuery();
});

// Назад к вводу скидки
bot.callbackQuery('a_promo_back_discount', async (ctx) => {
  ctx.session.awaitingPromoDescription = false;
  ctx.session.awaitingPromoDiscount = true;

  await ctx.editMessageText(ta.promoAskDiscount, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text(btn.back, 'a_promo_back_title')
  });
  await ctx.answerCallbackQuery();
});

async function finishPromoCreation(ctx: MyContext) {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    await ctx.reply('❌ Ошибка: мастер не определён');
    return;
  }
  
  const promo = ctx.session.newPromo!;
  
  const promoId = createPromotionForMaster(masterId, {
    title: promo.title!,
    description: promo.description,
    discountPercent: promo.discount!
  });
  
  ctx.session.newPromo = undefined;
  
  await ctx.reply(ta.promoCreated(promo.title!, promo.discount!), {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard()
      .text(btn.sendPromo, `a_promo_send:${promoId}`).row()
      .text(btn.back, 'a_promos')
  });
}

// Рассылка акции
bot.callbackQuery(/^a_promo_send:(\d+)$/, async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    return ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
  }
  
  const promoId = parseInt(ctx.match![1]);
  const promo = getPromotion(promoId);
  
  if (!promo) {
    return ctx.answerCallbackQuery({ text: 'Акция не найдена' });
  }
  
  const clients = getClientsForPromoByMaster(masterId);
  let sent = 0;
  
  await ctx.editMessageText('📤 Рассылаю акцию...');
  
  for (const client of clients) {
    try {
      await bot.api.sendMessage(client.telegramId,
        t.promoReceived(promo.title, promo.discountPercent, promo.description),
        {
          parse_mode: 'Markdown',
          reply_markup: new InlineKeyboard()
            .text(btn.promoBook, 'book').row()
            .text(btn.promoOptOut, `promo_optout:${masterId}`)
        }
      );
      sent++;
      // Небольшая задержка чтобы не спамить
      await new Promise(r => setTimeout(r, 50));
    } catch {}
  }
  
  markPromotionSent(promoId, sent);
  
  await ctx.editMessageText(ta.promoSent(sent), {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text(btn.back, 'a_promos')
  });
  await ctx.answerCallbackQuery({ text: `✅ Отправлено: ${sent}` });
});

// Отписка от акций (клиент) — с masterId
bot.callbackQuery(/^promo_optout:(\d+)$/, async (ctx) => {
  if (!ctx.from) return;
  const masterId = parseInt(ctx.match![1]);
  const client = getClientByMaster(masterId, ctx.from.id);
  if (client) {
    optOutPromoByMaster(masterId, client.id);
  }
  await ctx.editMessageText(t.promoOptOut, { parse_mode: 'Markdown' });
  await ctx.answerCallbackQuery({ text: '🔕 Отписана' });
});

// Отписка от акций (клиент) — legacy без masterId
bot.callbackQuery('promo_optout', async (ctx) => {
  if (!ctx.from) return;
  const masterId = ctx.session.masterId;
  if (masterId) {
    const client = getClientByMaster(masterId, ctx.from.id);
    if (client) {
      optOutPromoByMaster(masterId, client.id);
    }
  } else {
    optOutPromo(ctx.from.id);
  }
  await ctx.editMessageText(t.promoOptOut, { parse_mode: 'Markdown' });
  await ctx.answerCallbackQuery({ text: '🔕 Отписана' });
});

// Команда подписки обратно
bot.command('promo_on', async (ctx) => {
  if (!ctx.from) return;
  const masterId = ctx.session.masterId;
  if (masterId) {
    const client = getClientByMaster(masterId, ctx.from.id);
    if (client) {
      optInPromoByMaster(masterId, client.id);
    }
  } else {
    optInPromo(ctx.from.id);
  }
  await ctx.reply(t.promoOptIn, { parse_mode: 'Markdown' });
});

// ═══════════════════════════════════════════════════════════════════════════
// ДЕНЬ РОЖДЕНИЯ
// ═══════════════════════════════════════════════════════════════════════════

bot.callbackQuery('skip_birthday', async (ctx) => {
  await ctx.editMessageText('Хорошо! Если передумаешь — напиши дату 💕');
  await ctx.answerCallbackQuery();
});

// Обработка даты ДР (формат: DD.MM или DD/MM)
bot.hears(/^(\d{1,2})[.\/](\d{1,2})$/, async (ctx) => {
  if (!ctx.from) return;
  
  const day = parseInt(ctx.match[1]);
  const month = parseInt(ctx.match[2]);
  
  // Валидация
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    await ctx.reply('❌ Неверный формат. Напиши дату как 15.03');
    return;
  }
  
  const birthday = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  
  // Проверяем есть ли клиент
  let client = getClient(ctx.from.id);
  if (!client) {
    upsertClient({ id: ctx.from.id, name: ctx.from.first_name, username: ctx.from.username });
    client = getClient(ctx.from.id);
  }
  
  if (client) {
    setClientBirthday(ctx.from.id, birthday);
    await ctx.reply(t.birthdayThanks, { parse_mode: 'Markdown' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// ПОДПИСКА (YooKassa)
// ═══════════════════════════════════════════════════════════════════════════

// Команда /subscription
bot.command('subscription', async (ctx) => {
  if (!ctx.from) return;
  
  const master = getMaster(ctx.from.id);
  if (!master) {
    return ctx.reply('🚫 Ты не зарегистрирована как мастер. /start');
  }
  
  ctx.session.masterId = master.id;
  ctx.session.isMaster = true;
  
  await showSubscriptionMenu(ctx, master.id);
});

// Кнопка "Подписка" в админке
bot.callbackQuery('a_subscription', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    return ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
  }
  
  await showSubscriptionMenu(ctx, masterId);
  await ctx.answerCallbackQuery();
});

// Показать меню подписки
async function showSubscriptionMenu(ctx: MyContext, masterId: number) {
  const subscription = getSubscription(masterId);

  if (!subscription) {
    // Нет подписки — создаём trial
    const newSub = createSubscription(masterId, 'basic', 14);
    return showSubscriptionMenu(ctx, masterId);
  }

  const isActive = isSubscriptionActive(masterId);
  const daysLeft = subscription.expiresAt
    ? Math.ceil((new Date(subscription.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : 0;

  let statusText = '';
  const kb = new InlineKeyboard();

  switch (subscription.status) {
    case 'trial':
      statusText = daysLeft > 0
        ? ta.subscriptionTrial(daysLeft)
        : `😔 *Пробный период закончился*\n\n` +
          `Бот приостановлен — клиенты не могут записаться.\n\n` +
          `Оформи подписку, чтобы вернуться к работе! 💅`;
      kb.text(btn.viewTariffs, 'sub_tariffs').row();
      break;
    case 'active':
      statusText = ta.subscription(daysLeft, true);
      if (daysLeft <= 7) {
        kb.text(btn.extendSubscription, 'sub_tariffs').row();
      }
      break;
    case 'expired':
    case 'cancelled':
      statusText = ta.subscription(0, false);
      kb.text(btn.viewTariffs, 'sub_tariffs').row();
      break;
  }

  kb.text('« Назад', 'a_home');

  if (ctx.callbackQuery) {
    await ctx.editMessageText(statusText, { parse_mode: 'Markdown', reply_markup: kb });
  } else {
    await ctx.reply(statusText, { parse_mode: 'Markdown', reply_markup: kb });
  }
}

// Экран тарифов
bot.callbackQuery('sub_tariffs', async (ctx) => {
  await ctx.editMessageText(ta.tariffs, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard()
      .text(btn.tariff1month, 'sub_select:1').row()
      .text(btn.tariff3months, 'sub_select:3').row()
      .text(btn.back, 'a_subscription')
  });
  await ctx.answerCallbackQuery();
});

// Выбор тарифа
bot.callbackQuery(/^sub_select:(\d+)$/, async (ctx) => {
  const months = parseInt(ctx.match![1]);
  const price = months === 1 ? 1500 : 3500;

  ctx.session.selectedTariff = { months, price };

  await ctx.editMessageText(ta.tariffSelected(months, price), {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard()
      .text(btn.pay, `sub_pay:${months}`).row()
      .text(btn.back, 'sub_tariffs')
  });
  await ctx.answerCallbackQuery();
});

// Инструкция оплаты
bot.callbackQuery(/^sub_pay:(\d+)$/, async (ctx) => {
  const months = parseInt(ctx.match![1]);
  const price = months === 1 ? 1500 : 3500;
  const masterId = ctx.session.masterId;

  if (!masterId) {
    return ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
  }

  // Сохраняем выбранный тариф для проверки
  ctx.session.selectedTariff = { months, price };
  ctx.session.awaitingPaymentConfirmation = true;

  await ctx.editMessageText(ta.paymentInstructions(months, price), {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard()
      .text(btn.paid, 'sub_confirm_paid').row()
      .text(btn.back, `sub_select:${months}`)
  });
  await ctx.answerCallbackQuery();
});

// Подтверждение оплаты (заглушка — ручная проверка)
bot.callbackQuery('sub_confirm_paid', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    return ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
  }

  ctx.session.awaitingPaymentConfirmation = false;

  await ctx.editMessageText(ta.paymentPending, {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().text('« В админку', 'a_home')
  });
  await ctx.answerCallbackQuery({ text: '⏳ Ожидаем проверки' });
});

// Оплата подписки
bot.callbackQuery('sub_pay', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    return ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
  }
  
  const subscription = getSubscription(masterId);
  if (!subscription) {
    return ctx.answerCallbackQuery({ text: 'Ошибка: подписка не найдена' });
  }
  
  // Проверяем настроена ли YooKassa
  if (!isYooKassaConfigured()) {
    await ctx.editMessageText(
      `💳 *Оплата подписки*\n\n` +
      `Стоимость: *${subscription.price}₽/мес*\n\n` +
      `⚠️ Платёжная система временно недоступна.\n\n` +
      `Для оплаты свяжитесь с администратором.`,
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard().text('« Назад', 'a_subscription')
      }
    );
    return ctx.answerCallbackQuery();
  }
  
  // Создаём платёж в YooKassa
  const payment = await createPayment(
    masterId,
    subscription.price,
    `Подписка Beauty Bot (${subscription.plan}) на 30 дней`
  );
  
  if (!payment) {
    await ctx.editMessageText(
      `❌ *Ошибка создания платежа*\n\n` +
      `Попробуйте позже или свяжитесь с администратором.`,
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard().text('« Назад', 'a_subscription')
      }
    );
    return ctx.answerCallbackQuery({ text: 'Ошибка платежа' });
  }
  
  // Сохраняем paymentId для проверки
  updateSubscription(masterId, { paymentId: payment.paymentId });
  
  await ctx.editMessageText(
    `💳 *Оплата подписки*\n\n` +
    `Стоимость: *${subscription.price}₽*\n` +
    `Период: 30 дней\n\n` +
    `Нажми кнопку ниже для перехода к оплате:`,
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .url('💳 Оплатить', payment.paymentUrl).row()
        .text('✅ Я оплатил(а)', `sub_check:${payment.paymentId}`).row()
        .text('« Назад', 'a_subscription')
    }
  );
  await ctx.answerCallbackQuery();
});

// Проверка статуса платежа
bot.callbackQuery(/^sub_check:(.+)$/, async (ctx) => {
  const paymentId = ctx.match![1];
  const masterId = ctx.session.masterId;
  
  if (!masterId) {
    return ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
  }
  
  const status = await checkPayment(paymentId);
  
  if (status === 'succeeded') {
    // Продлеваем подписку
    extendSubscription(masterId, 30, paymentId);
    
    await ctx.editMessageText(
      `✅ *Оплата прошла успешно!*\n\n` +
      `Твоя подписка продлена на 30 дней.\n\n` +
      `Спасибо что используешь Beauty Bot! 💕`,
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard().text('« В админку', 'a_home')
      }
    );
    await ctx.answerCallbackQuery({ text: '✅ Оплата успешна!' });
  } else if (status === 'canceled') {
    await ctx.editMessageText(
      `❌ *Платёж отменён*\n\n` +
      `Попробуй ещё раз или выбери другой способ оплаты.`,
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text('💳 Попробовать снова', 'sub_pay').row()
          .text('« Назад', 'a_subscription')
      }
    );
    await ctx.answerCallbackQuery({ text: '❌ Платёж отменён' });
  } else {
    // pending — ещё обрабатывается
    await ctx.answerCallbackQuery({ 
      text: '⏳ Платёж обрабатывается... Попробуй через минуту',
      show_alert: true 
    });
  }
});

// Переключить авто-продление
bot.callbackQuery('sub_toggle_renew', async (ctx) => {
  const masterId = ctx.session.masterId;
  if (!masterId) {
    return ctx.answerCallbackQuery({ text: 'Ошибка: мастер не определён' });
  }
  
  const subscription = getSubscription(masterId);
  if (!subscription) {
    return ctx.answerCallbackQuery({ text: 'Ошибка: подписка не найдена' });
  }
  
  const newAutoRenew = !subscription.autoRenew;
  updateSubscription(masterId, { autoRenew: newAutoRenew });
  
  await ctx.answerCallbackQuery({ 
    text: newAutoRenew ? '🔔 Автопродление включено' : '🔕 Автопродление выключено' 
  });
  
  await showSubscriptionMenu(ctx, masterId);
});

// ═══════════════════════════════════════════════════════════════════════════
// START
// ═══════════════════════════════════════════════════════════════════════════

console.log('🤖 Beauty Bot v5');
bot.start({ onStart: (b) => console.log(`✅ @${b.username}`) });
