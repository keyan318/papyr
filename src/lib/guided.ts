/**
 * Guided journals: books that come with questions already printed on their pages.
 *
 * Only the annual review is its author's own text. Every other book was written for Papyr from ideas its
 * author has shared in books, podcasts and videos, so it is credited as "Inspired by", never "by".
 * No native imports here: the book's web view uses this file too.
 */
import { MEDITATIONS } from './meditations';
import { questionNodes, type Book, type DocNode } from './model';
import { templateById } from './templates';

export { questionNodes };

export const TOPICS = ['Reflection', 'Health', 'Wealth', 'Relationships', 'Mental health', 'Purpose'] as const;
export type Topic = (typeof TOPICS)[number];

type Section = {
  title: string;
  /** Each inner list is one page of questions. An empty list is an open page. */
  pages: string[][];
};

export type Guide = {
  id: string;
  /** `{year}` becomes the year being looked back on. */
  title: string;
  /** Empty for a template, which is nobody's ideas in particular. */
  author: string;
  /** Set up for one purpose, not built on someone's ideas; see templates.ts. */
  template?: true;
  /** True only when the questions are the author's own words. */
  original?: boolean;
  topic: Topic | 'Learning';
  about: string;
  /** Where the ideas come from. */
  source: string;
  sections: Section[];
  /** Questions that make sense alone, for when the printed ones run out. */
  more: string[];
};

