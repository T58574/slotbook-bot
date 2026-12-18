/**
 * ✨ Тексты бота — премиальный копирайтинг
 * Изящно, тепло, без канцелярита
 */

// Склонение слова "день"
function getDaysWord(n: number): string {
  const abs = Math.abs(n) % 100;
  const lastDigit = abs % 10;
  if (abs > 10 && abs < 20) return 'дней';
  if (lastDigit === 1) return 'день';
  if (lastDigit >= 2 && lastDigit <= 4) return 'дня';
  return 'дней';
}

// ═══════════════════════════════════════════════════════════════════════════
// КЛИЕНТСКАЯ ЧАСТЬ
// ═══════════════════════════════════════════════════════════════════════════

export const client = {
  // Приветствие
  welcome: (masterName: string, userName: string) => 
    `Привет, ${userName}! 💫\n\n` +
    `Рада видеть тебя у *${masterName}*\n\n` +
    `Здесь ты можешь записаться на любимые процедуры, ` +
    `посмотреть свободное время и управлять записями — всё в пару касаний 💅`,

  // Выбор услуги
  chooseService: 
    `Что сделаем сегодня? ✨\n\n` +
    `Выбери процедуру, и я покажу свободное время:`,

  // Выбор даты
  chooseDate: (serviceName: string) =>
    `Отлично, *${serviceName}*! 💕\n\n` +
    `Когда тебе удобно? Выбери дату:`,

  // Выбор времени
  chooseTime: (date: string) =>
    `📅 *${date}*\n\n` +
    `В какое время ждать тебя?`,

  // Подтверждение записи
  confirmBooking: (serviceName: string, date: string, time: string, price: number) =>
    `Проверь, всё верно? 💫\n\n` +
    `✨ ${serviceName}\n` +
    `📅 ${date}\n` +
    `🕐 ${time}\n` +
    `💰 ${price}₽\n\n` +
    `Если всё ок — жми «Записаться»!`,

  // Успешная запись
  bookingSuccess: (serviceName: string, date: string, time: string) =>
    `🎉 *Ты записана!*\n\n` +
    `✨ ${serviceName}\n` +
    `📅 ${date}\n` +
    `🕐 ${time}\n\n` +
    `Я напомню тебе накануне 💌\n` +
    `До встречи! 💕`,

  // Ожидание оплаты
  awaitingPayment: (amount: number, phone: string, bank: string, recipient: string) =>
    `💳 *Предоплата ${amount}₽*\n\n` +
    `Переведи по СБП:\n\n` +
    `📱 \`${phone}\`\n` +
    `🏦 ${bank}\n` +
    `👤 ${recipient}\n\n` +
    `После перевода нажми «Оплатила» ✨`,

  // Ожидание подтверждения
  awaitingConfirmation:
    `✨ Отлично!\n\n` +
    `Мастер проверит перевод и подтвердит запись.\n` +
    `Обычно это занимает несколько минут 💫`,

  // Запись подтверждена
  bookingConfirmed: (serviceName: string, date: string, time: string) =>
    `✅ *Запись подтверждена!*\n\n` +
    `✨ ${serviceName}\n` +
    `📅 ${date}\n` +
    `🕐 ${time}\n\n` +
    `Жду тебя! 💕`,

  // Запись отменена мастером
  bookingDeclined:
    `😔 К сожалению, мастер не смогла подтвердить запись.\n\n` +
    `Попробуй выбрать другое время — я уверена, мы найдём идеальный слот! 💫`,

  // Мои записи
  myBookings: (count: number) =>
    count > 0
      ? `📋 *Твои записи:*`
      : `У тебя пока нет записей 💫\n\n` +
        `Самое время позаботиться о себе!`,

  // Услуги и цены
  services: (masterName: string) =>
    `✨ *Услуги ${masterName}:*\n\n`,

  // Напоминание за день
  reminder24h: (serviceName: string, date: string, time: string) =>
    `🔔 *Напоминаю!*\n\n` +
    `Завтра у тебя:\n` +
    `✨ ${serviceName}\n` +
    `📅 ${date}\n` +
    `🕐 ${time}\n\n` +
    `Уже жду встречи! 💕`,

  // Напоминание за 2 часа
  reminder2h: (serviceName: string, time: string) =>
    `⏰ *Через 2 часа!*\n\n` +
    `✨ ${serviceName}\n` +
    `🕐 ${time}\n\n` +
    `Выезжай, чтобы не опоздать 💫`,

  // Нет свободных дат
  noDates:
    `😔 Пока нет свободных окошек...\n\n` +
    `Попробуй заглянуть позже — расписание обновляется!`,

  // Нет свободного времени
  noSlots: (date: string) =>
    `😔 На *${date}* всё занято...\n\n` +
    `Выбери другой день?`,

  // Комментарий
  askComment:
    `💬 *Есть пожелания?*\n\n` +
    `Напиши, если хочешь что-то уточнить:\n` +
    `дизайн, аллергии, особые пожелания...\n\n` +
    `Или просто нажми «Пропустить» ⏭`,

  // Отмена записи
  bookingCancelled:
    `Запись отменена ❌\n\n` +
    `Буду рада видеть тебя в другой раз! 💕`,

  // Галерея
  gallery: (count: number) =>
    count > 0
      ? `📸 *Мои работы*\n\n` +
        `Листай и вдохновляйся! ✨`
      : `📸 *Галерея пока пуста*\n\n` +
        `Скоро здесь появятся красивые работы 💫`,

  galleryEmpty:
    `Галерея пока пуста 💫\n\n` +
    `Мастер скоро добавит фото работ!`,

  // День рождения
  askBirthday:
    `🎂 *Когда у тебя день рождения?*\n\n` +
    `Я поздравлю тебя и подарю скидку! 💝\n\n` +
    `Напиши дату (например: 15.03)`,

  birthdayThanks:
    `💝 Запомнила! Жди сюрприз в свой день 🎉`,

  birthdayGreeting: (name: string, discount: number) =>
    `🎂🎉 *С днём рождения, ${name}!*\n\n` +
    `Желаю тебе сиять ещё ярче! ✨\n\n` +
    `Дарю тебе *скидку ${discount}%* на любую услугу!\n` +
    `Действует весь месяц 💝\n\n` +
    `Жду тебя! 💕`,

  // Отзывы
  askReview: (serviceName: string, date: string) =>
    `✨ *Как всё прошло?*\n\n` +
    `Ты была на *${serviceName}* ${date}\n\n` +
    `Поставь оценку — это займёт секунду! 💫`,

  askReviewText:
    `Спасибо за оценку! 💕\n\n` +
    `Хочешь написать пару слов?\n` +
    `Это поможет другим клиентам 💫\n\n` +
    `_Или нажми «Пропустить»_`,

  reviewThanks:
    `💖 *Спасибо за отзыв!*\n\n` +
    `Очень ценю твоё мнение ✨\n\n` +
    `До новых встреч! 💕`,

  // Повторная запись
  rebookOffer: (serviceName: string, date: string) =>
    `✨ *Было круто!*\n\n` +
    `Записать тебя снова на *${serviceName}*?\n\n` +
    `Ближайшая дата: *${date}*`,

  rebookSuccess: (serviceName: string, date: string, time: string) =>
    `🎉 *Записала!*\n\n` +
    `✨ ${serviceName}\n` +
    `📅 ${date}\n` +
    `🕐 ${time}\n\n` +
    `До встречи! 💕`,

  rebookDeclined:
    `Хорошо! Буду ждать тебя 💕\n\n` +
    `Когда захочешь — просто напиши /start`,

  // Быстрая перезапись
  quickRebook: (serviceName: string, date: string, time: string) =>
    `⚡ *Быстрая запись*\n\n` +
    `Как в прошлый раз:\n` +
    `✨ ${serviceName}\n\n` +
    `Ближайшее свободное:\n` +
    `📅 ${date}\n` +
    `🕐 ${time}\n\n` +
    `Записать?`,

  quickNoSlots:
    `😔 Упс, пока нет свободных слотов на эту услугу.\n\n` +
    `Попробуй выбрать другую дату или услугу!`,

  // Умные напоминания
  smartReminder: (serviceName: string, daysSince: number) =>
    `💫 *Привет!*\n\n` +
    `Прошло уже ${daysSince} ${getDaysWord(daysSince)} с твоего последнего визита на *${serviceName}*\n\n` +
    `Пора обновить? ✨`,

  reviews: (count: number, avgRating: number) =>
    count > 0
      ? `⭐ *Отзывы клиентов*\n\n` +
        `Средняя оценка: ${'⭐'.repeat(Math.round(avgRating))} ${avgRating}\n` +
        `Всего отзывов: ${count}`
      : `⭐ *Отзывов пока нет*\n\n` +
        `Стань первой! 💫`,

  // Реферальная система
  referralInvite: (link: string, bonusPercent: number) =>
    `🎁 *Приведи подругу — получите скидки!*\n\n` +
    `Отправь эту ссылку подруге:\n` +
    `${link}\n\n` +
    `Когда она запишется, вы обе получите *${bonusPercent}% скидку* на следующий визит! 💕`,

  referralWelcome: (referrerName: string, bonusPercent: number) =>
    `🎉 Тебя пригласила *${referrerName}*!\n\n` +
    `У тебя уже есть *${bonusPercent}% скидка* на первый визит 💕`,

  referralSuccess: (referredName: string, bonusPercent: number) =>
    `🎉 *Ура!*\n\n` +
    `*${referredName}* записалась по твоей ссылке!\n\n` +
    `Тебе начислено *${bonusPercent}% скидки* на следующий визит 💕`,

  referralStats: (count: number, bonus: number) =>
    `📊 *Твои приглашения*\n\n` +
    `👯‍♀️ Приглашено подруг: ${count}\n` +
    `${bonus > 0 ? `💰 Твоя скидка: ${bonus}%\n` : ''}` +
    `\nПриглашай ещё — копи скидки! 🎁`,

  referralBonusApplied: (percent: number) =>
    `🎁 Применена скидка ${percent}% по реферальной программе!`,

  // Акции
  promoReceived: (title: string, discount: number, description?: string) =>
    `🔥 *${title}*\n\n` +
    `${description ? `${description}\n\n` : ''}` +
    `💰 Скидка *${discount}%*!\n\n` +
    `Не упусти! 💕`,

  promoOptOut:
    `✅ Ты отписалась от рассылки акций.\n\n` +
    `Если передумаешь — напиши /promo_on`,

  promoOptIn:
    `🎉 Ты снова подписана на акции!\n\n` +
    `Будем присылать только самое интересное 💕`,

  // === PHASE 3: WAITLIST ===
  
  waitlistOffer: (serviceName: string) =>
    `😔 К сожалению, сейчас нет свободных слотов на *${serviceName}*\n\n` +
    `Но ты можешь встать в очередь! 📋\n\n` +
    `Как только освободится время — я сразу напишу 💫`,

  waitlistAdded:
    `✅ *Ты в очереди!*\n\n` +
    `Как только появится свободное время — ` +
    `я сразу тебе напишу 💌\n\n` +
    `А пока можешь выбрать другую услугу 💅`,

  waitlistAlready:
    `📋 Ты уже в очереди на эту услугу!\n\n` +
    `Я напишу, как только появится время 💫`,

  waitlistNotify: (serviceName: string, date: string, time: string) =>
    `🎉 *Освободилось время!*\n\n` +
    `✨ ${serviceName}\n` +
    `📅 ${date}\n` +
    `🕐 ${time}\n\n` +
    `Записать тебя? У тебя есть 2 часа! ⏰`,

  waitlistExpired:
    `⏰ Время ожидания истекло.\n\n` +
    `Ничего страшного! Это время уже предложено следующей 💫`,

  waitlistBooked:
    `✅ *Записала!*\n\n` +
    `Убрала тебя из очереди — ты уже записана 💕`,

  waitlistSkipped:
    `Хорошо! Предложу это время следующей 💫\n\n` +
    `Ты остаёшься в очереди — напишу когда ещё что-то освободится!`,

  // === PHASE 3: DAY CONFIRMATION ===
  
  dayConfirmRequest: (serviceName: string, time: string) =>
    `📅 *Напоминание о записи*\n\n` +
    `Завтра в *${time}* у тебя:\n` +
    `✨ ${serviceName}\n\n` +
    `Придёшь? 💫`,

  dayConfirmed:
    `✅ Отлично, жду тебя! 💕`,

  dayCancelled:
    `😔 Запись отменена.\n\n` +
    `Записывайся снова, когда будет удобно! 💫`,

  // === PHASE 3: NO-SHOW ===
  
  clientBlocked:
    `🚫 К сожалению, запись временно недоступна.\n\n` +
    `Свяжись с мастером напрямую для решения вопроса.`,

  clientRequiresPrepay: (noshowCount: number) =>
    `⚠️ У тебя ${noshowCount} пропущенных визита.\n\n` +
    `Для записи требуется *100% предоплата*.\n\n` +
    `Это поможет нам обоим планировать время 💫`,
};

