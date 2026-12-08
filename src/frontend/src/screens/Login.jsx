import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { HOME_FOR_ROLE, useAuth } from "../auth.jsx";
import { Alert, Icon, Logo } from "../components/ui";

// Demo accounts (matching auth/user_service.py) so markers can try each role.
const DEMO_ACCOUNTS = [
  { label: "Customer", who: "Urvin Agary", email: "urvin@mukmuk.ca", password: "customer123", icon: "bag" },
  { label: "Restaurant", who: "Pizza Palace", email: "pizza@mukmuk.ca", password: "restaurant123", icon: "store" },
  { label: "Driver", who: "Emir Sed", email: "emir@mukmuk.ca", password: "driver123", icon: "bike" },
  { label: "Admin", who: "Group 6", email: "admin@mukmuk.ca", password: "admin123", icon: "shield" },
];

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const user = await signIn(email, password);
      // Go back to the page they tried to open, if it belongs to their role.
      const from = location.state?.from;
      const home = HOME_FOR_ROLE[user.role];
      navigate(from && from.startsWith(home) ? from : home, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function fillDemo(account) {
    setEmail(account.email);
    setPassword(account.password);
    setError("");
  }

  return (
    <main className="landing signin">
      <div className="signin-intro">
        <h1 className="hero-word">
          <Logo size={128} />
          MukMuk
        </h1>
        <p className="hero-line">
          Food from Waterloo and Kitchener kitchens, brought to your door.
        </p>
      </div>

      <section className="panel signin-panel" aria-labelledby="signin-heading">
        <h2 id="signin-heading">Sign in</h2>

        <form onSubmit={handleSubmit} className="stack" noValidate>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              className="input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <Alert>{error}</Alert>}

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="demo-accounts">
          <h3>Demo accounts</h3>
          <p className="muted small">Choose one to fill in its email and password, then sign in.</p>
          <ul className="list-reset">
            {DEMO_ACCOUNTS.map((a) => (
              <li key={a.email}>
                <button type="button" className="demo-account" onClick={() => fillDemo(a)}>
                  <span className="demo-icon">
                    <Icon name={a.icon} size={18} />
                  </span>
                  <span>
                    <strong>{a.label}</strong> <span className="muted">({a.who})</span>
                    <span className="demo-cred">
                      {a.email} / {a.password}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
