import manifest from "../assets/manifest.json" with { type: "json" };

/** Seventeen spoken lesson types. Word reading is not one of them. */
export const LESSON_TYPES = manifest.lessons.types;
export const POOLS = manifest.lessons.pools;
export const SKILLS = manifest.skills;
export const RULES = manifest.lessons.rules;

export function typesForWorld(worldIndex) {
  const pool = POOLS[worldIndex] || POOLS[0];
  return pool.map((id) => LESSON_TYPES.find((lesson) => lesson.id === id)).filter(Boolean);
}

/**
 * Phase 2 asks a station question from this contract.
 * A miss returns a different question of the same skill, never the same prompt.
 */
export function nextQuestion(type, tier, previousText) {
  const spec = LESSON_TYPES.find((lesson) => lesson.id === type) || LESSON_TYPES[0];
  return {
    type: spec.id,
    skill: spec.skill,
    tier,
    say: spec.say,
    previousText: previousText || "",
    pending: true,
  };
}

export function recordAnswer(save, skill, firstTry) {
  const stats = save.stats[skill] || { firstTry: 0, attempts: 0 };
  stats.attempts += 1;
  if (firstTry) stats.firstTry += 1;
  save.stats[skill] = stats;
  return stats;
}
