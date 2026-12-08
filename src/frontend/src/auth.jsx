import { createContext, useContext, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { login as loginRequest } from "./api";

// Signed-in user is kept in sessionStorage: it survives a page refresh, and
// each browser tab has its own sign-in, so you can be the customer in one tab
// and the restaurant in another.
const STORAGE_KEY = "mukmuk-user";

export const HOME_FOR_ROLE = {
  customer: "/customer",
  restaurant: "/restaurant",
  driver: "/driver",
  admin: "/admin",
};

function loadUser() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    return saved && HOME_FOR_ROLE[saved.role] ? saved : null;
  } catch {
    return null;
  }
}

function saveUser(user) {
  try {
    if (user) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable: the user stays signed in until the page reloads.
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);

  async function signIn(email, password) {
    const signedIn = await loginRequest(email, password);
    saveUser(signedIn);
    setUser(signedIn);
    return signedIn;
  }

  function signOut() {
    saveUser(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

// Wrap a screen so only the given role can open it. Signed-out visitors go to
// the sign-in page (and come back afterwards); other roles go to their own home.
export function RequireRole({ role, children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (user.role !== role) {
    return <Navigate to={HOME_FOR_ROLE[user.role]} replace />;
  }
  return children;
}