// ═══════════════════════════════════════════════════════════════════════════
// АДМИНКА
// ═══════════════════════════════════════════════════════════════════════════

export const admin = {
  // Главная
  home: (masterName: string, upcoming: number, pending: number, paymentEnabled: boolean, botUsername: string) =>
    `🏠 *Панель мастера*\n\n` +
    `👤 ${masterName}\n` +
    `📅 Записей: ${upcoming}\n` +
    `${pending > 0 ? `⏳ Ожидают: ${pending}\n` : ''}` +
    `💳 СБП: ${paymentEnabled ? '✅' : '❌'}\n\n` +
    `Ссылка для клиентов:\n\`t.me/${botUsername}\``,

  // Статистика
  stats: (
    period: string,
    total: number,
    completed: number,
    cancelled: number,
    revenue: number,
    avgCheck: number,
    conversion: number,
    topService?: string,
    comparison?: { revenue: number; bookings: number }
  ) => {
    let text = `📊 *Статистика — ${period}*\n\n`;

    // Основные метрики
    text += `📝 Записей: ${total}\n`;
    text += `✅ Выполнено: ${completed}\n`;
    text += `❌ Отменено: ${cancelled}\n\n`;

    // Финансы
    text += `💰 *Выручка: ${revenue.toLocaleString('ru')}₽*\n`;
    if (avgCheck > 0) {
      text += `💵 Средний чек: ${avgCheck.toLocaleString('ru')}₽\n`;
    }

    // Конверсия
    if (total > 0) {
      text += `📈 Конверсия: ${conversion}%\n`;
    }

    // Топ услуга
    if (topService) {
      text += `\n🏆 Топ услуга: ${topService}\n`;
    }

    // Сравнение с прошлым периодом
    if (comparison) {
      text += '\n📉 *Сравнение с прошлым периодом:*\n';
      const revDiff = revenue - comparison.revenue;
      const bookDiff = total - comparison.bookings;
      text += `${revDiff >= 0 ? '📈' : '📉'} Выручка: ${revDiff >= 0 ? '+' : ''}${revDiff.toLocaleString('ru')}₽\n`;
      text += `${bookDiff >= 0 ? '📈' : '📉'} Записи: ${bookDiff >= 0 ? '+' : ''}${bookDiff}\n`;
    }

    return text;
  },

  statsEmpty:
    `📊 *Статистика*\n\n` +
    `Пока нет данных для отображения.\n\n` +
    `Статистика появится после первых записей! 💅`,

  // Услуги
  services: (count: number) =>
    count > 0
      ? `💅 *Ваши услуги*\n\n` +
        `_Добавьте услуги, чтобы клиенты могли на них записаться.\n` +
        `Укажите название, цену и длительность._\n\n`
      : `💅 *Ваши услуги*\n\n` +
        `_Пока услуг нет. Добавьте первую услугу или выберите готовый набор для вашей ниши!_\n\n`,

  // Шаблоны (готовые наборы услуг)
  templates:
    `📦 *Выбрать готовый набор услуг*\n\n` +
    `_Выбери свою нишу — я добавлю типовые услуги с ценами.\n` +
    `Потом сможешь отредактировать под себя!_\n\n` +
    `👇 Выбери нишу:`,

  // После добавления услуги
  serviceAdded: (name: string, duration: number, price: number) =>
    `✨ *Услуга добавлена!*\n\n` +
    `${name}\n` +
    `⏱ ${duration} мин • 💰 ${price}₽\n\n` +
    `Клиенты смогут записаться на неё прямо сейчас! 💅`,

  // Новая заявка
  newBooking: (clientName: string, clientUsername: string | undefined, serviceName: string, date: string, time: string, comment?: string) =>
    `🆕 *Новая запись!*\n\n` +
    `👤 ${clientName}${clientUsername ? ` @${clientUsername}` : ''}\n` +
    `✨ ${serviceName}\n` +
    `📅 ${date} ${time}\n` +
    `${comment ? `💬 "${comment}"` : ''}`,

  // Ожидает подтверждения
  pendingBooking: (clientName: string, clientUsername: string | undefined, serviceName: string, date: string, time: string, comment?: string) =>
    `⏳ *Ожидает подтверждения*\n\n` +
    `👤 ${clientName}${clientUsername ? ` @${clientUsername}` : ''}\n` +
    `✨ ${serviceName}\n` +
    `📅 ${date} ${time}\n` +
    `${comment ? `💬 "${comment}"` : ''}`,

  // Запись подтверждена
  confirmed: (clientName: string) =>
    `✅ ${clientName} подтверждена`,

  // Запись отклонена
  declined: (clientName: string) =>
    `❌ ${clientName} отклонена`,

  // СБП настроен
  paymentConfigured: (phone: string, bank: string, recipient: string, amount: number) =>
    `✅ *СБП настроен!*\n\n` +
    `📱 ${phone}\n` +
    `🏦 ${bank}\n` +
    `👤 ${recipient}\n` +
    `💰 ${amount}₽`,

  // Галерея
  gallery: (count: number) =>
    `📸 *Галерея работ*\n\n` +
    `${count > 0 ? `Фото: ${count}` : 'Пока пусто'}\n\n` +
    `Добавляй свои лучшие работы — клиенты увидят их и захотят записаться! ✨\n\n` +
    `_Это общее портфолио, не привязанное к услугам._`,

  galleryUpload:
    `📸 *Добавить фото работы*\n\n` +
    `Отправь мне фото — я добавлю его в галерею.\n\n` +
    `💡 *Совет:* можешь сразу написать подпись к фото — она тоже сохранится!`,

  galleryAdded:
    `✅ Фото добавлено в галерею!`,

  galleryDeleted:
    `🗑 Фото удалено`,

  // Отзывы
  reviews: (count: number, avgRating: number) =>
    `⭐ *Отзывы*\n\n` +
    `${count > 0 
      ? `Средняя оценка: ${'⭐'.repeat(Math.round(avgRating))} ${avgRating}\n` +
        `Всего: ${count}` 
      : 'Пока нет отзывов'}\n\n` +
    `Отзывы приходят автоматически после визита!`,

  newReview: (clientName: string, rating: number, text?: string) =>
    `⭐ *Новый отзыв!*\n\n` +
    `👤 ${clientName}\n` +
    `${'⭐'.repeat(rating)} ${rating}/5\n` +
    `${text ? `\n"${text}"` : ''}`,

  // Акции
  promoList: (count: number) =>
    `📢 *Акции*\n\n` +
    `${count > 0 ? `Создано акций: ${count}` : 'Акций пока нет'}\n\n` +
    `Создавай акции и рассылай клиентам! 💌\n\n` +
    `💡 *Примеры:*\n` +
    `• «Скидка 20% на маникюр»\n` +
    `• «2+1 — третья процедура бесплатно»\n` +
    `• «−500₽ на первый визит»\n\n` +
    `_Клиенты получат красивое сообщение с кнопкой «Записаться»_`,

  promoCreated: (title: string, discount: number) =>
    `✅ *Акция создана!*\n\n` +
    `📢 ${title}\n` +
    `💰 ${discount}% скидка\n\n` +
    `Разослать клиентам?`,

  promoSent: (count: number) =>
    `✅ Акция разослана *${count}* клиентам!`,

  promoAskTitle:
    `📢 *Новая акция*\n\n` +
    `Введи название акции:\n\n` +
    `_Например: Весенняя скидка!_`,

  promoAskDiscount:
    `💰 *Какая скидка?*\n\n` +
    `Введи число от 1 до 100:\n\n` +
    `_Например: 20 (это будет 20%)_`,

  promoAskDescription:
    `📝 *Описание акции*\n\n` +
    `Добавь подробности — что входит в акцию, условия, сроки.\n\n` +
    `_Или нажми «Пропустить», если достаточно названия_`,

  // === PHASE 3: NO-SHOW ADMIN ===
  
  clientNoShow: (clientName: string, noshowCount: number) =>
    `👻 *${clientName}* — не пришла\n\n` +
    `Пропусков: ${noshowCount}` +
    `${noshowCount >= 2 ? '\n⚠️ Включена обязательная предоплата' : ''}` +
    `${noshowCount >= 3 ? '\n\n🚫 Рекомендую заблокировать' : ''}`,

  clientBlacklisted: (clientName: string) =>
    `🚫 *${clientName}* заблокирована\n\n` +
    `Она больше не сможет записаться через бота.`,

  clientUnblacklisted: (clientName: string) =>
    `✅ *${clientName}* разблокирована\n\n` +
    `Счётчик пропусков сброшен.`,

  blacklistEmpty:
    `✅ *Чёрный список пуст*\n\n` +
    `Это хорошо! Значит все клиенты ведут себя хорошо 💫`,

  blacklistTitle: (count: number) =>
    `🚫 *Чёрный список*\n\n` +
    `Заблокировано: ${count}\n\n` +
    `Нажми на клиента чтобы разблокировать:`,

  problemClientsTitle: (count: number) =>
    `⚠️ *Проблемные клиенты*\n\n` +
    `С пропусками: ${count}`,

  // === PHASE 3: DAY CONFIRMATION ADMIN ===
  
  dayConfirmNoResponse: (clientName: string, clientUsername: string | undefined, serviceName: string, time: string) =>
    `⚠️ *Клиент не подтвердил запись*\n\n` +
    `👤 ${clientName}${clientUsername ? ` @${clientUsername}` : ''}\n` +
    `✨ ${serviceName}\n` +
    `📅 Завтра в ${time}\n\n` +
    `Что делать?`,

  // === PHASE 3: WAITLIST ADMIN ===
  
  waitlistTitle: (count: number) =>
    `📋 *Лист ожидания*\n\n` +
    `В очереди: ${count}\n\n` +
    `Когда освобождается слот — первый в очереди получает уведомление.`,

  waitlistEmpty:
    `📋 *Лист ожидания пуст*\n\n` +
    `Когда у клиентов не будет свободных слотов — они смогут встать в очередь.`,

  slotFreed: (serviceName: string, date: string, time: string, clientName: string) =>
    `📋 *Освободился слот!*\n\n` +
    `✨ ${serviceName}\n` +
    `📅 ${date} ${time}\n\n` +
    `Уведомила *${clientName}* из очереди.`,

  // === ПОДПИСКА ===

  subscription: (daysLeft: number, isActive: boolean) =>
    isActive
      ? `✨ *Подписка активна*\n\n` +
        `📅 Осталось: *${daysLeft} ${getDaysWord(daysLeft)}*\n\n` +
        `Пока подписка активна, ты получаешь:\n\n` +
        `📱 Онлайн-запись 24/7\n` +
        `📅 Умный календарь и напоминания\n` +
        `💳 Приём предоплаты через СБП\n` +
        `📊 Статистика и аналитика\n` +
        `🎁 Акции и программа лояльности\n` +
        `📸 Галерея работ\n` +
        `⭐ Отзывы клиентов\n\n` +
        `Продли заранее, чтобы не терять клиентов! 💅`
      : `😔 *Подписка закончилась*\n\n` +
        `Бот приостановлен — клиенты не могут записаться.\n\n` +
        `Продли подписку, чтобы вернуться к работе! 💅`,

  subscriptionTrial: (daysLeft: number) =>
    `🎁 *Пробный период*\n\n` +
    `📅 Осталось: *${daysLeft} ${getDaysWord(daysLeft)}*\n\n` +
    `После пробного периода — *1 500 ₽/месяц*\n\n` +
    `Что входит в подписку:\n\n` +
    `📱 Онлайн-запись 24/7\n` +
    `📅 Умный календарь и напоминания\n` +
    `💳 Приём предоплаты через СБП\n` +
    `📊 Статистика и аналитика\n` +
    `🎁 Акции и программа лояльности\n` +
    `📸 Галерея работ\n` +
    `⭐ Отзывы клиентов\n\n` +
    `Оформи подписку сейчас — и забудь о ручной записи! 💅`,

  tariffs:
    `💎 *Тарифы*\n\n` +
    `Выбери удобный вариант:\n\n` +
    `📅 *1 месяц* — 1 500 ₽\n` +
    `_Попробовать_\n\n` +
    `📅 *3 месяца* — 3 500 ₽\n` +
    `_Экономия 1 000 ₽!_ 🔥\n\n` +
    `После оплаты подписка активируется автоматически ✨`,

  tariffSelected: (months: number, price: number) =>
    `✨ *Выбран тариф: ${months} мес.*\n\n` +
    `💰 К оплате: *${price.toLocaleString('ru')} ₽*\n\n` +
    `Нажми «Оплатить» — перейдёшь на страницу оплаты.\n` +
    `После оплаты подписка активируется автоматически! 💅`,

  paymentInstructions: (months: number, price: number) =>
    `💳 *Оплата подписки*\n\n` +
    `📅 Тариф: ${months} мес.\n` +
    `💰 Сумма: *${price.toLocaleString('ru')} ₽*\n\n` +
    `Переведи на карту:\n\n` +
    `💳 \`0000 0000 0000 0000\`\n` +
    `👤 Получатель: ИП Иванов\n\n` +
    `_После перевода нажми «Оплатила» — мы проверим и активируем подписку в течение часа._\n\n` +
    `❓ Вопросы — пиши @support`,

  paymentPending:
    `⏳ *Ожидаем подтверждения оплаты*\n\n` +
    `Мы проверим платёж и активируем подписку.\n` +
    `Обычно это занимает до 1 часа.\n\n` +
    `Если что-то пошло не так — пиши @support 💌`,

  paymentSuccess: (months: number, endDate: string) =>
    `🎉 *Подписка активирована!*\n\n` +
    `📅 Тариф: ${months} мес.\n` +
    `✅ Действует до: ${endDate}\n\n` +
    `Спасибо за доверие! 💕\n` +
    `Теперь всё работает — клиенты могут записываться ✨`,
};

