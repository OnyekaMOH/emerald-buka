# Emerald Buka: Food Ordering

A food ordering website for a single restaurant. Customers browse and filter the menu, customise
meals, choose pickup (free) or rider delivery (flat fee), pay, follow the order's status and earn
loyalty points. The restaurant team has an admin area for orders, the menu and a daily dashboard.

The project has three parts:

| Folder    | What it is                                                                               |
| --------- | ---------------------------------------------------------------------------------------- |
| `client/` | The website: React (Vite), TypeScript, Tailwind CSS, TanStack Query, React Router, Axios |
| `server/` | The API: Node.js, Express, PostgreSQL with Prisma                                        |
| `shared/` | Rules used by both: Zod schemas, prices, delivery fee, loyalty points, order statuses    |

## Run it on your computer

You need **Node.js (LTS)**, **Git** and **PostgreSQL**.

### 1. Get the code

```bash
git clone https://github.com/OnyekaMOH/emerald-buka.git
cd emerald-buka
npm install
```

Run `npm install` in the **top** `emerald-buka` folder, not inside `client` or `server`.

### 2. Settings

```bash
cp server/.env.example server/.env
```

Open `server/.env` and set:

- `DATABASE_URL`: your PostgreSQL user, password and database name
- `JWT_ACCESS_SECRET`: a long random text (32 characters or more)
- `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD`: the first admin account (12+ character password)
- `PAYSTACK_SECRET_KEY`: optional. A Paystack **test** key (`sk_test_...`) turns on card payment.
  Left empty, the checkout uses a demo payment that takes no money.

`server/.env` holds secrets. It is ignored by Git and must never be committed or shared.
The client needs no settings in development.

### 3. Database

```bash
npm run db:migrate -w server
npm run db:seed -w server
```

The first command creates the tables. The second adds the sample menu and the admin account.

### 4. Start (two terminals)

```bash
npm run dev -w server
```

```bash
npm run dev -w client
```

Open http://localhost:5173. The client sends `/api` requests to the server on port 4000.

## Try it

1. Browse **Menu**, filter, open a meal, tick extras, add it to the cart.
2. **Register** a customer account, check out and follow the order page.
3. Log in with the **admin** account from `server/.env` to move the order through its statuses,
   manage the menu and see the dashboard. Points are added when an order is Completed.

With a Paystack test key, pay on Paystack's test page (choose **Success**, or use a Paystack test
card). Never type a real card.

## Rules built in

- Pickup is free. Rider delivery is a flat ₦2,000.
- 1 loyalty point per ₦200 spent on food. The delivery fee does not count.
- Points are added once, when an order is Completed. Cancelled orders earn nothing.
- Admin can cancel an order only while it is Received, and must give a reason.
- A cancelled order that was paid by card is marked **Refund due**. The refund is made by hand in
  the Paystack dashboard.
- The server calculates every price. The browser never tells the server what to charge.
- Light, dark and system themes.

## Security in short

- Passwords are hashed with Argon2id. Logins use httpOnly cookies, so page scripts cannot read them.
- Every request is validated with Zod, rate limited, and checked for ownership or the ADMIN role.
- Card details never reach this app: customers pay on Paystack's own page, and the server confirms
  the payment and the amount with Paystack before saving an order.
- Only Paystack **test** keys are accepted for now. Going live needs HTTPS, a webhook and a refund
  process first.

## Checks

```bash
npm run typecheck
npm run lint
npm run format:check
npm run build -w client
```

## Replacing the sample content

Search the project for `REPLACE`. Sample meals live in `shared/src/placeholder-menu.ts` (used by
the seed). Meal photos are added in **Admin, Menu, Edit this meal**. The home page photo is set in
`client/src/lib/site-images.ts`.
