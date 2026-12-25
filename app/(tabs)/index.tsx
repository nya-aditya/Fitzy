import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import HomeHeader from '@/components/home/HomeHeader';
import { useAuth } from '@/context/AuthContext';
import { ApiError, getUserFriendlyErrorMessage } from '@/lib/api';
import {
  getDailyStats,
  getLocalDateString,
  type DailyStatsSummary,
} from '@/lib/dailyStats';
import { getActiveGoal, type Goal, type GoalType } from '@/lib/goals';
import { DEFAULT_TIMEZONE } from '@/lib/onboarding';
import { getProfile, type Profile } from '@/lib/profile';
import {
  getCurrentRecommendation,
  type CurrentRecommendation,
} from '@/lib/recommendations';

const GOAL_LABELS: Record<GoalType, string> = {
  MUSCLE_GAIN: 'Muscle Gain',
  FAT_LOSS: 'Fat Loss',
  MAINTENANCE: 'Maintenance',
  GENERAL_FITNESS: 'General Fitness',
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'GOOD MORNING';
  if (hour < 17) return 'GOOD AFTERNOON';
  return 'GOOD EVENING';
}

function getPercent(current: number, target: number | null | undefined): number {
  if (!target || target <= 0) {
    return 0;
  }
  return Math.min(Math.max((current / target) * 100, 0), 100);
}

interface HomeData {
  profile: Profile | null;
  activeGoal: Goal | null;
  dailyStats: DailyStatsSummary;
  recommendation: CurrentRecommendation;
}

