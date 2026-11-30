import express from "express";
import requireAuth from "../middleware/requireAuth.js";
import { services, tips, lastChecked } from "../data/help.js";

const router = express.Router();
router.use(requireAuth);

router.get("/", (req, res) => {
  res.json({ lastChecked, services, tips });
});

export default router;