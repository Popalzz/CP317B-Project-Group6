import { useState } from "react";
import { Link } from "react-router-dom";
import { fetchRestaurants, LOCATIONS } from "../../api";
import { Alert, Empty, Icon, toneClass } from "../../components/ui";

export default function RestaurantList() {
  const [locationIndex, setLocationIndex] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");

  async function handleSearch(e) {
    e.preventDefault();
    if (locationIndex === "") {
      setError("Please choose a delivery location.");
      return;
    }
    const { lat, lon } = LOCATIONS[locationIndex];
    setError("");
    setLoading(true);
    setSearched(true);
    try {
      setResults(await fetchRestaurants(lat, lon));
    } catch (err) {
      setResults([]);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const locationLabel = locationIndex !== "" ? LOCATIONS[locationIndex].label : "";

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Where are we delivering?</h1>
          <p className="lede">
            Choose your area and we'll show every open restaurant within 35 km.
          </p>
        </div>
      </div>

      <form onSubmit={handleSearch} className="panel search-panel">
        <div className="form-row">
          <div className="field">
            <label htmlFor="location">Delivery location</label>
            <select
              id="location"
              className="select"
              value={locationIndex}
              onChange={(e) => setLocationIndex(e.target.value)}
            >
              <option value="">Choose a location</option>
              {LOCATIONS.map((l, i) => (
                <option key={l.label} value={i}>{l.label}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
            <Icon name="search" size={18} stroke={2.6} />
            {loading ? "Searching..." : "Show restaurants"}
          </button>
        </div>
      </form>

      {error && <Alert>{error}</Alert>}

      {loading && <p className="loading" role="status"><span className="spinner" aria-hidden="true" /> Searching for restaurants within 35 km...</p>}

      {!loading && searched && results.length === 0 && !error && (
        <div style={{ marginTop: 30 }}>
          <Empty icon="pin" title="Nobody delivers here yet">
            No open restaurant is within 35 km of {locationLabel || "this location"}. Try another area.
          </Empty>
        </div>
      )}

      {!loading && results.length > 0 && (
        <>
          <div className="section-title">
            <h2>Open near {locationLabel}</h2>
            <span className="count">{results.length}</span>
          </div>
          <ul className="grid list-reset">
            {results.map((r) => (
              <li key={r.id} style={{ display: "flex" }}>
                <Link
                  to={`/customer/restaurant/${r.id}`}
                  className={`shop ${toneClass(r.id)}`}
                  style={{ flex: 1 }}
                >
                  <div className="shop-front">
                    <div className="awning" aria-hidden="true" />
                    <div className="shop-sign">{r.name}</div>
                  </div>
                  <div className="shop-body">
                    <div className="shop-facts">
                      <span className="chip chip-open">
                        <Icon name="clock" size={14} stroke={2.6} /> Open now
                      </span>
                      <span className="chip">
                        <Icon name="pin" size={14} stroke={2.6} /> Delivers to {locationLabel}
                      </span>
                    </div>
                    <span className="go">See the menu</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