export default function HomeScreen() {
  const { user } = useAuth();
  const displayName = user?.email.split('@')[0] ?? 'Athlete';

  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const hasLoadedRef = useRef(false);

  const loadHomeData = useCallback(async (isRefresh = false) => {
    const requestId = ++requestIdRef.current;

    if (isRefresh) {
      setRefreshing(true);
    } else if (!hasLoadedRef.current) {
      setLoading(true);
    }
    setError(null);

    try {
      // Load profile, active goal, and recommendation in parallel first so we use
      // the user's configured timezone when querying today's DailyStats.
      const [profile, activeGoal, recommendation] = await Promise.all([
        getProfile(),
        getActiveGoal(),
        getCurrentRecommendation(),
      ]);

      const todayDate = getLocalDateString(profile?.timezone ?? DEFAULT_TIMEZONE);
      const dailyStats = await getDailyStats(todayDate);

      if (requestId !== requestIdRef.current) {
        return;
      }

      hasLoadedRef.current = true;
      setData({
        profile,
        activeGoal,
        dailyStats,
        recommendation,
      });
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      // 401 is handled centrally by AuthContext.onUnauthorized -> logs out user.
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadHomeData(false);
      return () => {
        requestIdRef.current += 1;
      };
    }, [loadHomeData]),
  );

  const activeGoal = data?.activeGoal ?? null;
  const stats = data?.dailyStats ?? null;
  const recommendation = data?.recommendation ?? null;

  const caloriesConsumed = Math.round(stats?.totals.caloriesConsumed ?? 0);
  const caloriesTarget = activeGoal?.targetCalories ?? null;
  const proteinConsumed = Math.round(stats?.totals.proteinConsumedG ?? 0);
  const proteinTarget = activeGoal ? Math.round(activeGoal.targetProteinG) : null;
  const costConsumed = Math.round(stats?.totals.costConsumedInr ?? 0);
  const dailyBudget = data?.profile?.dailyFoodBudgetInr ?? stats?.dailyFoodBudgetInr ?? null;
  const workoutCompleted = stats?.totals.workoutCompleted ?? false;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadHomeData(true)}
            tintColor="#10B981"
          />
        }
      >
        <HomeHeader
          name={displayName}
          greeting={getGreeting()}
          subtitle={
            activeGoal
              ? `Goal: ${GOAL_LABELS[activeGoal.goalType]}`
              : 'Your next move.'
          }
        />

        {loading && !data ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color="#10B981" />
            <Text style={styles.stateText}>Loading today&apos;s plan…</Text>
          </View>
        ) : error && !data ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Couldn&apos;t load your day</Text>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.retryButton} onPress={() => void loadHomeData(false)}>
              <Text style={styles.retryText}>RETRY</Text>
            </Pressable>
          </View>
        ) : data && recommendation && stats ? (
          <View style={styles.body}>
            {error ? (
              <View style={styles.inlineError}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* Recommendation ("What should I do now?" + "Why?") */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.accentDot} />
                <Text style={styles.sectionTitle}>NEXT MOVE</Text>
                <Text style={styles.priorityBadge}>{recommendation.priority}</Text>
              </View>

              <View style={styles.card}>
                <Text style={styles.recTitle}>{recommendation.title}</Text>
                <Text style={styles.recReason}>{recommendation.reason}</Text>
              </View>
            </View>

            {/* Daily Nutrition Summary */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.accentDot} />
                <Text style={styles.sectionTitle}>TODAY</Text>
              </View>

              <View style={styles.columnsRow}>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>CALORIES</Text>
                  <View style={styles.valueRow}>
                    <Text style={styles.currentValue}>{caloriesConsumed.toLocaleString()}</Text>
                    <Text style={styles.targetValue}>
                      {caloriesTarget !== null ? `/ ${caloriesTarget.toLocaleString()}` : 'kcal'}
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${getPercent(caloriesConsumed, caloriesTarget)}%` },
                      ]}
                    />
                  </View>
                </View>

                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>PROTEIN</Text>
                  <View style={styles.valueRow}>
                    <Text style={styles.currentValue}>{proteinConsumed.toLocaleString()}g</Text>
                    <Text style={styles.targetValue}>
                      {proteinTarget !== null ? `/ ${proteinTarget.toLocaleString()}g` : ''}
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${getPercent(proteinConsumed, proteinTarget)}%` },
                      ]}
                    />
                  </View>
                </View>
              </View>
            </View>

            {/* Today's Food Spend & Workout Status */}
            <View style={styles.section}>
              <View style={styles.columnsRow}>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>FOOD TODAY</Text>
                  <View style={styles.valueRow}>
                    <Text style={styles.currentValue}>₹{costConsumed}</Text>
                    {dailyBudget !== null ? (
                      <Text style={styles.targetValue}>/ ₹{dailyBudget}</Text>
                    ) : null}
                  </View>
                  <Text style={styles.metaText}>
                    {dailyBudget !== null
                      ? stats.remaining.budgetInr !== null && stats.remaining.budgetInr >= 0
                        ? `₹${Math.round(stats.remaining.budgetInr)} left`
                        : `₹${Math.abs(Math.round(stats.remaining.budgetInr ?? 0))} over budget`
                      : caloriesConsumed > 0
                        ? 'Logged today'
                        : 'Nothing logged yet'}
                  </Text>
                </View>

                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>WORKOUT</Text>
                  <Text
                    style={[
                      styles.statusValue,
                      workoutCompleted && styles.statusDone,
                    ]}
                  >
                    {workoutCompleted ? 'Completed' : 'Not done'}
                  </Text>
                  <Text style={styles.metaText}>{stats.date}</Text>
                </View>
              </View>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  body: {
    paddingHorizontal: 24,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  accentDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#64748B',
    textTransform: 'uppercase',
    flex: 1,
  },
  priorityBadge: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#10B981',
  },
  card: {
    backgroundColor: '#0E1118',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#181E2B',
    padding: 16,
  },
  recTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  recReason: {
    fontSize: 14,
    color: '#94A3B8',
    lineHeight: 20,
  },
  columnsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#0E1118',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#181E2B',
    padding: 16,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#64748B',
    marginBottom: 8,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 12,
  },
  currentValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.3,
    color: '#FFFFFF',
  },
  targetValue: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#181E2B',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#10B981',
  },
  statusValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#E2E8F0',
    marginBottom: 8,
  },
  statusDone: {
    color: '#10B981',
  },
  metaText: {
    fontSize: 12,
    color: '#64748B',
  },
  stateBox: {
    paddingVertical: 48,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  stateText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
  },
  errorCard: {
    marginHorizontal: 24,
    backgroundColor: '#1F1215',
    borderWidth: 1,
    borderColor: '#7F1D1D',
    borderRadius: 14,
    padding: 16,
  },
  inlineError: {
    backgroundColor: '#1F1215',
    borderWidth: 1,
    borderColor: '#7F1D1D',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  errorText: {
    fontSize: 13,
    color: '#FCA5A5',
    lineHeight: 18,
  },
  retryButton: {
    marginTop: 14,
    alignSelf: 'flex-start',
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  retryText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: '#08090C',
  },
});
