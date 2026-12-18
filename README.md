# SlotBook Bot

TypeScript Telegram appointment booking bot for independent service specialists and clients. Supports master onboarding, service catalogs, time-slot scheduling, client self-booking links, portfolio galleries, promo codes, period analytics, and optional YooKassa billing.

## Features

- **Specialist Workspace**: Service catalog management, working schedule setup, booking confirmations, client notes, promos, and period statistics.
- **Client Self-Booking**: Shareable deep links (`t.me/<bot>?start=<code>`) for instant slot selection and waitlist notifications.
- **Billing Integration**: Built-in YooKassa API client (`src/yookassa.ts`) for specialist subscription plans.
- **Static Landing Page**: Responsive showcase template under `landing/index.html`.

## Setup & Running

Requires Node.js `>= 20`.

```bash
git clone https://github.com/T58574/slotbook-bot.git
cd slotbook-bot

npm install
cp .env.example .env
# Set BOT_TOKEN and optional YooKassa credentials in .env

npm run build
npm start
```

## License

MIT. See [LICENSE](LICENSE).
