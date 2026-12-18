/**
 * Шаблоны услуг для разных ниш
 */

import type { Service } from './types.js';

export interface ServiceTemplate {
  id: string;
  name: string;
  emoji: string;
  services: Omit<Service, 'id'>[];
}

export const templates: ServiceTemplate[] = [
  {
    id: 'nails',
    name: 'Маникюр',
    emoji: '💅',
    services: [
      { name: '💅 Маникюр', duration: 60, price: 1500, description: 'Классический маникюр', rebookDays: 21 },
      { name: '💅 Маникюр + покрытие', duration: 90, price: 2000, description: 'С однотонным покрытием', rebookDays: 21 },
      { name: '💅 Маникюр + дизайн', duration: 120, price: 2500, description: 'С дизайном', rebookDays: 21 },
      { name: '🦶 Педикюр', duration: 90, price: 2000, description: 'Классический педикюр', rebookDays: 28 },
      { name: '🦶 Педикюр + покрытие', duration: 120, price: 2500, description: 'С покрытием', rebookDays: 28 },
      { name: '💅🦶 Комплекс', duration: 180, price: 4000, description: 'Маникюр + педикюр', rebookDays: 21 },
    ]
  },
  {
    id: 'brows',
    name: 'Брови',
    emoji: '👁',
    services: [
      { name: '👁 Коррекция бровей', duration: 30, price: 800, description: 'Придание формы', rebookDays: 14 },
      { name: '👁 Окрашивание бровей', duration: 30, price: 600, description: 'Краска или хна', rebookDays: 21 },
      { name: '👁 Коррекция + окрашивание', duration: 60, price: 1200, description: 'Полный уход', rebookDays: 14 },
      { name: '👁 Ламинирование бровей', duration: 60, price: 1800, description: 'Долговременная укладка', rebookDays: 42 },
    ]
  },
  {
    id: 'lashes',
    name: 'Ресницы',
    emoji: '👁‍🗨',
    services: [
      { name: '👁‍🗨 Наращивание классика', duration: 120, price: 2500, description: '1D эффект', rebookDays: 21 },
      { name: '👁‍🗨 Наращивание 2D', duration: 150, price: 3000, description: 'Объёмное', rebookDays: 21 },
      { name: '👁‍🗨 Наращивание 3D', duration: 180, price: 3500, description: 'Голливуд', rebookDays: 21 },
      { name: '👁‍🗨 Ламинирование ресниц', duration: 60, price: 2000, description: 'Натуральный эффект', rebookDays: 42 },
      { name: '👁‍🗨 Снятие ресниц', duration: 30, price: 500, description: 'Безопасное снятие' },
    ]
  },
  {
    id: 'hair',
    name: 'Волосы',
    emoji: '💇‍♀️',
    services: [
      { name: '💇‍♀️ Стрижка', duration: 60, price: 1500, description: 'Женская стрижка', rebookDays: 42 },
      { name: '💇‍♀️ Укладка', duration: 45, price: 1000, description: 'Повседневная укладка', rebookDays: 7 },
      { name: '💇‍♀️ Окрашивание', duration: 180, price: 4000, description: 'В один тон', rebookDays: 42 },
      { name: '💇‍♀️ Мелирование', duration: 240, price: 5000, description: 'Осветление прядей', rebookDays: 56 },
      { name: '💇‍♀️ Кератин', duration: 180, price: 6000, description: 'Выпрямление', rebookDays: 90 },
    ]
  },
  {
    id: 'cosmetology',
    name: 'Косметология',
    emoji: '✨',
    services: [
      { name: '✨ Чистка лица', duration: 60, price: 2500, description: 'Механическая/ультразвук', rebookDays: 28 },
      { name: '✨ Пилинг', duration: 45, price: 2000, description: 'Химический пилинг', rebookDays: 14 },
      { name: '✨ Массаж лица', duration: 30, price: 1500, description: 'Расслабляющий', rebookDays: 14 },
      { name: '✨ Уходовая процедура', duration: 60, price: 3000, description: 'Комплексный уход', rebookDays: 28 },
    ]
  },
  {
    id: 'massage',
    name: 'Массаж',
    emoji: '💆‍♀️',
    services: [
      { name: '💆‍♀️ Массаж спины', duration: 30, price: 1500, description: '30 минут', rebookDays: 7 },
      { name: '💆‍♀️ Общий массаж', duration: 60, price: 2500, description: '60 минут', rebookDays: 7 },
      { name: '💆‍♀️ Антицеллюлитный', duration: 45, price: 2000, description: 'Проблемные зоны', rebookDays: 3 },
      { name: '💆‍♀️ Релакс', duration: 90, price: 3500, description: 'Полное расслабление', rebookDays: 14 },
    ]
  },
];

export function getTemplate(id: string): ServiceTemplate | undefined {
  return templates.find(t => t.id === id);
}
