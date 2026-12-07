import { Router } from 'express';
import mongoose from 'mongoose';
import { ROLE } from '../constants.js';
import { User } from '../models/User.js';
import { ApplicationLog } from '../models/ApplicationLog.js';
import { ResumeSettings } from '../models/ResumeSettings.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole(ROLE.ADMIN));

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const MAX_RANGE_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PINS = 50;

const toPositiveInt = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

// 'YYYY-MM-DD' -> UTC midnight of that date, or null when it isn't a real date.
function parseDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

function isValidTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// Per-user application counts per day in [from, to] (calendar dates in `tz`), keyed by
// user id. Days with no applications are left out.
async function applicationDays(ids, { from, to, fromDate, toDate, tz }) {
  // Every time zone is within ±14h of UTC, so a day of padding on each side covers the
  // range; the exact cut is made on the local date string after grouping.
  const counts = await ApplicationLog.aggregate([
    {
      $match: {
        user: { $in: ids },
        createdAt: { $gte: new Date(fromDate - DAY_MS), $lt: new Date(+toDate + 2 * DAY_MS) },
      },
    },
    {
      $group: {
        _id: {
          user: '$user',
          date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: tz } },
        },
        count: { $sum: 1 },
      },
    },
    { $match: { '_id.date': { $gte: from, $lte: to } } },
    { $sort: { '_id.date': 1 } },
  ]);
  const days = new Map(ids.map((id) => [id.toString(), []]));
  for (const { _id, count } of counts) {
    days.get(_id.user.toString())?.push({ date: _id.date, count });
  }
  return days;
}

// The admin's pinned users that still exist and are regular users, in pin order. Pins that
// no longer qualify (deleted user, role change) are dropped from the admin's list.
async function pinnedUsers(admin) {
  const pins = admin.analyticsPins ?? [];
  if (pins.length === 0) return [];
  const found = await User.find({ _id: { $in: pins }, role: ROLE.USER }).lean();
  const byId = new Map(found.map((u) => [u._id.toString(), u]));
  const ordered = pins.map((id) => byId.get(id.toString())).filter(Boolean);
  const stale = pins.filter((id) => !byId.has(id.toString()));
  if (stale.length > 0) {
    await User.updateOne({ _id: admin._id }, { $pull: { analyticsPins: { $in: stale } } });
  }
  return ordered;
}

// GET /api/analytics/applications?from=YYYY-MM-DD&to=YYYY-MM-DD&tz=Area/City&page=1&limit=10
// One entry per regular user, with their resume color theme and their applications per day
// in [from, to] (inclusive, as calendar dates in `tz`). Days with no applications are left
// out of `days`. The admin's pinned users come back in `pinned` (all of them, in pin order);
// `users` pages through everyone else, by name.
router.get('/applications', async (req, res) => {
  const { from, to } = req.query;
  const fromDate = parseDate(from);
  const toDate = parseDate(to);
  const tz = typeof req.query.tz === 'string' && isValidTimeZone(req.query.tz) ? req.query.tz : 'UTC';

  if (!fromDate || !toDate) {
    return res.status(400).json({ message: 'from and to must be dates (YYYY-MM-DD)' });
  }
  if (fromDate > toDate) {
    return res.status(400).json({ message: 'The start date must be on or before the end date' });
  }
  if ((toDate - fromDate) / DAY_MS + 1 > MAX_RANGE_DAYS) {
    return res.status(400).json({ message: `The range can be at most ${MAX_RANGE_DAYS} days` });
  }

  const pinned = await pinnedUsers(req.user);
  const userFilter = { role: ROLE.USER, _id: { $nin: pinned.map((u) => u._id) } };
  const limit = Math.min(toPositiveInt(req.query.limit, DEFAULT_LIMIT), MAX_LIMIT);
  const total = await User.countDocuments(userFilter);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(toPositiveInt(req.query.page, 1), totalPages);

  const users = await User.find(userFilter)
    .sort({ name: 1, _id: 1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();
  const ids = [...pinned, ...users].map((u) => u._id);

  const [days, settings] = await Promise.all([
    applicationDays(ids, { from, to, fromDate, toDate, tz }),
    ResumeSettings.find({ user: { $in: ids } }, { user: 1, theme: 1 }).lean(),
  ]);
  const themes = new Map(settings.map((s) => [s.user.toString(), s.theme]));

  const entry = (u) => {
    const id = u._id.toString();
    const userDays = days.get(id);
    return {
      id,
      name: u.name,
      email: u.email,
      theme: themes.get(id) ?? null, // null: never customized; the client uses the default
      total: userDays.reduce((sum, d) => sum + d.count, 0),
      days: userDays,
    };
  };

  res.json({
    from,
    to,
    pinned: pinned.map(entry),
    users: users.map(entry),
    page,
    limit,
    total,
    totalPages,
  });
});

// PUT /api/analytics/pins/:userId — pin a regular user to the top of the analytics page.
router.put('/pins/:userId', async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) return res.status(404).json({ message: 'User not found' });
  if (!(await User.exists({ _id: userId, role: ROLE.USER }))) {
    return res.status(404).json({ message: 'User not found' });
  }

  // Adds only while under the cap; an already-pinned user is left where it is.
  const result = await User.updateOne(
    { _id: req.user._id, [`analyticsPins.${MAX_PINS - 1}`]: { $exists: false } },
    { $addToSet: { analyticsPins: userId } },
  );
  if (result.matchedCount === 0) {
    return res.status(400).json({ message: `You can pin at most ${MAX_PINS} users` });
  }
  res.status(204).end();
});

// DELETE /api/analytics/pins/:userId — unpin a user. Unpinning a user who isn't pinned is a no-op.
router.delete('/pins/:userId', async (req, res) => {
  const { userId } = req.params;
  if (mongoose.isValidObjectId(userId)) {
    await User.updateOne({ _id: req.user._id }, { $pull: { analyticsPins: userId } });
  }
  res.status(204).end();
});

export default router;
