import { Routes, Route, Link, NavLink, Navigate } from "react-router-dom";
import Login from "./screens/Login";
import RestaurantList from "./screens/customer/RestaurantList";
import Menu from "./screens/customer/Menu";
import OrderStatus from "./screens/customer/OrderStatus";
import Dashboard from "./screens/restaurant/Dashboard";
import MenuManagement from "./screens/restaurant/MenuManagement";
import Driver from "./screens/driver/Driver";
import Schedules from "./screens/customer/Schedules";
import ReportProblem from "./screens/customer/ReportProblem";
import MyOrders from "./screens/customer/MyOrders";
import MyComplaints from "./screens/customer/MyComplaints";
import AdminComplaints from "./screens/admin/AdminComplaints";
import RestaurantComplaints from "./screens/restaurant/RestaurantComplaints";
import { Icon, Logo } from "./components/ui";
import { HOME_FOR_ROLE, RequireRole, useAuth } from "./auth.jsx";

// Each role only sees the screens it is allowed to use.
const NAV = {
  customer: [
    { to: "/customer", label: "Restaurants", icon: "bag", end: true },
    { to: "/customer/orders", label: "My orders", icon: "receipt" },
    { to: "/customer/schedules", label: "My weekly orders", icon: "calendar" },
    { to: "/customer/complaints", label: "My complaints", icon: "flag" },
  ],
  restaurant: [
    { to: "/restaurant", label: "Kitchen", icon: "store", end: true },
    { to: "/restaurant/menu", label: "Menu", icon: "receipt" },
    { to: "/restaurant/complaints", label: "Complaints", icon: "flag" },
  ],
  driver: [{ to: "/driver", label: "Deliveries", icon: "bike", end: true }],
  admin: [{ to: "/admin", label: "Complaints", icon: "shield", end: true }],
};

function guard(role, element) {
  return <RequireRole role={role}>{element}</RequireRole>;
}

export default function App() {
  const { user, signOut } = useAuth();
  const home = user ? HOME_FOR_ROLE[user.role] : "/login";

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to={home} className="brand" aria-label="MukMuk home">
            <Logo size={34} />
            MukMuk
          </Link>

          {user && (
            <>
              <nav className="nav" aria-label="Main">
                {NAV[user.role].map((n) => (
                  <NavLink key={n.to} to={n.to} end={n.end}>
                    <Icon name={n.icon} size={16} />
                    {n.label}
                  </NavLink>
                ))}
              </nav>
              <div className="account">
                <span className="account-name" title={user.email}>
                  <Icon name="user" size={16} stroke={2.4} />
                  {user.name}
                </span>
                <button className="btn btn-sm" onClick={signOut}>
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      <Routes>
        <Route path="/" element={<Navigate to={home} replace />} />
        <Route path="/login" element={user ? <Navigate to={home} replace /> : <Login />} />
        <Route path="/customer" element={guard("customer", <RestaurantList />)} />
        <Route path="/customer/restaurant/:id" element={guard("customer", <Menu />)} />
        <Route path="/customer/order/:orderId" element={guard("customer", <OrderStatus />)} />
        <Route path="/customer/schedules" element={guard("customer", <Schedules />)} />
        <Route path="/customer/order/:orderId/report" element={guard("customer", <ReportProblem />)} />
        <Route path="/customer/complaints" element={guard("customer", <MyComplaints />)} />
        <Route path="/customer/orders" element={guard("customer", <MyOrders />)} />
        <Route path="/restaurant" element={guard("restaurant", <Dashboard />)} />
        <Route path="/restaurant/menu" element={guard("restaurant", <MenuManagement />)} />
        <Route path="/restaurant/complaints" element={guard("restaurant", <RestaurantComplaints />)} />
        <Route path="/driver" element={guard("driver", <Driver />)} />
        <Route path="/admin" element={guard("admin", <AdminComplaints />)} />
        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>
    </>
  );
}
