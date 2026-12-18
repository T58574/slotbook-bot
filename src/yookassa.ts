/**
 * YooKassa Payment Integration
 * https://yookassa.ru/developers/api
 */

// Конфиг из env
const YOOKASSA_SHOP_ID = process.env.YOOKASSA_SHOP_ID || '';
const YOOKASSA_SECRET = process.env.YOOKASSA_SECRET || '';
const YOOKASSA_RETURN_URL = process.env.YOOKASSA_RETURN_URL || 'https://t.me/your_bot';

const API_URL = 'https://api.yookassa.ru/v3';

// Типы YooKassa
interface YooKassaPayment {
  id: string;
  status: string;
  confirmation?: {
    confirmation_url?: string;
  };
  metadata?: {
    master_id?: string;
  };
}

interface YooKassaWebhook {
  type?: string;
  event?: string;
  object?: {
    id?: string;
    status?: string;
    metadata?: {
      master_id?: string;
    };
  };
}

// Генерация уникального ключа идемпотентности
function generateIdempotenceKey(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
}

// Базовый заголовок авторизации
function getAuthHeader(): string {
  return 'Basic ' + Buffer.from(`${YOOKASSA_SHOP_ID}:${YOOKASSA_SECRET}`).toString('base64');
}

/**
 * Создать платёж
 */
export async function createPayment(
  masterId: number,
  amount: number,
  description: string
): Promise<{ paymentUrl: string; paymentId: string } | null> {
  if (!YOOKASSA_SHOP_ID || !YOOKASSA_SECRET) {
    console.warn('⚠️ YooKassa не настроена: YOOKASSA_SHOP_ID или YOOKASSA_SECRET отсутствуют');
    return null;
  }

  try {
    const response = await fetch(`${API_URL}/payments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': getAuthHeader(),
        'Idempotence-Key': generateIdempotenceKey()
      },
      body: JSON.stringify({
        amount: {
          value: amount.toFixed(2),
          currency: 'RUB'
        },
        capture: true, // Автоматическое подтверждение
        confirmation: {
          type: 'redirect',
          return_url: YOOKASSA_RETURN_URL
        },
        description,
        metadata: {
          master_id: masterId.toString()
        }
      })
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('❌ YooKassa createPayment error:', error);
      return null;
    }

    const data = await response.json() as YooKassaPayment;
    
    return {
      paymentUrl: data.confirmation?.confirmation_url || '',
      paymentId: data.id
    };
  } catch (error) {
    console.error('❌ YooKassa createPayment exception:', error);
    return null;
  }
}

/**
 * Проверить статус платежа
 */
export async function checkPayment(paymentId: string): Promise<'pending' | 'succeeded' | 'canceled'> {
  if (!YOOKASSA_SHOP_ID || !YOOKASSA_SECRET) {
    console.warn('⚠️ YooKassa не настроена');
    return 'pending';
  }

  try {
    const response = await fetch(`${API_URL}/payments/${paymentId}`, {
      method: 'GET',
      headers: {
        'Authorization': getAuthHeader()
      }
    });

    if (!response.ok) {
      console.error('❌ YooKassa checkPayment error:', response.status);
      return 'pending';
    }

    const data = await response.json() as YooKassaPayment;
    
    // Статусы YooKassa: pending, waiting_for_capture, succeeded, canceled
    if (data.status === 'succeeded') return 'succeeded';
    if (data.status === 'canceled') return 'canceled';
    return 'pending';
  } catch (error) {
    console.error('❌ YooKassa checkPayment exception:', error);
    return 'pending';
  }
}

/**
 * Webhook handler (парсинг тела запроса)
 */
export function parseWebhook(body: YooKassaWebhook | null | undefined): { event: string; paymentId: string; status: string; masterId?: string } | null {
  try {
    // YooKassa webhook format:
    // { type: 'notification', event: 'payment.succeeded', object: { id: '...', status: '...', metadata: {...} } }
    
    if (!body || !body.event || !body.object) {
      return null;
    }

    return {
      event: body.event,
      paymentId: body.object.id || '',
      status: body.object.status || '',
      masterId: body.object.metadata?.master_id
    };
  } catch (error) {
    console.error('❌ YooKassa parseWebhook error:', error);
    return null;
  }
}

/**
 * Проверить настроена ли YooKassa
 */
export function isYooKassaConfigured(): boolean {
  return Boolean(YOOKASSA_SHOP_ID && YOOKASSA_SECRET);
}
