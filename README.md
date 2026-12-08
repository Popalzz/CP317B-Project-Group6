# CP317B-Project-Group6

## Signing in (demo accounts)

MukMuk has demo sign-in: each account only sees the screens for its role.
The accounts are also listed on the sign-in page.

| Role       | Email              | Password        | Opens                          |
|------------|--------------------|-----------------|--------------------------------|
| Customer   | urvin@mukmuk.ca    | customer123     | Restaurants, My weekly orders  |
| Restaurant | pizza@mukmuk.ca    | restaurant123   | Pizza Palace kitchen           |
| Restaurant | burger@mukmuk.ca   | restaurant123   | Burger Fact kitchen            |
| Driver     | emir@mukmuk.ca     | driver123       | Deliveries                     |
| Admin      | admin@mukmuk.ca    | admin123        | Complaints (Group 6 review)    |

Each browser tab keeps its own sign-in, so you can be the customer in one tab
and the restaurant or driver in another.

Accounts live in `src/backend/auth/user_service.py` (passwords stored as
hashes); `POST /login` checks them. This is demo-level authentication: the
frontend limits screens by role, but the other API routes don't check who is
calling yet.


## Complaints and the admin screen

Customers can report a problem with any of their orders: open the order and
choose "Report a problem". Their reports, and the team's replies, are under
"My complaints". The complaint is always about the restaurant the order came
from (the backend reads it from the order).

Signing in as the admin (Group 6) opens the Complaints screen: filter by
status, see which restaurants have the most unresolved complaints, start a
review, and resolve or dismiss with a note that the customer sees. A closed
complaint can be reopened. Code: `src/backend/complaints/`,
`src/backend/complaint_routes.py`, `src/frontend/src/screens/admin/`.
