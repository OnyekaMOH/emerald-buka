# Emerald Buka: Food Ordering (Frontend Demo)

A food ordering website for a single restaurant. Customers browse and filter the menu, customise
meals, choose pickup (free) or rider delivery (flat fee), place an order, follow its status and
earn loyalty points. The restaurant side has an admin page to move orders through their statuses.

> **This version runs entirely in your browser with mock data.** No server, database or real
> payment is used. Your cart, orders and points are saved only in your own browser.

## Run it on your computer

You need **Node.js (LTS)** and **Git**.

```bash
git clone https://github.com/your-username/emerald-buka.git
cd emerald-buka
npm install
cp client/.env.example client/.env
npm run dev -w client
```

Open the address printed in the terminal (usually http://localhost:5173).

Run `npm install` in the **top** `emerald-buka` folder, not inside `client`.

## Try it

1. Browse **Menu**, filter, open a meal, tick extras, add it to the cart.
2. Log in with a **demo account** shown on the login page, check out, and watch the order page.
3. Log in as the **demo admin** to update the order status. Your points update after an order is Completed.

## Rules built in

- Pickup is free. Rider delivery is a flat ₦2,000.
- 1 loyalty point per ₦200 spent on food. The delivery fee does not count.
- Points are added when an order is Completed. Cancelled orders earn nothing.
- Admin can cancel an order only while it is Received.
- Light, dark and system themes.

## Tech

React (Vite), TypeScript, Tailwind CSS, TanStack Query, React Router, Axios, Zod.
A Node.js, Express, PostgreSQL (Prisma) backend is planned and lives in `server/` and `shared/`.

## Replacing the sample content

Search the project for `REPLACE`. Sample meals live in `shared/src/placeholder-menu.ts`; photos are
set in `client/src/mocks/images.ts`.

## Team

| Name                    | Role                                             |
| ----------------------- | ------------------------------------------------ |
| _Your name_             | Project owner, testing, deployment, presentation |
| _AI assistant (Claude)_ | Architecture, code and step-by-step guidance     |

_(Check your school's rules about acknowledging AI help and describe it accurately.)_