// ═══════════════════════════════════════════════════════════════════════════
// ОНБОРДИНГ
// ═══════════════════════════════════════════════════════════════════════════

export const onboarding = {
  // Стартовый экран для новых пользователей
  welcome:
    `✨ *SlotBook* — бот для записи клиентов\n\n` +
    `📱 Клиенты записываются сами 24/7\n` +
    `📅 Удобный календарь и напоминания\n` +
    `💳 Приём предоплаты через СБП\n` +
    `📊 Статистика и аналитика\n` +
    `🎁 Акции и программа лояльности\n\n` +
    `💰 *1 500 ₽/месяц*\n` +
    `🎁 *14 дней бесплатно* — без карты!\n\n` +
    `Регистрация займёт 2 минуты 💅`,

  // Шаг 1: Ввод имени мастера
  askMasterName:
    `✏️ *Как тебя зовут?*\n\n` +
    `Введи имя, которое будут видеть клиенты:\n\n` +
    `_Например: Анна, Мастер Катя, Nail Studio_`,

  // Приветствие после регистрации (краткое)
  registered: (name: string, botUsername: string, code: string) =>
    `✅ *Готово, ${name}!*\n\n` +
    `🔗 Твоя ссылка для клиентов:\n` +
    `\`t.me/${botUsername}?start=${code}\`\n\n` +
    `🎁 Пробный период: *14 дней бесплатно*\n\n` +
    `Теперь добавь услуги — и можно принимать записи! 💅`,

  chooseName:
    `Сначала представься!\n\n` +
    `Введи своё имя (как тебя будут видеть клиенты):`,

  chooseNiche:
    `Отлично! 🎉\n\n` +
    `Выбери свою нишу — я добавлю готовые услуги:`,

  chooseWorkDays:
    `✅ Услуги добавлены!\n\n` +
    `Теперь выбери рабочие дни:`,

  setupPayment:
    `💳 *Настройка СБП*\n\n` +
    `Хочешь получать предоплату?\n` +
    `Клиенты смогут переводить на твой номер.`,

  enterPhone:
    `📱 Введи номер телефона для переводов:\n\n` +
    `_Например: +79991234567_`,

  enterBank:
    `🏦 Введи название банка:\n\n` +
    `_Сбер, Тинькофф, Альфа..._`,

  enterRecipient:
    `👤 Введи имя получателя:\n\n` +
    `_Как отображается в СБП_`,

  enterAmount:
    `💰 Введи сумму предоплаты:\n\n` +
    `_Например: 500_`,

  complete: (botUsername: string) =>
    `🎉 *Готово!*\n\n` +
    `Твой бот настроен и готов к работе!\n\n` +
    `Отправь эту ссылку клиентам:\n` +
    `t.me/${botUsername}\n\n` +
    `Или добавь в Instagram био 💅`,
};

