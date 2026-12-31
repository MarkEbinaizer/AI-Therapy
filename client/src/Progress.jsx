import { useEffect, useState } from "react";
import { API } from "./api.js";

const DAY = 86400000;

function MoodChart({ series }) {
  if (series.length === 0) {
    return <p>Log a few moods to see your chart.</p>;
  }

  const W = 460;
  const H = 170;
  const P = 30;
  const now = new Date();
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const start = end - 29 * DAY;

  const points = series.map((s) => {
    const t = new Date(`${s.day}T00:00:00Z`).getTime();
    const x = P + ((t - start) / (29 * DAY)) * (W - 2 * P);
    const y = H - P - ((s.avg - 1) / 9) * (H - 2 * P);
    return { x, y, day: s.day, avg: s.avg };
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Mood over the last 30 days">
      <line x1={P} y1={H - P} x2={W - P} y2={H - P} stroke="#bbb" />
      <line x1={P} y1={P} x2={P} y2={H - P} stroke="#bbb" />
      <text x="6" y={H - P + 4} fontSize="11" fill="#777">1</text>
      <text x="4" y={P + 4} fontSize="11" fill="#777">10</text>
      <text x={P} y={H - 6} fontSize="11" fill="#777">30 days ago</text>
      <text x={W - P} y={H - 6} fontSize="11" fill="#777" textAnchor="end">today</text>
      <polyline
        points={points.map((p) => `${p.x},${p.y}`).join(" ")}
        fill="none"
        stroke="#4a8f6d"
        strokeWidth="2"
      />
      {points.map((p) => (
        <circle key={p.day} cx={p.x} cy={p.y} r="3.5" fill="#4a8f6d">
          <title>{`${p.day}: ${p.avg.toFixed(1)}/10`}</title>
        </circle>
      ))}
    </svg>
  );
}

function scoreLabel(score) {
  if (score >= 75) return "Going strong";
  if (score >= 50) return "Steady progress";
  if (score >= 25) return "Getting started";
  return "Just beginning";
}

export default function Progress() {
  const token = localStorage.getItem("token");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [insight, setInsight] = useState("");
  const [insightError, setInsightError] = useState("");
  const [loadingInsight, setLoadingInsight] = useState(false);

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${API}/progress`, { headers });
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || "Could not load progress");
          return;
        }
        setData(json);
      } catch {
        setError("Server not reachable");
      }
    }
    load();
  }, []);

  async function getInsight() {
    setInsight("");
    setInsightError("");
    setLoadingInsight(true);
    try {
      const res = await fetch(`${API}/progress/insight`, {
        method: "POST",
        headers,
      });
      const json = await res.json();
      if (!res.ok) {
        setInsightError(json.error || "Could not get insight");
        return;
      }
      setInsight(json.insight);
    } catch {
      setInsightError("Server not reachable");
    } finally {
      setLoadingInsight(false);
    }
  }

  return (
    <div style={{ marginTop: 30 }}>
      <h2>Your progress</h2>
      {error && <p style={{ color: "red" }}>{error}</p>}

      {data && (
        <div>
          {data.score === null ? (
            <p>Log a mood, a journal entry or an exercise to get your first score.</p>
          ) : (
            <div>
              <div style={{ fontSize: 48, fontWeight: "bold" }}>
                {data.score}
                <span style={{ fontSize: 20, color: "#777" }}> / 100</span>
              </div>
              <div style={{ color: "#777" }}>{scoreLabel(data.score)} (last 14 days)</div>
            </div>
          )}

          <h3 style={{ marginTop: 20 }}>Mood, last 30 days</h3>
          <MoodChart series={data.series} />

          <ul>
            <li>Active days (last 14): {data.activeDays} / 14</li>
            <li>Mood entries: {data.moodEntries}</li>
            <li>Journal entries: {data.journalEntries}</li>
            <li>Exercises completed: {data.exercisesDone}</li>
            {data.avgRecent != null && data.avgPrev != null && (
              <li>
                Average mood this week: {data.avgRecent.toFixed(1)}, last week:{" "}
                {data.avgPrev.toFixed(1)}
              </li>
            )}
          </ul>

          <p style={{ color: "#777", fontSize: 14 }}>
            How the score works: 40 points for showing up (active days), 30 for
            your average mood, 15 for whether this week beat last week, and 15
            for how much exercises lift your mood. It's a simple guide for your
            own habits, not a medical measure.
          </p>

          <button onClick={getInsight} disabled={loadingInsight}>
            {loadingInsight ? "Thinking..." : "Get my weekly insight"}
          </button>
          {insightError && <p style={{ color: "red" }}>{insightError}</p>}
          {insight && (
            <div style={{ marginTop: 10, background: "#eef6ee", color: "#222", padding: 10 }}>
              {insight}
            </div>
          )}
        </div>
      )}
    </div>
  );
}