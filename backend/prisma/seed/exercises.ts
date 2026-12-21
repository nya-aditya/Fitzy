import {
  ExerciseCategory,
  type PrismaClient,
} from '../../src/generated/prisma/client.js';

interface StarterExercise {
  name: string;
  category: ExerciseCategory;
  muscleGroup: string;
  equipment: string | null;
  description: string;
}

/**
 * Foundational starter exercises covering push, pull, legs, core, and cardio.
 * Suitable for both gym and hostel/bodyweight training.
 */
export const STARTER_EXERCISES: StarterExercise[] = [
  // --- Push (6) ---
  {
    name: 'Push-Up',
    category: ExerciseCategory.BODYWEIGHT,
    muscleGroup: 'Chest',
    equipment: 'Bodyweight',
    description: 'Bodyweight horizontal press targeting chest, front shoulders, and triceps.',
  },
  {
    name: 'Bench Press',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Chest',
    equipment: 'Barbell',
    description: 'Compound chest press performed flat on a bench.',
  },
  {
    name: 'Incline Bench Press',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Upper Chest',
    equipment: 'Barbell',
    description: 'Incline pressing variation emphasizing the upper chest and front delts.',
  },
  {
    name: 'Overhead Press',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Shoulders',
    equipment: 'Barbell',
    description: 'Standing vertical barbell press building shoulder and core strength.',
  },
  {
    name: 'Dumbbell Shoulder Press',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Shoulders',
    equipment: 'Dumbbell',
    description: 'Seated or standing dumbbell vertical press for balanced shoulder strength.',
  },
  {
    name: 'Tricep Pushdown',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Triceps',
    equipment: 'Cable',
    description: 'Cable isolation movement targeting the triceps.',
  },

  // --- Pull (6) ---
  {
    name: 'Pull-Up',
    category: ExerciseCategory.BODYWEIGHT,
    muscleGroup: 'Back',
    equipment: 'Pull-Up Bar',
    description: 'Bodyweight vertical pull developing lats, upper back, and grip.',
  },
  {
    name: 'Lat Pulldown',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Back',
    equipment: 'Cable',
    description: 'Machine vertical pull ideal for building lat strength and pulling volume.',
  },
  {
    name: 'Seated Cable Row',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Back',
    equipment: 'Cable',
    description: 'Horizontal cable row targeting mid-back, rhomboids, and lats.',
  },
  {
    name: 'Dumbbell Row',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Back',
    equipment: 'Dumbbell',
    description: 'Single-arm horizontal row for balanced back development.',
  },
  {
    name: 'Barbell Row',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Back',
    equipment: 'Barbell',
    description: 'Bent-over compound row strengthening the entire upper and mid back.',
  },
  {
    name: 'Bicep Curl',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Biceps',
    equipment: 'Dumbbell',
    description: 'Isolation elbow-flexion movement for the biceps.',
  },

  // --- Legs (7) ---
  {
    name: 'Squat',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Quads',
    equipment: 'Barbell',
    description: 'Fundamental lower-body compound lift for quads, glutes, and core.',
  },
  {
    name: 'Goblet Squat',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Quads',
    equipment: 'Dumbbell',
    description: 'Beginner-friendly front-loaded squat teaching upright torso mechanics.',
  },
  {
    name: 'Leg Press',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Quads',
    equipment: 'Machine',
    description: 'Guided machine lower-body press targeting quads and glutes.',
  },
  {
    name: 'Lunges',
    category: ExerciseCategory.BODYWEIGHT,
    muscleGroup: 'Legs',
    equipment: 'Bodyweight',
    description: 'Unilateral lower-body movement improving balance, quads, and glutes.',
  },
  {
    name: 'Romanian Deadlift',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Hamstrings',
    equipment: 'Barbell',
    description: 'Hip-hinge lift targeting hamstrings, glutes, and lower back.',
  },
  {
    name: 'Leg Curl',
    category: ExerciseCategory.STRENGTH,
    muscleGroup: 'Hamstrings',
    equipment: 'Machine',
    description: 'Machine knee-flexion exercise isolating the hamstrings.',
  },
  {
    name: 'Calf Raise',
    category: ExerciseCategory.BODYWEIGHT,
    muscleGroup: 'Calves',
    equipment: 'Bodyweight',
    description: 'Standing heel-raise movement strengthening the calf muscles.',
  },

  // --- Core (4) ---
  {
    name: 'Plank',
    category: ExerciseCategory.CORE,
    muscleGroup: 'Core',
    equipment: 'Bodyweight',
    description: 'Isometric core hold building abdominal stability and endurance.',
  },
  {
    name: 'Crunch',
    category: ExerciseCategory.CORE,
    muscleGroup: 'Abs',
    equipment: 'Bodyweight',
    description: 'Controlled trunk flexion focusing on the upper rectus abdominis.',
  },
  {
    name: 'Leg Raise',
    category: ExerciseCategory.CORE,
    muscleGroup: 'Lower Abs',
    equipment: 'Bodyweight',
    description: 'Lying or hanging leg raise targeting the lower abs and hip flexors.',
  },
  {
    name: 'Bicycle Crunch',
    category: ExerciseCategory.CORE,
    muscleGroup: 'Obliques',
    equipment: 'Bodyweight',
    description: 'Alternating rotational core exercise engaging abs and obliques.',
  },

  // --- Cardio (4) ---
  {
    name: 'Running',
    category: ExerciseCategory.CARDIO,
    muscleGroup: 'Full Body',
    equipment: 'None',
    description: 'Outdoor or treadmill running for cardiovascular endurance.',
  },
  {
    name: 'Cycling',
    category: ExerciseCategory.CARDIO,
    muscleGroup: 'Legs',
    equipment: 'Cycle',
    description: 'Low-impact stationary or outdoor cycling for aerobic conditioning.',
  },
  {
    name: 'Jumping Jacks',
    category: ExerciseCategory.CARDIO,
    muscleGroup: 'Full Body',
    equipment: 'Bodyweight',
    description: 'Hostel-friendly bodyweight conditioning and warm-up drill.',
  },
  {
    name: 'Walking',
    category: ExerciseCategory.CARDIO,
    muscleGroup: 'Full Body',
    equipment: 'None',
    description: 'Easy daily aerobic activity ideal for active recovery and calorie burn.',
  },
];

/**
 * Idempotently upserts starter exercises using the unique name constraint.
 */
export async function seedExercises(prisma: PrismaClient): Promise<number> {
  for (const exercise of STARTER_EXERCISES) {
    await prisma.exercise.upsert({
      where: { name: exercise.name },
      update: {
        category: exercise.category,
        muscleGroup: exercise.muscleGroup,
        equipment: exercise.equipment,
        description: exercise.description,
      },
      create: exercise,
    });
  }

  return STARTER_EXERCISES.length;
}
