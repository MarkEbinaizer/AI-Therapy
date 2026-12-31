import express from "express";
import pool from "../db.js";
import requireAuth from "../middleware/requireAuth.js";
import { weeklyInsight } from "../ai.js";

const router = express.Router();
router.use(requireAuth);

function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

function computeScore({ activeDays, avg14, avgRecent, avgPrev, avgChange }) {
  if (activeDays === 0) return null;
  const consistency = (activeDays / 14) * 40;
  const level = avg14 == null ? 15 : ((avg14 - 1) / 9) * 30;
  const trendDelta =
    avgRecent != null && avgPrev != null
      ? clamp(avgRecent - avgPrev, -2, 2)
      : 0;
  const trend = 7.5 + (trendDelta / 2) * 7.5;
  const changeDelta = avgChange == null ? 0 : clamp(avgChange, -2, 2);
  const practice = 7.5 + (changeDelta / 2) * 7.5;
  return Math.round(clamp(consistency + level + trend + practice, 0, 100));
}

async function gatherStats(userId) {
  const [daily, mood, ex, journal, active] = await Promise.all([
    pool.query(
      `SELECT to_char(created_at, 'YYYY-MM-DD') AS day, AVG(score)::float AS avg
       FROM moods
       WHERE user_id = $1 AND created_at > NOW() - INTERVAL '30 days'
       GROUP BY day ORDER BY day`,
      [userId]
    ),
    pool.query(
      `SELECT
         (AVG(score) FILTER (WHERE created_at > NOW() - INTERVAL '14 days'))::float AS avg14,
         (AVG(score) FILTER (WHERE created_at > NOW() - INTERVAL '7 days'))::float AS avg_recent,
         (AVG(score) FILTER (WHERE created_at <= NOW() - INTERVAL '7 days'
                               AND created_at > NOW() - INTERVAL '14 days'))::float AS avg_prev,
         COUNT(*)::int AS total
       FROM moods WHERE user_id = $1`,
      [userId]
    ),
    pool.query(
      `SELECT
         COUNT(*)::int AS total,
         (AVG(feeling_after - feeling_before) FILTER (
           WHERE feeling_before IS NOT NULL AND feeling_after IS NOT NULL
             AND created_at > NOW() - INTERVAL '14 days'))::float AS avg_change
       FROM exercise_completions WHERE user_id = $1`,
      [userId]
    ),
    pool.query(
      "SELECT COUNT(*)::int AS total FROM thought_records WHERE user_id = $1",
      [userId]
    ),
    pool.query(
      `SELECT COUNT(DISTINCT day)::int AS active_days FROM (
         SELECT created_at::date AS day FROM moods
           WHERE user_id = $1 AND created_at > NOW() - INTERVAL '14 days'
         UNION ALL
         SELECT created_at::date FROM thought_records
           WHERE user_id = $1 AND created_at > NOW() - INTERVAL '14 days'
         UNION ALL
         SELECT created_at::date FROM exercise_completions
           WHERE user_id = $1 AND created_at > NOW() - INTERVAL '14 days'
       ) t`,
      [userId]
    ),
  ]);

  const m = mood.rows[0];
  return {
    series: daily.rows,
    activeDays: active.rows[0].active_days,
    avg14: m.avg14,
    avgRecent: m.avg_recent,
    avgPrev: m.avg_prev,
    avgChange: ex.rows[0].avg_change,
    moodEntries: m.total,
    journalEntries: journal.rows[0].total,
    exercisesDone: ex.rows[0].total,
  };
}

router.get("/", async (req, res) => {
  try {
    const stats = await gatherStats(req.userId);
    res.json({ ...stats, score: computeScore(stats) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

router.post("/insight", async (req, res) => {
  try {
    const stats = await gatherStats(req.userId);
    const insight = await weeklyInsight({
      score: computeScore(stats),
      activeDaysOutOf14: stats.activeDays,
      averageMoodLast14Days: stats.avg14,
      averageMoodThisWeek: stats.avgRecent,
      averageMoodLastWeek: stats.avgPrev,
      averageMoodChangeFromExercises: stats.avgChange,
      totalMoodEntries: stats.moodEntries,
      totalJournalEntries: stats.journalEntries,
      totalExercisesDone: stats.exercisesDone,
    });
    if (!insight) {
      return res.status(503).json({ error: "Insight isn't available right now" });
    }
    res.json({ insight });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

export default router;