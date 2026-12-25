/**
 * Marcus's questions. Papyr wrote them, each from one passage of his Meditations, numbered as in George Long's translation.
 * No native imports here: the book's web view uses this file too.
 */
export type Asked = { text: string; by: string };

/** Book, passage, question. */
const FROM: [number, number, string][] = [
  [5, 1, 'What did you get up for today?'],
  [2, 1, 'Who might try your patience today, and how do you want to meet them?'],
  [5, 20, 'What is standing in your way, and how could you make use of it?'],
  [8, 47, 'What is upsetting you, and how much of it is your own judgement?'],
  [7, 27, 'What do you have now that you would long for if it were gone?'],
  [4, 24, 'Which of the things you do each day aren’t necessary?'],
  [5, 16, 'Which thoughts have been colouring your days?'],
  [6, 48, 'Whose good qualities cheer you when you think of them?'],
  [4, 3, 'Where do you go when you need quiet, and could you find it in yourself?'],
  [10, 16, 'What kind of person do you talk about being, and how could you be it today?'],
  [7, 8, 'What about the future worries you, and what has carried you through before?'],
  [6, 6, 'Who has wronged you, and how will you avoid becoming like them?'],
  [2, 11, 'If you could leave life today, what would you do differently?'],
  [5, 9, 'Where did you fall short lately, and how will you come back to it?'],
  [12, 4, 'Whose opinion of you matters more to you than your own?'],
  [9, 5, 'What have you left undone that you knew was right?'],
  [6, 21, 'When did someone last show you that you were wrong?'],
  [8, 36, 'What is hard about this moment alone, leaving out the past and the future?'],
  [4, 49, 'What have you borne well that might have broken you?'],
  [7, 59, 'What good in you have you not dug for lately?'],
  [5, 6, 'What did you do for someone while hoping for something back?'],
  [4, 17, 'What are you putting off as if you had ten thousand years?'],
  [1, 17, 'Which people in your life are you grateful to have been given?'],
  [9, 40, 'What are you afraid of losing, and could you ask to be less afraid instead?'],
  [12, 17, 'What did you say or do lately that wasn’t quite true or right?'],
  [8, 50, 'Which small annoyance could you simply step around?'],
  [3, 4, 'How much of today did you spend thinking about what others are doing?'],
  [7, 69, 'If you lived today as your last, but calmly, what would it look like?'],
];

export const MEDITATIONS: Asked[] = FROM.map(([book, passage, text]) => ({ text, by: `Meditations, book ${book}, passage ${passage}` }));