export const GUIDES: Guide[] = [
  {
    id: 'annual-review',
    title: '{year} Annual Review',
    author: 'Chris Williamson',
    original: true,
    topic: 'Reflection',
    about: 'Look back over the whole year, collect its best memories, then plan the next one. Set aside a few unhurried hours, or do a section a day.',
    source: 'The Modern Wisdom Annual Review by Chris Williamson, host of the Modern Wisdom podcast.',
    sections: [
      {
        title: 'Review',
        pages: [
          ['How has this year gone?'],
          ['What went well?', 'What went badly?', 'Why?'],
          ['What lessons did I learn?', 'What habit or system accounted for most of my success?'],
          ['What are the most valuable ways I spend my time?', 'How can I find more time for this?'],
          ['What brought me the most happiness?', 'How can I help these activities to happen more often?'],
          ['Who are the people that had the greatest impact on me?', 'How can I see and collaborate with them more?'],
          ['What did I expect to complete, but didn’t?', 'Is this still an important goal of mine? If so, how can I make future follow-through more likely?'],
          ['What are the least valuable ways I am spending my time?', 'How can I prevent myself from continuing to spend time in this way?'],
          ['How have my goals or priorities shifted over the last few months?', 'Is there anything I am still doing that is no longer in alignment? Why?'],
        ],
      },
      {
        title: 'Memories',
        pages: [
          ['Best Surprise:', 'Best Meal:'],
          ['Coolest New Experience:', 'Favourite Weekend:'],
          ['Favourite First Meeting:', 'Favourite New City:'],
          ['Favourite New Emotion:', 'Favourite New Walk:'],
          ['Favourite New Friend:', 'Favourite Tour:'],
          ['Favourite Day:', 'Most Intense Week:'],
          ['Best Sex:', 'Favourite Artist:'],
          ['Favourite Song:', 'Favourite Quote:'],
        ],
      },
      {
        title: 'Plan',
        pages: [
          ['What would I do this year if I wanted to make 85 year old me miserable?', 'What would 85 year old me wish I did more of?'],
          ['What are the things I do to make my day go great?', 'What things make my days go terribly?'],
          ['What do I think is productive that isn’t?', 'What is productive that I don’t realise?'],
          ['What do I want to do less of with my time?', 'What do I want to do more of with my time?'],
          ['What does an ideal normal day look like? Write it out.'],
          ['What conversations do I need to have?', 'What are the habits I’m committing to starting and stopping?'],
        ],
      },
      {
        title: 'Final thoughts',
        pages: [
          ['What would have had to have happened by the end of next year for me to look back on the year and consider it a success?'],
          ['Who do I need to become for next year’s chapter of my life story to turn out the way I would write it?'],
          ['Knowing what I know now, what advice would I give to myself 12 months ago? (pssst - you probably still need to hear this now)'],
        ],
      },
      { title: 'Miscellaneous notes & reflections', pages: [[]] },
    ],
    // Papyr's own, so they are never shown under the author's name.
    more: [],
  },
  {
    id: 'four-corners',
    title: 'Reinvention',
    author: 'Daniel Barada',
    topic: 'Reflection',
    about: 'Picture a different life across health, wealth, love and self, decide who lives it, then clear the way for that person.',
    source: 'Ideas from Daniel Barada’s videos on reinventing yourself: a North Star, a new identity, better inputs, fewer distractions, stronger habits.',
    sections: [
      {
        title: 'Where you stand',
        pages: [
          ['How is your health, honestly?', 'How is your money, and the work that brings it in?'],
          ['How is love: partner, family, friends?', 'How are you with yourself when nobody else is around?'],
          ['Which of the four is holding the other three back?'],
        ],
      },
      {
        title: 'North Star',
        pages: [
          ['It is one year from now and your life is hard to recognise. Describe an ordinary morning in it.'],
          ['What does health look like there?', 'What does wealth look like there?'],
          ['What does love look like there?', 'What does your relationship with yourself look like there?'],
        ],
      },
      {
        title: 'The new you',
        pages: [
          ['What does that person believe about themselves that you don’t yet?', 'What would they never put up with?'],
          ['Which old story about yourself has to end here?', 'Where will you act as them first, this week?'],
        ],
      },
      {
        title: 'Clearing the way',
        pages: [
          ['What do you watch, read and listen to most? What is it turning you into?', 'What will you let in instead?'],
          ['Which distraction costs you the most, and how will you put it out of reach?'],
          ['Which three habits would carry most of the change?', 'What time and place does each one belong to?'],
        ],
      },
    ],
    more: [
      'Do your current habits still serve the person you’re becoming?',
      'What did you take in today that you’d be better off without?',
      'What did the new you do today that the old you wouldn’t have?',
      'Health, wealth, love, self: which one did you neglect this week?',
      'What are you clear about but still not acting on?',
      'What would a day with no phone in it make room for?',
    ],
  },
  {
    id: 'own-the-day',
    title: 'Own the Day',
    author: 'Jocko Willink',
    topic: 'Health',
    about: 'Build a body and a day you can rely on. Take responsibility for all of it, find the good in what went wrong, and keep the discipline small enough to repeat.',
    source: 'Ideas from Extreme Ownership, Discipline Equals Freedom and the Jocko Podcast.',
    sections: [
      {
        title: 'Take ownership',
        pages: [
          ['What about your health have you been blaming on time, work or other people?', 'What part of it is yours to fix?'],
          ['If you were responsible for a team in your current shape, what would you change first?'],
        ],
      },
      {
        title: 'Discipline',
        pages: [
          ['When do you wake up, and when do you mean to?', 'What does the first hour look like on a day you’re proud of?'],
          ['Which training will you do even on a bad day? Write the smallest version that still counts.'],
          ['What do you eat or drink when your guard is down?', 'What would make the better choice the easy one?'],
          ['What freedom would a year of this discipline buy you?'],
        ],
      },
      {
        title: 'Good',
        pages: [
          ['What setback is in front of you right now?', 'What does it give you a chance to do?'],
          ['When did something going wrong leave you stronger than before?'],
        ],
      },
      {
        title: 'Step back',
        pages: [
          ['List everything pressing on you at the moment.', 'Which one matters most? What is the first move?'],
          ['Where are your emotions making the decisions?', 'What would you see if you took one step back?'],
        ],
      },
      {
        title: 'End of the week',
        pages: [['What did you plan, and what actually happened?', 'Why was there a difference?', 'What will you do differently next week?']],
      },
    ],
    more: [
      'What did you do today that you didn’t feel like doing?',
      'What went wrong today, and what is good about it?',
      'Which excuse did you use this week? Answer it.',
      'What is the one priority for tomorrow?',
      'What have you let slide that used to be your standard?',
      'What problem are you waiting for someone else to solve?',
      'How did you sleep, train and eat today? What does that explain?',
    ],
  },
  {
    id: 'daily-experiment',
    title: 'The Daily Experiment',
    author: 'Dr. Andrew Huberman',
    topic: 'Health',
    about: 'Treat your days as a study with one subject: you. Look at your light, sleep, focus and stress, change one thing at a time, and write down what happens. It’s a journal, not medical advice.',
    source: 'Ideas from the Huberman Lab podcast and newsletter, and from Protocols: An Operating Manual for the Human Body.',
    sections: [
      {
        title: 'Baseline',
        pages: [
          ['Describe an ordinary day, hour by hour, from waking to sleep.'],
          ['When in the day are you sharpest?', 'When do you fade, and what do you usually reach for?'],
        ],
      },
      {
        title: 'Light and sleep',
        pages: [
          ['How soon after waking do you get outside into daylight?', 'What would make that easier tomorrow?'],
          ['What time do you go to bed and get up? How much does it shift at weekends?', 'What are the last two hours before bed like: light, screens, food, temperature?'],
          ['When is your last caffeine of the day?', 'What do you notice on nights after you stop earlier?'],
        ],
      },
      {
        title: 'Focus',
        pages: [
          ['What deserves one block of undivided attention each day?', 'Where, when and with what out of reach?'],
          ['What does the restless feeling at the start of hard work feel like for you?', 'What happens if you stay with it?'],
        ],
      },
      {
        title: 'Drive',
        pages: [
          ['Which pleasures come to you with no effort at all?', 'How do you feel an hour afterwards?'],
          ['Which effort have you learned to enjoy for its own sake?', 'Where could you reward the trying instead of the result?'],
        ],
      },
      {
        title: 'Stress and calm',
        pages: [
          ['Where in your body does stress show up first?', 'Try two breaths in through the nose, then one long breath out. What changed?'],
          ['What gives you deep rest while you’re awake?', 'Who or what are you grateful for? Tell the story of one moment.'],
        ],
      },
      {
        title: 'The experiment',
        pages: [['What one thing will you change for the next two weeks?', 'What do you expect to happen, and how will you know?'], ['Two weeks on: what happened?', 'Keep it, adjust it or drop it?']],
      },
    ],
    more: [
      'How did you sleep, and what might explain it?',
      'How much daylight did you get today?',
      'When were you most focused today, and what came just before?',
      'What did you do today that was hard and good for you?',
      'What calmed you down today, and how quickly?',
      'What did your body tell you today that you ignored?',
      'What are you testing on yourself this week?',
    ],
  },
  {
    id: 'proof',
    title: 'A Stack of Proof',
    author: 'Alex Hormozi',
    topic: 'Wealth',
    about: 'Confidence comes from evidence. Gather yours, find the one thing holding your income back, and do enough of the work that results stop being a surprise.',
    source: 'Ideas from $100M Offers, $100M Leads and The Game podcast.',
    sections: [
      {
        title: 'The evidence',
        pages: [
          ['Who do you say you are?', 'What have you done that proves it?'],
          ['Where is your proof thin?', 'What could you do a hundred times to change that?'],
        ],
      },
      {
        title: 'The work',
        pages: [
          ['What do you know brings in money, that you aren’t doing enough of?', 'How much of it did you really do last week? Count it.'],
          ['Which boring task would change everything if you did it daily for six months?'],
        ],
      },
      {
        title: 'What you offer',
        pages: [
          ['Who do you help, and what do they dream of?', 'Why might they doubt you can deliver it?'],
          ['How could they get the result sooner?', 'How could it ask less effort of them?'],
        ],
      },
      {
        title: 'The one constraint',
        pages: [
          ['If your income had to double, what would break or run out first?', 'What would it take to fix only that?'],
          ['What are you willing to give up for this, and for how long?', 'What are you not willing to give up?'],
        ],
      },
      {
        title: 'Aged 85',
        pages: [['You wake up at 85, then get to be your present age again for one day. What do you notice?', 'Which of today’s worries does that older you not care about at all?']],
      },
    ],
    more: [
      'What did you add to your stack of proof today?',
      'What number would tell you the truth about this week?',
      'What are you calling a strategy problem that is really an effort problem?',
      'Which opportunity do you need to turn down to finish what you started?',
      'Whose opinion is costing you money?',
      'What did you learn this month that you haven’t used yet?',
    ],
  },
  {
    id: 'like-play',
    title: 'Work Like Play',
    author: 'Naval Ravikant',
    topic: 'Wealth',
    about: 'Find what you know that can’t be taught, put leverage behind it, and choose the few big decisions with care.',
    source: 'Ideas from The Almanack of Naval Ravikant, compiled by Eric Jorgenson, and the Naval podcast.',
    sections: [
      {
        title: 'What only you know',
        pages: [
          ['What feels like play to you but looks like work to others?', 'What did you pick up as a child or teenager without being taught?'],
          ['What do friends come to you for?', 'What would you keep learning about if nobody ever paid or praised you for it?'],
        ],
      },
      {
        title: 'Leverage',
        pages: [
          ['What do you earn only while you’re working?', 'What could you make once that keeps working while you sleep?'],
          ['Code, media, money, people: which kind of leverage is closest to hand?', 'What small thing could you publish or build this month?'],
        ],
      },
      {
        title: 'Judgement',
        pages: [
          ['Which decision of yours has paid off for longest?', 'What did you see that others missed?'],
          ['Where should you put your own name on the line?'],
        ],
      },
      {
        title: 'The long game',
        pages: [
          ['Who would you happily work with for the next ten years?', 'Who are you dealing with now that you wouldn’t?'],
          ['Where you live, who you’re with, what you do: which of the three deserves more thought?'],
          ['How much would be enough? What would you do the morning after?'],
        ],
      },
    ],
    more: [
      'What is an hour of your time worth? What did you do this week for less?',
      'What are you curious about right now, for no good reason?',
      'Which status game could you simply stop playing?',
      'What small effort of yours is quietly compounding?',
      'If you can’t decide, what does that tell you?',
      'What would you work on if the results took ten years?',
    ],
  },
  {
    id: 'five-buckets',
    title: 'Five Buckets',
    author: 'Steven Bartlett',
    topic: 'Wealth',
    about: 'A diary for your working life. See how full your five buckets are, fill them in the right order, and spend your time as if you can count it.',
    source: 'Ideas from The Diary of a CEO: The 33 Laws of Business and Life, and The Diary of a CEO podcast.',
    sections: [
      {
        title: 'The buckets',
        pages: [
          ['Knowledge: what do you understand well?', 'Skills: what can you actually do with it?'],
          ['Network: who would pick up if you called?', 'Resources: what do you have to work with?', 'Reputation: what do people say when you’ve left the room?'],
          ['If you lost your network, resources and reputation tomorrow, what could you rebuild from?', 'Which bucket have you tried to fill too early?'],
        ],
      },
      {
        title: 'Discipline',
        pages: [
          ['Why does your biggest goal matter to you, really?', 'What do you enjoy about chasing it?'],
          ['What does chasing it cost you?', 'How could you raise the first two, or lower the third?'],
        ],
      },
      {
        title: 'Small things',
        pages: [['Which small detail in your work does everyone else ignore?', 'What would be 1% better by Friday if you cared about it?']],
      },
      {
        title: 'Stay or go',
        pages: [
          ['What are you thinking of quitting?', 'Is it hard, or is it simply bad?'],
          ['If it’s hard, is the reward still worth it?', 'If it’s bad, could you make it good? What would that take?'],
        ],
      },
      {
        title: 'Dear diary',
        pages: [['What did you want at 18?', 'Which of those wants were really yours?'], ['What would you never say out loud in a meeting? Say it here.']],
      },
    ],
    more: [
      'Which bucket did today fill?',
      'What did you spend your hours on today, as if each were a chip you can’t win back?',
      'What uncomfortable conversation are you putting off?',
      'What did you fail at this week, and what did it teach you?',
      'What do you believe that you’ve never checked?',
      'Which pressure in your life is a privilege?',
    ],
  },
  {
    id: 'reading-people',
    title: 'Reading People',
    author: 'Robert Greene',
    topic: 'Relationships',
    about: 'Understand the people around you by starting with yourself: your moods, your envy, your hidden side, and how well you really listen.',
    source: 'Ideas from The Laws of Human Nature.',
    sections: [
      {
        title: 'Your own weather',
        pages: [
          ['When did you last react more strongly than the moment deserved?', 'What older feeling was underneath it?'],
          ['What kind of person gets under your skin?', 'What might you share with them?'],
        ],
      },
      {
        title: 'Seeing others',
        pages: [
          ['Choose someone close to you. What is their day like from the inside?', 'What do they need that they’ve never asked you for?'],
          ['Whose words and actions don’t match? Which do you believe?', 'What pattern do they keep repeating?'],
          ['In your last real conversation, what did you learn about the other person?'],
        ],
      },
      {
        title: 'Envy',
        pages: [
          ['Who do you envy, and for what exactly?', 'What does it say about what you want?'],
          ['Whose good news could you be gladder about?'],
        ],
      },
      {
        title: 'The hidden side',
        pages: [
          ['Which part of yourself do you work hardest to hide?', 'When does it slip out anyway?'],
          ['What strength is locked up in it? How could you use it well?'],
        ],
      },
      {
        title: 'The people you keep',
        pages: [['Who brings out your best, and who your worst?', 'Which relationship will you tend to this month, and how?']],
      },
    ],
    more: [
      'Who did you misjudge, and what did you miss?',
      'What did someone tell you today without saying it?',
      'Who deserves a thank you you’ve never given?',
      'What do you do to be liked that you don’t like?',
      'Which argument do you keep having? What is it really about?',
      'Who have you stopped being curious about?',
      'What would someone who loves you say you don’t see?',
    ],
  },
  {
    id: 'past-present-future',
    title: 'Past, Present, Future',
    author: 'Jordan Peterson',
    topic: 'Mental health',
    about: 'Write your own story in order: what shaped you, who you are now, and the future you would aim at. Go gently with the past. Skip anything that feels too heavy to open alone, and take it to someone you trust.',
    source: 'Ideas from 12 Rules for Life, Beyond Order and the shape of the Self Authoring programme. The questions are not taken from it.',
    sections: [
      {
        title: 'Past',
        pages: [
          ['Divide your life so far into chapters. What would you call each one?'],
          ['Which event still comes back to you?', 'What happened, as plainly as you can tell it?'],
          ['What did it teach you, true or false, about the world?', 'What do you understand now that you couldn’t then?'],
          ['Which good moment made you who you are?'],
        ],
      },
      {
        title: 'Present',
        pages: [
          ['Which of your faults costs you the most?', 'When did it last do so? What could you have done instead?'],
          ['Which of your virtues do you undervalue?', 'Where could you put it to better use?'],
          ['If you were someone you were responsible for looking after, what would you do for them this week?'],
          ['What do you keep saying that you don’t quite believe?'],
        ],
      },
      {
        title: 'Future',
        pages: [
          ['Three to five years from now, life is good. Describe your work, your home, your people, your evenings.'],
          ['If your worst habits won instead, where would you be?'],
          ['What single aim would make the good version likelier?', 'Who else would be better off if you reached it?'],
          ['What small thing is within your power to put in order today?'],
        ],
      },
    ],
    more: [
      'How are you better than you were yesterday? Leave everyone else out of it.',
      'What have you been avoiding that you know you should face?',
      'What burden would be worth carrying?',
      'What small beauty did you stop for today?',
      'What resentment are you holding, and what is it asking you to say or do?',
      'What truth would make tomorrow simpler?',
      'What is out of order within arm’s reach?',
    ],
  },
  {
    id: 'quiet-mind',
    title: 'A Quiet Mind',
    author: 'Naval Ravikant',
    topic: 'Mental health',
    about: 'Treat peace as a skill you can practise. Look closely at what you want, whose life you compare with yours, and what is left when nothing is missing.',
    source: 'Ideas from The Almanack of Naval Ravikant, compiled by Eric Jorgenson.',
    sections: [
      {
        title: 'Wanting',
        pages: [
          ['List everything you want at the moment.', 'Which one is worth being unhappy for until you have it?'],
          ['Which of the others can you put down?', 'What did you once want badly, and now barely notice having?'],
        ],
      },
      {
        title: 'Comparing',
        pages: [['Whose life do you compare with yours?', 'Would you swap all of it: their body, family, history and thoughts?']],
      },
      {
        title: 'The noise',
        pages: [
          ['What does your mind talk about when you leave it alone?', 'Which of those thoughts would you miss?'],
          ['What are you angry about? Who is it hurting?'],
          ['Sit still for ten minutes. What came up?'],
        ],
      },
      {
        title: 'Enough',
        pages: [
          ['Right now, in this minute, what is missing?', 'When did you last lose track of time?'],
          ['Which habit makes you calmer a week later, not only an hour later?', 'Which one does the opposite?'],
          ['What would you do today if you already had peace of mind?'],
        ],
      },
    ],
    more: [
      'What could you accept today instead of fixing?',
      'If it can’t be changed or left, what would accepting it look like?',
      'What did you say yes to that you wish you hadn’t?',
      'What are you hurrying towards?',
      'Which worry from last month never happened?',
      'What was enough about today?',
      'What would you stop doing if nobody were keeping score?',
    ],
  },
  {
    id: 'lifes-task',
    title: 'Your Life’s Task',
    author: 'Robert Greene',
    topic: 'Purpose',
    about: 'Your direction left clues early on. Go back for them, look honestly at the path you’re on, and choose what to be an apprentice to next.',
    source: 'Ideas from Mastery and The Daily Laws.',
    sections: [
      {
        title: 'First clues',
        pages: [
          ['What could you do for hours as a child?', 'What about it held you: the making, the moving, the words, the people?'],
          ['When did you feel most like yourself?', 'Who or what talked you out of it?'],
        ],
      },
      {
        title: 'The path so far',
        pages: [
          ['Why did you choose the work you do now?', 'How much of that was for money, attention or someone’s approval?'],
          ['Which part of it would you do anyway?', 'Which detour taught you something you still use?'],
        ],
      },
      {
        title: 'Apprentice',
        pages: [
          ['What skill, learned deeply, would open the most doors?', 'Where could you be paid to learn it, even if paid less?'],
          ['Who already does this superbly? What would you ask them?', 'Which criticism have you been avoiding?'],
          ['Which two of your interests has nobody put together yet?'],
        ],
      },
      {
        title: 'Alive time',
        pages: [['Where are you just waiting for time to pass?', 'How could you use that same stretch to learn?'], ['In one sentence, what are you here to do? It’s allowed to be wrong.']],
      },
    ],
    more: [
      'What pulled your attention today without any effort?',
      'What did you practise today, and where did it resist you?',
      'What makes you different that you’ve been smoothing over?',
      'What bores you now that used to challenge you? What comes next?',
      'What would you attempt if you had ten years to get good at it?',
      'Was today alive time or dead time?',
    ],
  },
  {
    id: 'anti-vision',
    title: 'The Life You Refuse',
    author: 'Dan Koe',
    topic: 'Purpose',
    about: 'Start with the life you don’t want and let it push you. Then name the one you do, and turn it into a year, a month and a day. It works well done in a single day, morning to evening.',
    source: 'Ideas from The Art of Focus, Dan Koe’s letters and “How to fix your entire life in 1 day”.',
    sections: [
      {
        title: 'Morning: what you refuse',
        pages: [
          ['Which dull dissatisfaction have you learned to live with?', 'What do you complain about but never change?'],
          ['Nothing changes for five years. Describe an ordinary Tuesday.', 'Now ten years. Who has gone? What did you miss?'],
          ['In one sentence, which life do you refuse to live?'],
        ],
      },
      {
        title: 'Morning: what you want',
        pages: [
          ['Forget what’s realistic. Describe a Tuesday you’d be glad to repeat.'],
          ['What would you have to believe about yourself for that day to feel normal?', 'Finish the sentence: I am someone who…'],
        ],
      },
      {
        title: 'During the day',
        pages: [['What are you avoiding right now?', 'What would someone watching today say you’re really after?'], ['When did you feel most alive today, and when least?']],
      },
      {
        title: 'Evening: the plan',
        pages: [
          ['What is truly keeping you stuck? Name the pattern, not the circumstances.'],
          ['One year: what would prove you’ve broken it?', 'One month: which project gets you closer?', 'Tomorrow: which two or three actions can’t be skipped?'],
          ['What won’t you sacrifice to get there?'],
        ],
      },
    ],
    more: [
      'Did today move you towards the life you want or the one you refuse?',
      'What are you protecting by staying the same?',
      'What could you make this week from something you learned?',
      'Which goal did you inherit without choosing it?',
      'What would you do with four focused hours tomorrow?',
      'What did you do today only because you always do it?',
    ],
  },
  {
    id: 'feels-good',
    title: 'Work That Feels Good',
    author: 'Ali Abdaal',
    topic: 'Purpose',
    about: 'Find what gives you energy, clear what blocks it, and set a pace you can keep. Treat every answer as an experiment.',
    source: 'Ideas from Feel-Good Productivity and Ali Abdaal’s videos, including the three-paths exercise he shares from Stanford’s Life Design Lab.',
    sections: [
      {
        title: 'Energy',
        pages: [
          ['Play: what would this look like if it were fun?', 'Power: where do you already have more say than you use?'],
          ['People: who leaves you with more energy than they take?', 'What gave you energy this week? What drained it?'],
        ],
      },
      {
        title: 'Blocks',
        pages: [
          ['What are you putting off?', 'Uncertainty: what exactly is the next step, and when will you take it?'],
          ['Fear: what are you afraid will happen?', 'Will it matter in ten minutes, ten weeks, ten years?'],
          ['Inertia: what could you do about it in five minutes?'],
        ],
      },
      {
        title: 'A pace you can keep',
        pages: [
          ['What have you said yes to that you should give back?', 'What kind of rest truly restores you?'],
          ['What would you like people to say about you at the end?', 'What could you do this week that fits it?'],
        ],
      },
      {
        title: 'Three paths',
        pages: [
          ['Five years on, if you keep going as you are:'],
          ['Five years on, if you took a completely different road:'],
          ['Five years on, if money and other people’s opinions didn’t count:'],
          ['Which of the three gave you the most energy to write?', 'What small experiment would let you try a piece of it?'],
        ],
      },
    ],
    more: [
      'What was the most enjoyable part of today?',
      'What small win haven’t you celebrated?',
      'How could you make tomorrow’s hardest task lighter?',
      'Who could you help this week, just because?',
      'What is today’s one adventure?',
      'What would you do if you were only trying it out?',
      'How well do your days match the future you say you want?',
    ],
  },
];

