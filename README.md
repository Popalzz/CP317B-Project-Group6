# MukMuk: food delivery for Waterloo and Kitchener

CP317B Software Engineering, Fall 2026, Group 6.

MukMuk connects four kinds of users in one web app:

- **Customers** find open restaurants within 35 km, order food, book orders
  ahead for a discount, track delivery, and report problems.
- **Restaurants** see incoming orders as kitchen tickets, move them through
  preparation, mark dishes sold out, and see complaints about them.
- **Drivers** pick up orders that are ready and mark them delivered.
- **Admins (Group 6)** review customer complaints about restaurants.

| Team member     | Role                                                        |
|-----------------|-------------------------------------------------------------|
| Amir Syed       | Backend: distance validation, authentication, APIs          |
| Ervin Aggari    | Frontend: browsing, customer and restaurant dashboards      |
| Rahman Popalzai | Product Owner: order placement, order processing            |
| Hammad Khan     | Database: restaurant accounts, menu management, messages    |
| Omar Najwa      | Live tracking: order tracking, delivery status, messages    |

## Running the app

You need Python 3.10+ and Node.js 20.19+ (22 recommended).

**1. Backend** (Flask, runs on port 5001)

```bash
pip install -r requirements.txt
cd src/backend
python3 app.py
```

**2. Frontend** (React + Vite), in a second terminal

```bash
cd src/frontend
npm install
npm run dev
```

Open the address Vite prints (usually http://localhost:5173). The frontend
sends `/api/...` requests to the backend on port 5001.

## Demo accounts

Each account only sees the screens for its role. The sign-in page has a
button for each one that fills in the email and password.

| Role       | Name           | Email             | Password      | Opens                                                    |
|------------|----------------|-------------------|---------------|----------------------------------------------------------|
| Customer   | Urvin Agary    | (urvin@mukmuk.ca)          | (customer123)      | Restaurants, My orders, My weekly orders  My complaints  |
| Restaurant | Pizza Palace   | pizza@mukmuk.ca   | restaurant123 | Kitchen, Menu, Complaints                                |
| Restaurant | Burger Fact    | burger@mukmuk.ca  | restaurant123 | Kitchen, Menu, Complaints                                |
| Driver     | Emir Sed       | (emir@mukmuk.ca)          | (driver123)      | Deliveries                                               |
| Admin      | Group 6 Admin  | admin@mukmuk.ca   | admin123      | Complaints review                                        |

Each browser tab keeps its own sign-in, so you can be the customer in one tab
and the restaurant or driver in another to follow one order end to end.

## Features

**Ordering and tracking (customer)**
- Choose a delivery location and see open restaurants within 35 km.
- Build an order from the menu; sold-out dishes are greyed out and can't be added.
- Track the order through Pending, Accepted, Preparing, Ready, On the way and
  Delivered, with an estimated arrival time. The page updates by itself.

**Schedule ahead for a discount**
- In the bag, choose "Schedule ahead" and pick a day (tomorrow to 7 days out)
  and a delivery window.
- Booking 1–2 days ahead is 5% off; 3–7 days ahead is 15% off. The server
  calculates the discount, so it can't be changed from the browser.
- Each window takes 3 booked orders per restaurant per day.
- A booked order waits in the restaurant's **Upcoming** list and moves into the
  kitchen on its day. For demos, **Start now (demo)** moves it early.

**My orders**
- One page with orders booked ahead, orders on the go, and past orders, plus
  the total saved by booking ahead.
- A booked order can be cancelled before its day, which frees its delivery
  window.

**Weekly orders**
- Repeat an order on the same weekday and window every week; skip a week,
  pause, resume or cancel. **Run scheduled orders now (demo)** places them
  immediately.

**Restaurants**
- Kitchen tickets with dish names, moved from Pending to Ready.
- **Menu**: switch a dish to Sold out and back.
- **Complaints**: read-only list of complaints about the restaurant and the
  admin's decision. Customer names are hidden.

**Drivers**
- See orders ready for pickup and the distance to the customer. The drop-off
  address is shown only after accepting.
- Accept or decline, open directions, and mark the order On the way and
  Delivered.

**Complaints and the admin screen**
- A customer reports a problem from the order page, choosing a category and
  describing it. Customers can only report their own orders, with one open
  complaint per order. The complaint is about the restaurant the order came
  from.
- The admin filters by status, sees which restaurants have the most
  unresolved complaints, starts a review, and resolves or dismisses with a
  note that the customer (and the restaurant) can read. Closed complaints can
  be reopened.

**Accessibility**
- Status is always shown with an icon and text, never colour alone.
- Text and buttons meet WCAG AA contrast, with visible keyboard focus.
- Layouts work on phones, and animations respect "reduce motion".

## Tests

```bash
pip install pytest
cd src/backend
python3 -m pytest -q
```

132 tests cover ordering, statuses, drivers, the ETA, weekly orders,
schedule-ahead discounts, My orders and cancelling, sold-out dishes, sign-in,
and complaints.

## Project layout

```
src/backend/
  app.py                   Flask app and restaurant search
  api_routes.py            menus, orders, statuses, deliveries, schedule-ahead, My orders
  schedule_routes.py       weekly orders
  auth_routes.py           POST /login
  complaint_routes.py      complaints
  auth/                    demo accounts
  orders/                  order, status, ETA, weekly, schedule-ahead and My orders logic
  menus/                   menus and sold-out
  complaints/              complaint review
  tests/                   pytest suite
src/frontend/src/
  App.jsx                  routes and role-based navigation
  auth.jsx                 sign-in state and page protection
  api.js                   calls to the backend
  screens/customer|restaurant|driver|admin/
docs/                      milestones and diagrams
```

## Known limitations

- **Data is kept in memory.** Restarting the backend clears orders,
  complaints and weekly orders. A database is the next step.
- **Sign-in is demo-level.** The demo accounts are fixed, and the frontend
  limits screens by role, but the other API routes don't yet check who is
  calling. Real sign-up and server-side checks would come with the database.
- **No background clock.** Booked and weekly orders are released when orders
  are viewed, and the demo buttons stand in for the day arriving.
- **Fixed sample data.** Delivery location is chosen from a list, and the
  saved card is a placeholder; no real payments are taken.
