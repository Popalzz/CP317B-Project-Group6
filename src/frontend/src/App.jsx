import { Routes, Route, Link, Navigate } from "react-router-dom";
import Login from "./screens/Login";
import RestaurantList from "./screens/customer/RestaurantList";
import Menu from "./screens/customer/Menu";
import OrderStatus from "./screens/customer/OrderStatus";
import Dashboard from "./screens/restaurant/Dashboard";
import MenuManagement from "./screens/restaurant/MenuManagement";
import Driver from "./screens/driver/Driver";
import Schedules from "./screens/customer/Schedules";

export default function App() {
  return (
    <>
      <nav>
        <Link to="/customer">Customer</Link> |{" "}
        <Link to="/customer/schedules">My Weekly Orders</Link> |{" "}
        <Link to="/restaurant">Restaurant</Link> |{" "}
        <Link to="/driver">Driver</Link> |{" "}
        <Link to="/login">Login</Link>
        
      </nav>

      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="/login" element={<Login />} />
        <Route path="/customer" element={<RestaurantList />} />
        <Route path="/customer/restaurant/:id" element={<Menu />} />
        <Route path="/customer/order/:orderId" element={<OrderStatus />} />
        <Route path="/customer/schedules" element={<Schedules />} />
        <Route path="/restaurant" element={<Dashboard />} />
        <Route path="/restaurant/menu" element={<MenuManagement />} />
        <Route path="/driver" element={<Driver />} />
      </Routes>
    </>
  );
}