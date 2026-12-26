/** Training programs ready to start from. Every exercise is spelled as it is in exercises.json, and everything here can be changed once it's chosen. */
import type { Plan } from './trackers';

export type Place = 'home' | 'gym';
export type Program = Plan & { place: Place; about: string };

/** "Pushups 3x8-12" is three sets of eight to twelve. */
const day = (name: string, ...lifts: string[]) => ({
  name,
  lifts: lifts.map((l) => {
    const [, exercise, sets, goal] = /^(.+) (\d+)x(.+)$/.exec(l)!;
    return { name: exercise, sets: Number(sets), goal: goal.replace('-', '–') };
  }),
});

export const PROGRAMS: Program[] = [
  {
    place: 'home',
    name: 'Beginner Full Body',
    about: '3 days a week. No equipment, and gentle to begin with.',
    days: [
      day('Full Body A', 'Incline Push-Up 3x8-12', 'Bodyweight Squat 3x10-15', 'Superman 3x10-12', 'Butt Lift (Bridge) 3x12-15', 'Plank 3x20-30 sec'),
      day('Full Body B', 'Pushups 3x5-10', 'Bodyweight Walking Lunge 3x8-10', 'Superman 3x10-12', 'Single Leg Glute Bridge 3x8-10', 'Dead Bug 3x8-10'),
      day('Full Body C', 'Incline Push-Up Close-Grip 3x8-12', 'Step-up with Knee Raise 3x10-12', 'Superman 3x10-12', 'Glute Kickback 3x12-15', 'Side Bridge 3x15-30 sec'),
    ],
  },
  {
    place: 'home',
    name: 'Upper Lower at Home',
    about: '4 days a week. All you need is a sturdy chair.',
    days: [
      day('Upper A', 'Pushups 4x8-15', 'Decline Push-Up 3x8-12', 'Superman 3x12-15', 'Bench Dips 3x8-12', 'Plank 3x30-60 sec'),
      day('Lower A', 'Bodyweight Squat 4x15-20', 'Bodyweight Walking Lunge 3x10-12', 'Single Leg Glute Bridge 3x10-12', 'Glute Kickback 3x12-15', 'Flutter Kicks 3x20-30'),
      day('Upper B', 'Push-Up Wide 4x8-15', 'Push-Ups - Close Triceps Position 3x8-12', 'Superman 3x12-15', 'Push Up to Side Plank 3x8-10', 'Side Bridge 3x20-40 sec'),
      day('Lower B', 'Freehand Jump Squat 4x8-12', 'Step-up with Knee Raise 3x10-12', 'Butt Lift (Bridge) 3x15-20', 'Mountain Climbers 3x20-30', 'Reverse Crunch 3x12-15'),
    ],
  },
  {
    place: 'home',
    name: 'Push Pull Legs at Home',
    about: '3 to 6 days a week. You need a pull-up bar and a sturdy chair.',
    days: [
      day('Push', 'Pushups 4x8-15', 'Decline Push-Up 3x8-12', 'Push-Ups - Close Triceps Position 3x8-12', 'Bench Dips 3x10-15', 'Plank 3x30-60 sec'),
      day('Pull', 'Pullups 4x4-8', 'Chin-Up 3x5-8', 'Scapular Pull-Up 3x8-10', 'Superman 3x12-15', 'Hanging Leg Raise 3x8-12'),
      day('Legs', 'Bodyweight Squat 4x15-20', 'Bodyweight Walking Lunge 3x10-12', 'Single Leg Glute Bridge 3x10-12', 'Freehand Jump Squat 3x8-12', 'Glute Kickback 3x12-15'),
    ],
  },
  {
    place: 'home',
    name: 'Cardio and Core',
    about: '3 days a week. No equipment, short and quick.',
    days: [
      day('Cardio', 'Jumping Jacks 4x30-45 sec', 'High Knees 4x20-30 sec', 'Burpees 3x8-10', 'Mountain Climbers 3x20-30', 'Butt Kicks 3x30-45 sec'),
      day('Core', 'Plank 3x30-60 sec', 'Dead Bug 3x8-12', 'Reverse Crunch 3x12-15', 'Russian Twist 3x16-20', 'Side Bridge 3x20-40 sec'),
      day('Both', 'Burpees 3x8-10', 'Freehand Jump Squat 3x10-12', 'Air Bike 3x16-20', 'Shadow Boxing 3x45-60 sec', 'Plank 3x30-60 sec'),
    ],
  },
  {
    place: 'gym',
    name: 'Push Pull Legs',
    about: '3 days a week, or 6 if you go through it twice.',
    days: [
      day('Push', 'Barbell Bench Press - Medium Grip 4x6-8', 'Seated Dumbbell Press 3x8-10', 'Incline Dumbbell Press 3x8-12', 'Side Lateral Raise 3x12-15', 'Triceps Pushdown - Rope Attachment 3x10-12', 'Cable Rope Overhead Triceps Extension 3x10-12'),
      day('Pull', 'Barbell Deadlift 3x5-6', 'Wide-Grip Lat Pulldown 3x8-12', 'Seated Cable Rows 3x8-12', 'Face Pull 3x12-15', 'Barbell Curl 3x8-12', 'Hammer Curls 3x10-12'),
      day('Legs', 'Barbell Squat 4x6-8', 'Romanian Deadlift 3x8-10', 'Leg Press 3x10-12', 'Lying Leg Curls 3x10-12', 'Leg Extensions 3x12-15', 'Standing Calf Raises 4x12-15'),
    ],
  },
  {
    place: 'gym',
    name: 'Bro Split',
    about: '5 days a week, with a day for each muscle group.',
    days: [
      day('Chest', 'Barbell Bench Press - Medium Grip 4x6-8', 'Incline Dumbbell Press 4x8-10', 'Dips - Chest Version 3x8-12', 'Cable Crossover 3x12-15', 'Butterfly 3x12-15'),
      day('Back', 'Barbell Deadlift 3x5-6', 'Pullups 3x6-10', 'Bent Over Barbell Row 4x8-10', 'Seated Cable Rows 3x10-12', 'Straight-Arm Pulldown 3x12-15'),
      day('Shoulders', 'Standing Military Press 4x6-8', 'Arnold Dumbbell Press 3x8-10', 'Side Lateral Raise 4x12-15', 'Reverse Machine Flyes 3x12-15', 'Barbell Shrug 3x10-12'),
      day('Arms', 'Barbell Curl 3x8-10', 'Close-Grip Barbell Bench Press 3x8-10', 'Incline Dumbbell Curl 3x10-12', 'EZ-Bar Skullcrusher 3x10-12', 'Hammer Curls 3x10-12', 'Triceps Pushdown 3x12-15'),
      day('Legs', 'Barbell Squat 4x6-8', 'Leg Press 3x10-12', 'Romanian Deadlift 3x8-10', 'Leg Extensions 3x12-15', 'Lying Leg Curls 3x12-15', 'Standing Calf Raises 4x12-15'),
    ],
  },
  {
    place: 'gym',
    name: 'Upper Lower',
    about: '4 days a week, training everything twice.',
    days: [
      day('Upper A', 'Barbell Bench Press - Medium Grip 4x6-8', 'Bent Over Barbell Row 4x6-8', 'Seated Dumbbell Press 3x8-10', 'Wide-Grip Lat Pulldown 3x8-12', 'Barbell Curl 3x10-12', 'Triceps Pushdown 3x10-12'),
      day('Lower A', 'Barbell Squat 4x6-8', 'Romanian Deadlift 3x8-10', 'Leg Press 3x10-12', 'Lying Leg Curls 3x10-12', 'Standing Calf Raises 4x12-15'),
      day('Upper B', 'Incline Dumbbell Press 4x8-10', 'Seated Cable Rows 4x8-12', 'Side Lateral Raise 3x12-15', 'Pullups 3x6-10', 'Hammer Curls 3x10-12', 'EZ-Bar Skullcrusher 3x10-12'),
      day('Lower B', 'Barbell Deadlift 3x5-6', 'Front Barbell Squat 3x6-8', 'Dumbbell Lunges 3x10-12', 'Seated Leg Curl 3x10-12', 'Leg Extensions 3x12-15', 'Seated Calf Raise 4x12-15'),
    ],
  },
  {
    place: 'gym',
    name: 'Anterior Posterior',
    about: '4 days a week: the front of the body one day, the back the next.',
    days: [
      day('Anterior A', 'Barbell Squat 4x6-8', 'Barbell Bench Press - Medium Grip 4x6-8', 'Leg Extensions 3x12-15', 'Seated Dumbbell Press 3x8-10', 'Barbell Curl 3x10-12', 'Hanging Leg Raise 3x10-15'),
      day('Posterior A', 'Romanian Deadlift 4x6-8', 'Bent Over Barbell Row 4x6-8', 'Lying Leg Curls 3x10-12', 'Wide-Grip Lat Pulldown 3x8-12', 'Triceps Pushdown 3x10-12', 'Standing Calf Raises 4x12-15'),
      day('Anterior B', 'Leg Press 4x8-12', 'Incline Dumbbell Press 4x8-10', 'Dumbbell Lunges 3x10-12', 'Side Lateral Raise 3x12-15', 'Hammer Curls 3x10-12', 'Cable Crunch 3x12-15'),
      day('Posterior B', 'Barbell Hip Thrust 4x8-10', 'Pullups 3x6-10', 'Seated Cable Rows 3x8-12', 'Seated Leg Curl 3x10-12', 'Face Pull 3x12-15', 'EZ-Bar Skullcrusher 3x10-12'),
    ],
  },
];
/** For someone who'd rather write their own. */
export const OWN_PROGRAM: Plan = { name: 'My program', days: [{ name: 'Day 1', lifts: [] }] };