/** Marcus's own journal. It isn't offered with the others: it begins with the first question of his that's answered, and grows a page at a time. */
const MARCUS: Guide = {
  id: 'marcus',
  title: 'Marcus’s journal',
  author: 'Marcus Aurelius',
  topic: 'Reflection',
  about: 'Questions from the notebook a Roman emperor kept for himself.',
  source: 'Marcus Aurelius, Meditations',
  sections: [],
  more: MEDITATIONS.map((q) => q.text),
};

export const guideById = (id?: string) => (id === MARCUS.id ? MARCUS : (GUIDES.find((g) => g.id === id) ?? templateById(id)));
export const creditOf = (g?: Guide) => (g?.author ? (g.original ? g.author : `Inspired by ${g.author}`) : undefined);
export const questionCount = (g: Guide) => g.sections.reduce((n, s) => n + s.pages.flat().length, 0);

/** In the first months of a year, people are still looking back on the last one. */
export function guideTitle(g: Guide, now = new Date()) {
  const year = now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear();
  return g.title.replace('{year}', String(year));
}

/** Blank lines under each question, by how many share the page, so that a page fits without scrolling. */
const LINES: Record<number, number> = { 1: 6, 2: 5, 3: 3 };

/** The title and contents of each page of a new guided book. */
export function guidePages(g: Guide): { title: string; doc: DocNode | null }[] {
  return g.sections.flatMap((s) =>
    s.pages.map((questions) => ({
      title: s.title,
      doc: questions.length ? { type: 'doc', content: questions.flatMap((q) => questionNodes(q, LINES[questions.length] ?? 2)) } : null,
    })),
  );
}

export function questionsIn(node: DocNode | null | undefined): string[] {
  if (!node) return [];
  return node.type === 'prompt' ? [node.attrs?.text] : (node.content ?? []).flatMap(questionsIn);
}

/**
 * Another question for this book, not yet asked in it: from its own guide first, then from guides on
 * the same subject, then from any. Returns null once every question has been used.
 */
export function nextQuestion(book: Book, topic: string | undefined, asked: Set<string>): { text: string; by?: string } | null {
  const own = guideById(book.guideId);
  if (own === MARCUS) {
    const left = MEDITATIONS.filter((q) => !asked.has(q.text));
    return left[Math.floor(Math.random() * left.length)] ?? null;
  }
  const subject = (topic ?? own?.topic)?.toLowerCase();
  const pools = [GUIDES.filter((g) => g === own), GUIDES.filter((g) => g.topic.toLowerCase() === subject), GUIDES];
  for (const pool of pools) {
    const left = pool.flatMap((g) => g.more.filter((q) => !asked.has(q)).map((text) => ({ text, by: g === own ? undefined : creditOf(g) })));
    if (left.length) return left[Math.floor(Math.random() * left.length)];
  }
  return null;
}
