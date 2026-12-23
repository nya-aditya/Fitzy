import { evaluateRecommendation, type RecommendationResult } from './recommendation.rules.js';
import { buildCurrentDayState } from './recommendationState.service.js';

/**
 * Computes the single best deterministic next action for the authenticated user.
 */
export async function getCurrentRecommendation(
  userId: string,
  now: Date = new Date(),
): Promise<RecommendationResult> {
  const state = await buildCurrentDayState(userId, now);
  return evaluateRecommendation(state);
}
