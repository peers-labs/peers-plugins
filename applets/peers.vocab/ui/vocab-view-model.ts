// peers.vocab UI runtime — thin view model over the local SRS backend.
// The Lynx/lynx-web page renders these snapshots; scheduling is owned by the
// independent backend process (backend/srs.mjs), never recomputed in the UI.

export interface VocabCardView {
  id: string;
  word: string;
  dueAt: number;
  repetitions: number;
  ease: number;
}

export function gradeLabel(grade: number): string {
  switch (grade) {
    case 0:
      return 'again';
    case 1:
      return 'hard';
    case 2:
      return 'good';
    case 3:
      return 'easy';
    default:
      return 'unknown';
  }
}

export function nextReviewHint(card: VocabCardView, now: number): string {
  const ms = card.dueAt - now;
  if (ms <= 0) return 'due now';
  const hours = Math.round(ms / 3_600_000);
  if (hours < 24) return `in ${hours}h`;
  return `in ${Math.round(hours / 24)}d`;
}
