/**
 * LEVEL SYSTEM
 * XP required grows exponentially — higher levels need much more XP.
 * Formula: xpForLevel(n) = 500 * (1.35 ^ (n-1))
 * Level 1→2: 500 XP
 * Level 5→6: ~1600 XP
 * Level 10→11: ~6700 XP
 * Level 20→21: ~100k XP
 */

export function xpRequiredForLevel(level) {
  return Math.round(500 * Math.pow(1.35, level - 1));
}

/**
 * Stat growth slows as stats get higher AND as level gets higher (diminishing returns).
 * At level 1, fitness quest gives +3 STR. At level 10, same quest gives +1.
 * Stat cap = 100.
 */
export function calcStatGain(currentStat, level, baseGain = 3) {
  const levelPenalty = Math.max(1, Math.ceil(level / 5)); // every 5 levels, gain is divided
  const statPenalty = currentStat >= 80 ? 0.3 : currentStat >= 50 ? 0.6 : 1;
  const gain = Math.max(1, Math.floor((baseGain / levelPenalty) * statPenalty));
  return Math.min(gain, 100 - currentStat); // never exceed 100
}

/**
 * Which stat grows for which category
 */
export const CATEGORY_STAT_MAP = {
  fitness: "strength",
  mind: "knowledge",
  money: "wealth",
  calm: "calm",
  social: "charisma",
  skill: "knowledge",
  win: "discipline",
  lesson: "knowledge",
};

/**
 * Check if profile should level up, return updated profile data
 */
export function checkLevelUp(profile) {
  let { level = 1, xp = 0 } = profile;
  let levelsGained = 0;

  while (true) {
    const needed = xpRequiredForLevel(level);
    if (xp >= needed) {
      xp -= needed;
      level += 1;
      levelsGained += 1;
    } else {
      break;
    }
    if (levelsGained > 20) break; // safety
  }

  return {
    level,
    xp,
    xp_to_next: xpRequiredForLevel(level),
    levelsGained,
  };
}

/**
 * Scaled XP reward for quests based on level — higher level = more XP per quest
 * but also needs more XP per level, so it stays balanced
 */
export function scaleQuestXP(baseXP, level) {
  return Math.round(baseXP * (1 + (level - 1) * 0.05));
}

export const STAT_INFO = {
  strength: {
    label: "STRENGTH",
    emoji: "💪",
    color: "#ef4444",
    description: "Physical power. Grows when you complete fitness quests, workouts, and log exercise. High STR = your body is a weapon.",
    growsFrom: ["fitness quests", "workout logs", "body stat tracking"],
  },
  discipline: {
    label: "DISCIPLINE",
    emoji: "⚡",
    color: "#a855f7",
    description: "Willpower & consistency. Grows from daily streaks, logging wins, and never skipping. High DISC = unbreakable.",
    growsFrom: ["daily streaks", "logging wins", "completing all daily quests"],
  },
  charisma: {
    label: "CHARISMA",
    emoji: "🗣️",
    color: "#f59e0b",
    description: "Social power & confidence. Grows from social quests and logging interactions. High CHA = people notice you.",
    growsFrom: ["social quests", "confidence logs", "people interactions"],
  },
  wealth: {
    label: "WEALTH",
    emoji: "💰",
    color: "#22c55e",
    description: "Money intelligence. Grows when you save, earn, and log finances. High WLT = financial freedom incoming.",
    growsFrom: ["saving money", "logging income", "money quests"],
  },
  calm: {
    label: "CALM",
    emoji: "🧊",
    color: "#06b6d4",
    description: "Mental composure & peace. Grows from calm quests, meditation, and cold showers. High CLM = nothing shakes you.",
    growsFrom: ["calm quests", "meditation logs", "mood tracking"],
  },
  knowledge: {
    label: "KNOWLEDGE",
    emoji: "🧠",
    color: "#3b82f6",
    description: "Intelligence & skill. Grows from mind/skill quests and reading. High KNW = always the smartest in the room.",
    growsFrom: ["reading logs", "skill quests", "lesson journal entries"],
  },
};