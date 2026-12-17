/**
 * Enquête de satisfaction (émoticônes). Les réponses sont enregistrées dans les messages du site
 * (sujet « Satisfaction : … ») pour être traitées par l'équipe, plaintes comprises.
 */
export const MOODS = [
  { key: "LOVE", emoji: "😍", label: "Très satisfait" },
  { key: "GOOD", emoji: "🙂", label: "Satisfait" },
  { key: "NEUTRAL", emoji: "😐", label: "Moyen" },
  { key: "ANGRY", emoji: "😡", label: "Mécontent" },
] as const;
export type MoodKey = (typeof MOODS)[number]["key"];

export const SURVEY_PREFIX = "Satisfaction : ";

export const moodSubject = (k: MoodKey) => {
  const m = MOODS.find((x) => x.key === k)!;
  return `${SURVEY_PREFIX}${m.emoji} ${m.label}`;
};

/** Retrouve l'humeur à partir du sujet enregistré. */
export const moodOf = (subject: string) => MOODS.find((m) => subject === `${SURVEY_PREFIX}${m.emoji} ${m.label}`) ?? null;
