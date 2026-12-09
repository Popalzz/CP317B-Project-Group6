// Shared UI pieces used across all screens.

const ICON_PATHS = {
  bag: "M6 7h12l1 13H5L6 7Zm3 0V5a3 3 0 0 1 6 0v2",
  store: "M4 10v10h16V10M3 6l2-3h14l2 3v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0V6Zm7 14v-5h4v5",
  bike: "M5.5 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm13 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5.5 14.5 9 8h5l4.5 6.5M9 8 12 14.5h-6.5M14 5h2.5l2 3",
  calendar: "M4 6h16v14H4V6Zm0 4h16M8 3v4m8-4v4",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
  pin: "M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 3-4.5-4.5",
  arrowLeft: "M19 12H5m6-6-6 6 6 6",
  arrowRight: "M5 12h14m-6-6 6 6-6 6",
  check: "M5 12.5 10 17 19 7",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4.5l3 2",
  chef: "M7 14h10v6H7v-6Zm0 0a4 4 0 0 1-1-7.9A4 4 0 0 1 12 4a4 4 0 0 1 6 2.1A4 4 0 0 1 17 14",
  box: "M3 8l9-5 9 5v8l-9 5-9-5V8Zm0 0 9 5 9-5m-9 5v8",
  truck: "M3 6h11v10H3V6Zm11 4h4l3 3v3h-7v-6ZM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  home: "M4 11 12 4l8 7v9h-5v-6H9v6H4v-9Z",
  alert: "M12 9v4m0 4h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5v-5m0-3h.01",
  pause: "M8 5v14m8-14v14",
  play: "M7 4.5v15l12-7.5-12-7.5Z",
  x: "M6 6l12 12M18 6 6 18",
  skip: "M5 5v14l9-7-9-7Zm13 0v14",
  card: "M3 6h18v12H3V6Zm0 4h18M7 15h3",
  repeat: "M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3m13-3v2a4 4 0 0 1-4 4H4",
  nav: "M3 11 21 3l-8 18-2-8-8-2Z",
  lock: "M6 11h12v10H6V11Zm2 0V7a4 4 0 0 1 8 0v4",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6m-6 4h3",
  shield: "M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Zm-3 9 2.2 2.2L15.5 10",
  flag: "M5 21V4m0 0h11l-2 4 2 4H5",
  sparkle: "M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6",
};

export function Icon({ name, size = 18, stroke = 2, ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

// Every status gets its own icon AND its text label, so it never relies on
// colour alone (Milestone 2 accessibility requirement).
const STATUS_STYLE = {
  Pending: { cls: "badge-pending", icon: "clock" },
  Accepted: { cls: "badge-accepted", icon: "check" },
  Preparing: { cls: "badge-preparing", icon: "chef" },
  Ready: { cls: "badge-ready", icon: "box" },
  "On the way": { cls: "badge-ontheway", icon: "truck" },
  Delivered: { cls: "badge-delivered", icon: "home" },
  active: { cls: "badge-active", icon: "repeat", label: "Active" },
  paused: { cls: "badge-paused", icon: "pause", label: "Paused" },
  cancelled: { cls: "badge-cancelled", icon: "x", label: "Cancelled" },
  Scheduled: { cls: "badge-scheduled", icon: "calendar" },
  Cancelled: { cls: "badge-cancelled", icon: "x" },
  // Complaint statuses
  Open: { cls: "badge-open", icon: "alert" },
  "In review": { cls: "badge-review", icon: "search" },
  Resolved: { cls: "badge-resolved", icon: "check" },
  Dismissed: { cls: "badge-cancelled", icon: "x" },
};

export function StatusBadge({ status }) {
  const s = STATUS_STYLE[status] || { cls: "", icon: "info" };
  return (
    <span className={`badge ${s.cls}`}>
      <Icon name={s.icon} size={14} stroke={2.4} />
      {s.label || status}
    </span>
  );
}

export function StatusIcon({ status, size = 18 }) {
  const s = STATUS_STYLE[status] || { icon: "info" };
  return <Icon name={s.icon} size={size} stroke={2.2} />;
}

export function Loading({ children = "Loading..." }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {children}
    </div>
  );
}

export function Alert({ kind = "error", children, role }) {
  const icon = kind === "success" ? "check" : kind === "info" ? "info" : "alert";
  return (
    <div
      className={`alert alert-${kind}`}
      role={role || (kind === "error" || kind === "warn" ? "alert" : "status")}
    >
      <Icon name={icon} size={18} />
      <div>{children}</div>
    </div>
  );
}

export function Empty({ icon = "bag", title, children }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={24} />
      </div>
      {title && <strong>{title}</strong>}
      {children}
    </div>
  );
}

// MukMuk mark: a bowl whose white rim is a grin and whose two lines of steam
// lean the same way, so from a distance they read as eyes glancing sideways.
const BOWL = "M4 25h40c0 10-8.5 17-20 17S4 35 4 25Z";
const STEAM = "M19.8 21.5c-2.3-3-3.3-6.4-2.4-9.8.5-1.8 1.8-2.6 1.4-4.6";

export function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs>
        {/* Identical on every copy of the logo, so a shared id is safe */}
        <clipPath id="mukmuk-bowl">
          <path d={BOWL} />
        </clipPath>
      </defs>
      <g fill="none" stroke="#1c2b22" strokeWidth="4.6" strokeLinecap="round">
        <path d={STEAM} />
        <path d={STEAM} transform="translate(11 0)" />
      </g>
      <path d={BOWL} fill="#d7261e" />
      {/* White band across the whole top of the bowl, with a smiling lower edge */}
      <path d="M2 23H46V29Q24 37 2 29Z" fill="#fff" clipPath="url(#mukmuk-bowl)" />
      <path d={BOWL} fill="none" stroke="#1c2b22" strokeWidth="3" strokeLinejoin="round" />
      <path d="M17.5 42h13v3h-13z" fill="#1c2b22" />
    </svg>
  );
}

// Restaurants have no photos yet, so each one gets a stable colour (from its
// id) that drives its shop awning.
export function toneClass(id) {
  return `tone-${Math.abs(Number(id) || 0) % 4}`;
}

export function money(n) {
  return `$${Number(n || 0).toFixed(2)}`;
}

// "Dec 8, 2:31 PM" in the viewer's own time zone.
export function formatWhen(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// "Fri, Dec 12" from "2026-12-12". Noon avoids the date shifting across time zones.
export function formatDay(iso, options = { weekday: "short", month: "short", day: "numeric" }) {
  if (!iso) return "";
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, options);
}

// "6:00-6:30 PM" -> "6:00–6:30 PM" for display
export function prettyWindow(window = "") {
  return window.replace("-", "–");
}