// ═══════════════════════════════════════════════════════════════════════════
// КНОПКИ
// ═══════════════════════════════════════════════════════════════════════════

export const buttons = {
  // Клиент
  book: '💅 Записаться',
  myBookings: '📋 Мои записи',
  services: '✨ Услуги и цены',
  confirm: '✅ Записаться!',
  paid: '✅ Оплатила',
  cancel: '❌ Отменить',
  back: '« Назад',
  home: '🏠 Главная',
  skipComment: '⏭ Пропустить',
  newBooking: '💅 Новая запись',
  
  // Админ
  bookings: '📋 Записи',
  adminServices: '💅 Услуги',
  stats: '📊 Статистика',
  settings: '⚙️ Настройки',
  pending: '⏳ Подтвердить',
  allBookings: '📅 Все записи',
  addService: '➕ Добавить',
  editServices: '✏️ Редактировать',
  templates: '📦 Готовые наборы услуг',
  addMoreService: '➕ Добавить ещё услугу',

  // Периоды статистики
  statsToday: '📅 Сегодня',
  statsWeek: '📆 Неделя',
  statsMonth: '🗓 Месяц',
  statsAll: '📊 Всё время',
  
  // Онбординг
  imMaster: '💅 Регистрация мастера',
  setupPayment: '💳 Да, настроить СБП',
  skipPayment: '⏭ Пропустить',
  done: '✅ Готово',
  customSetup: '🔧 Настрою сама',

  // Галерея
  gallery: '📸 Мои работы',
  galleryAdmin: '📸 Галерея',
  addPhoto: '➕ Добавить фото',
  deletePhoto: '🗑 Удалить',
  viewGallery: '👁 Смотреть',

  // Отзывы
  reviews: '⭐ Отзывы',
  skipReview: '⏭ Пропустить',
  star1: '⭐',
  star2: '⭐⭐',
  star3: '⭐⭐⭐',
  star4: '⭐⭐⭐⭐',
  star5: '⭐⭐⭐⭐⭐',

  // Повторная запись
  rebookYes: '✅ Да, записать!',
  rebookChooseDate: '📅 Другая дата',
  rebookNo: '🙅‍♀️ Не сейчас',

  // Умные напоминания
  smartYes: '💅 Да, записаться!',
  smartLater: '⏰ Напомни позже',
  smartNo: '🚫 Больше не напоминать',

  // Быстрая перезапись
  quickRebook: '⚡ Как в прошлый раз',
  quickConfirm: '✅ Да, записать!',
  quickOtherTime: '📅 Другое время',

  // Реферальная система
  referral: '🎁 Пригласить подругу',
  referralStats: '📊 Мои приглашения',

  // Акции
  promos: '📢 Акции',
  createPromo: '➕ Создать акцию',
  sendPromo: '📤 Разослать',
  promoHistory: '📋 История',
  promoBook: '💅 Записаться со скидкой!',
  promoOptOut: '🔕 Отписаться от акций',
  skipDescription: '⏭ Пропустить',

  // === PHASE 3 ===
  
  // Waitlist
  joinWaitlist: '📋 Встать в очередь',
  waitlistBook: '✅ Да, записать!',
  waitlistSkip: '⏭ Пропустить',
  waitlistLeave: '🚪 Выйти из очереди',

  // Day confirmation
  dayConfirmYes: '✅ Да, приду!',
  dayConfirmNo: '❌ Отменить',

  // No-show admin
  noShow: '👻 Не пришла',
  completed: '✅ Выполнено',
  blacklist: '🚫 Заблокировать',
  unblacklist: '✅ Разблокировать',
  resetNoShow: '🔄 Сбросить счётчик',
  blacklistMenu: '🚫 Чёрный список',
  problemClients: '⚠️ Проблемные',

  // Waitlist admin
  waitlistMenu: '📋 Очередь',

  // Подписка
  subscription: '💎 Подписка',
  viewTariffs: '💎 Посмотреть тарифы',
  tariff1month: '📅 1 месяц — 1 500 ₽',
  tariff3months: '📅 3 месяца — 3 500 ₽ 🔥',
  pay: '💳 Оплатить',
  paid: '✅ Оплатила',
  extendSubscription: '🔄 Продлить подписку',
};
