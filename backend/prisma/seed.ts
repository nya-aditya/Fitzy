import { disconnectPrisma, getPrisma } from '../src/config/prisma.js';
import { seedExercises } from './seed/exercises.js';
import { seedFoods } from './seed/foods.js';

/**
 * Fitzy V1 database seed entry point (Prisma 7 compatible).
 * Run with: npm run db:seed (or npx prisma db seed)
 *
 * Every seeder registered below must be idempotent (safe to run repeatedly
 * without creating duplicate records or deleting unrelated user data).
 */
async function main(): Promise<void> {
  const prisma = getPrisma();

  if (!prisma) {
    throw new Error('DATABASE_URL is not configured. Check backend/.env before seeding.');
  }

  console.log('Starting Fitzy V1 database seed...');

  const foodCount = await seedFoods(prisma);
  console.log(`Seeded ${foodCount} starter foods.`);

  const exerciseCount = await seedExercises(prisma);
  console.log(`Seeded ${exerciseCount} starter exercises.`);

  console.log('Seed completed cleanly.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
