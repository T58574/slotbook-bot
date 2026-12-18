/**
 * Работа с календарём и слотами
 */

import { format, addDays, parse, isAfter, isBefore, setHours, setMinutes } from 'date-fns';
import { ru } from 'date-fns/locale';
import { getConfig, getBookingsForDate, getServices, isSlotBlocked } from './database.js';
import type { TimeSlot } from './types.js';

export function getAvailableDates(daysAhead: number = 14): string[] {
  const config = getConfig();
  const dates: string[] = [];
  const today = new Date();
  
  for (let i = 0; i < daysAhead; i++) {
    const date = addDays(today, i);
    const dayOfWeek = date.getDay();
    const dateStr = format(date, 'yyyy-MM-dd');
    
    // Проверяем рабочий день и не заблокирован ли весь день
    if (config.workDays.includes(dayOfWeek) && !isSlotBlocked(dateStr, '')) {
      dates.push(dateStr);
    }
  }
  
  return dates;
}

export function formatDateRu(dateStr: string): string {
  const date = parse(dateStr, 'yyyy-MM-dd', new Date());
  return format(date, 'd MMMM (EEEEEE)', { locale: ru });
}

export function formatDateShort(dateStr: string): string {
  const date = parse(dateStr, 'yyyy-MM-dd', new Date());
  return format(date, 'd MMM', { locale: ru });
}

export function getAvailableSlots(dateStr: string, serviceDuration: number): TimeSlot[] {
  const config = getConfig();
  const bookings = getBookingsForDate(dateStr);
  
  const slots: TimeSlot[] = [];
  
  const [startHour, startMin] = config.workStart.split(':').map(Number);
  const [endHour, endMin] = config.workEnd.split(':').map(Number);
  
  const date = parse(dateStr, 'yyyy-MM-dd', new Date());
  let currentTime = setMinutes(setHours(date, startHour), startMin);
  const endTime = setMinutes(setHours(date, endHour), endMin);
  
  const now = new Date();
  
  while (isBefore(currentTime, endTime)) {
    const timeStr = format(currentTime, 'HH:mm');
    const slotEnd = new Date(currentTime.getTime() + serviceDuration * 60000);
    
    // Не в прошлом
    if (isAfter(currentTime, now)) {
      // Не заблокирован
      if (!isSlotBlocked(dateStr, timeStr)) {
        // Нет конфликтов с записями
        const hasConflict = bookings.some(booking => {
          const bookingService = getServices().find(s => s.id === booking.serviceId);
          const bookingDuration = bookingService?.duration || 60;
          
          const bookingStart = parse(`${booking.date} ${booking.time}`, 'yyyy-MM-dd HH:mm', new Date());
          const bookingEnd = new Date(bookingStart.getTime() + bookingDuration * 60000);
          
          return !(slotEnd <= bookingStart || currentTime >= bookingEnd);
        });
        
        slots.push({
          date: dateStr,
          time: timeStr,
          available: !hasConflict
        });
      }
    }
    
    currentTime = new Date(currentTime.getTime() + config.slotDuration * 60000);
  }
  
  return slots;
}

// Проверка нужны ли напоминания
export function needsReminder(booking: { date: string; time: string }, hoursAhead: number): boolean {
  const bookingDateTime = parse(
    `${booking.date} ${booking.time}`,
    'yyyy-MM-dd HH:mm',
    new Date()
  );
  
  const now = new Date();
  const diffMs = bookingDateTime.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  
  // Напоминание за указанное количество часов (±30 минут)
  return diffHours > 0 && diffHours <= hoursAhead && diffHours > hoursAhead - 0.5;
}

export function isBookingTomorrow(booking: { date: string }): boolean {
  const tomorrow = addDays(new Date(), 1);
  const tomorrowStr = format(tomorrow, 'yyyy-MM-dd');
  return booking.date === tomorrowStr;
}

// Получить рекомендуемую дату для повторной записи
export function getRebookDate(daysFromNow: number): string | null {
  const config = getConfig();
  const targetDate = addDays(new Date(), daysFromNow);
  
  // Ищем ближайший рабочий день начиная с targetDate
  for (let i = 0; i < 14; i++) {
    const checkDate = addDays(targetDate, i);
    const dayOfWeek = checkDate.getDay();
    const dateStr = format(checkDate, 'yyyy-MM-dd');
    
    if (config.workDays.includes(dayOfWeek) && !isSlotBlocked(dateStr, '')) {
      return dateStr;
    }
  }
  
  return null;
}

// Получить первый доступный слот для услуги на конкретную дату
export function getFirstAvailableSlot(dateStr: string, serviceDuration: number): string | null {
  const slots = getAvailableSlots(dateStr, serviceDuration).filter(s => s.available);
  return slots.length > 0 ? slots[0].time : null;
}
