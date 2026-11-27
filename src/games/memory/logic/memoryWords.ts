export enum WordForms {
  POINTS = 'POINTS',
  STEPS = 'STEPS',
}

/**
 * Правила склонения слова
 */
interface DeclensionRules {
  /** Форма для 1 (например: "1 балл") */
  singular: string;
  /** Форма для 2-4 (например: "2 балла") */
  dual: string;
  /** Форма для 5+ (например: "5 баллов") */
  plural: string;
}

const DECLENSION_RULES: Record<WordForms, DeclensionRules> = {
  [WordForms.POINTS]: {
    singular: 'бал',
    dual: 'бала',
    plural: 'балаў',
  },
  [WordForms.STEPS]: {
    singular: 'крок',
    dual: 'кроку',
    plural: 'крокаў',
  },
};

function getWordWithForm(count: number, rules: DeclensionRules) {
  const lastDigit = count % 10;
  const lastTwoDigits = count % 100;

  // Стандартные правила
  if (lastTwoDigits >= 11 && lastTwoDigits <= 19) {
    return `${count} ${rules.plural}`;
  }

  switch (lastDigit) {
    case 1:
      return `${count} ${rules.singular}`;
    case 2:
    case 3:
    case 4:
      return `${count} ${rules.dual}`;
    default:
      return `${count} ${rules.plural}`;
  }
}

function declineWord(count: number, wordForm: WordForms): string {
  return getWordWithForm(count, DECLENSION_RULES[wordForm]);
}

export function getPointsWord(count: number): string {
  return declineWord(count, WordForms.POINTS);
}

export function getStepsWord(count: number): string {
  return declineWord(count, WordForms.STEPS);
}
