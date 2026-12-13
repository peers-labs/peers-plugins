// peers.vocab — spaced-repetition scheduler (SM-2 lite), framework-agnostic.
//
// Pure functions with an injectable clock so the backend and tests share one
// source of truth. The independent backend process wraps these in an HTTP
// surface (see server.mjs); the host never computes scheduling itself.

export const MIN_EASE = 1.3;
export const DEFAULT_EASE = 2.5;
export const LEARNING_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Grade semantics:
 *   0 again  — reset repetitions, relearn soon
 *   1 hard   — small interval growth, ease down
 *   2 good   — standard SM-2 growth
 *   3 easy   — larger growth, ease up
 */
export function schedule(card, grade, now = Date.now()) {
  if (!Number.isInteger(grade) || grade < 0 || grade > 3) {
    throw new Error(`invalid grade ${grade}; expected 0..3`);
  }
  const next = { ...card };

  if (grade === 0) {
    next.repetitions = 0;
    next.intervalMs = LEARNING_INTERVAL_MS;
    next.ease = Math.max(MIN_EASE, (card.ease ?? DEFAULT_EASE) - 0.2);
    next.dueAt = now + next.intervalMs;
    return next;
  }

  let ease = card.ease ?? DEFAULT_EASE;
  if (grade === 1) ease = Math.max(MIN_EASE, ease - 0.15);
  if (grade === 3) ease = Math.min(3.0, ease + 0.15);
  next.ease = ease;

  const repetitions = (card.repetitions ?? 0) + 1;
  next.repetitions = repetitions;

  if (repetitions === 1) {
    next.intervalMs = DAY_MS;
  } else if (repetitions === 2) {
    next.intervalMs = 3 * DAY_MS;
  } else {
    const previousDays = Math.max(1, (card.intervalMs ?? DAY_MS) / DAY_MS);
    const multiplier = grade === 1 ? 1.2 : grade === 3 ? ease * 1.3 : ease;
    next.intervalMs = Math.round(previousDays * multiplier * DAY_MS);
  }

  next.dueAt = now + next.intervalMs;
  next.lastReviewedAt = now;
  return next;
}

/** Cards due at or before `now`, earliest first. */
export function dueCards(cards, now = Date.now()) {
  return cards
    .filter((card) => typeof card.dueAt === 'number' && card.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt);
}

/** Build a fresh card for a word. */
export function newCard(id, word, now = Date.now()) {
  return {
    id,
    word,
    ease: DEFAULT_EASE,
    repetitions: 0,
    intervalMs: 0,
    dueAt: now,
    lastReviewedAt: null,
  };
}
