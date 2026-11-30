import { useEffect, useState } from "react";

const API = "http://localhost:5000/api";

export default function Help() {
  const token = localStorage.getItem("token");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${API}/help`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || "Could not load this section");
          return;
        }
        setData(json);
      } catch {
        setError("Server not reachable");
      }
    }
    load();
  }, []);

  return (
    <div style={{ marginTop: 40 }}>
      <h2>Find professional help</h2>
      <p>
        Talking to a trained person can help, whether things feel heavy or you
        just want some support. These services are in India.
      </p>
      <p style={{ color: "#777", fontSize: 14 }}>
        This app isn't a substitute for professional care. In an emergency, call{" "}
        <a href="tel:112">112</a>.
      </p>

      {error && <p style={{ color: "red" }}>{error}</p>}

      {data && (
        <div>
          {data.services.map((s) => (
            <div
              key={s.id}
              style={{ borderBottom: "1px solid #ddd", padding: "12px 0" }}
            >
              <b>{s.name}</b>{" "}
              <span style={{ color: "#777" }}>· {s.cost}</span>
              <div style={{ color: "#777", fontSize: 14 }}>{s.runBy}</div>
              <div style={{ marginTop: 4 }}>{s.what}</div>
              <div style={{ marginTop: 4, fontSize: 14 }}>
                <b>Hours:</b> {s.hours}
              </div>
              <div style={{ marginTop: 4 }}>
                {s.phones.map((p) => (
                  <a
                    key={p.tel}
                    href={`tel:${p.tel}`}
                    style={{ marginRight: 12 }}
                  >
                    Call {p.label}
                  </a>
                ))}
                {s.email && (
                  <a href={`mailto:${s.email}`} style={{ marginRight: 12 }}>
                    {s.email}
                  </a>
                )}
                {s.website && s.website.startsWith("https://") && (
                  <a href={s.website} target="_blank" rel="noreferrer">
                    Website
                  </a>
                )}
              </div>
            </div>
          ))}

          <h3 style={{ marginTop: 24 }}>Finding a therapist</h3>
          <ul>
            {data.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>

          <p style={{ color: "#777", fontSize: 13 }}>
            Details last checked {data.lastChecked}. Numbers and hours can
            change, so confirm on the service's own website.
          </p>
        </div>
      )}
    </div>
  );
}