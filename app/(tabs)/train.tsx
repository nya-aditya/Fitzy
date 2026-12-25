import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, getUserFriendlyErrorMessage } from '@/lib/api';
import { getLocalDateString } from '@/lib/dailyStats';
import {
  getExerciseById,
  listExercises,
  type ExerciseCategory,
  type ExerciseItem,
} from '@/lib/exercises';
import { DEFAULT_TIMEZONE } from '@/lib/onboarding';
import { getProfile } from '@/lib/profile';
import {
  addWorkoutSet,
  completeWorkout,
  createWorkout,
  deleteWorkout,
  getWorkoutById,
  listWorkouts,
  type WorkoutDetail,
  type WorkoutSetItem,
  type WorkoutStatus,
  type WorkoutSummary,
} from '@/lib/workouts';

type TrainViewTab = 'active' | 'exercises' | 'today';

const CATEGORY_OPTIONS: { value: ExerciseCategory | undefined; label: string }[] = [
  { value: undefined, label: 'All' },
  { value: 'STRENGTH', label: 'Strength' },
  { value: 'BODYWEIGHT', label: 'Bodyweight' },
  { value: 'CARDIO', label: 'Cardio' },
  { value: 'CORE', label: 'Core' },
  { value: 'MOBILITY', label: 'Mobility' },
];

const WORKOUT_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: 'STRENGTH', label: 'Strength' },
  { value: 'BODYWEIGHT', label: 'Bodyweight' },
  { value: 'CARDIO', label: 'Cardio' },
  { value: 'MIXED', label: 'Mixed' },
];

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10);
}

function formatStatusLabel(status: WorkoutStatus): string {
  switch (status) {
    case 'IN_PROGRESS':
      return 'IN PROGRESS';
    case 'COMPLETED':
      return 'COMPLETED';
    case 'PLANNED':
      return 'PLANNED';
    case 'CANCELLED':
      return 'CANCELLED';
  }
}

function formatSetMetrics(set: WorkoutSetItem): string {
  const parts: string[] = [];
  if (set.reps !== null) {
    parts.push(`${set.reps} reps`);
  }
  if (set.weightKg !== null) {
    parts.push(set.weightKg === 0 ? 'Bodyweight' : `${formatNumber(set.weightKg)} kg`);
  }
  if (set.durationSeconds !== null) {
    parts.push(`${set.durationSeconds}s`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Logged';
}

function getNextSetNumber(sets: WorkoutSetItem[], exerciseId: string): number {
  const maxForExercise = sets
    .filter((s) => s.exerciseId === exerciseId)
    .reduce((max, s) => Math.max(max, s.setNumber), 0);
  return maxForExercise + 1;
}

export default function TrainScreen() {
  const [activeTab, setActiveTab] = useState<TrainViewTab>('active');
  const [timeZone, setTimeZone] = useState<string>(DEFAULT_TIMEZONE);
  const [todayDate, setTodayDate] = useState<string>(() => getLocalDateString(DEFAULT_TIMEZONE));

  // Exercise catalog state
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ExerciseCategory | undefined>(undefined);

  // Today's workouts & active workout state
  const [todayWorkouts, setTodayWorkouts] = useState<WorkoutSummary[]>([]);
  const [activeWorkout, setActiveWorkout] = useState<WorkoutDetail | null>(null);
  const [todayLoading, setTodayLoading] = useState(true);
  const [todayError, setTodayError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Start workout form state
  const [workoutNameInput, setWorkoutNameInput] = useState('');
  const [workoutType, setWorkoutType] = useState<string>('STRENGTH');
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  // Feedback banner
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Exercise modal (Add Set when activeWorkout exists, Detail otherwise)
  const [selectedExercise, setSelectedExercise] = useState<ExerciseItem | null>(null);
  const [exerciseDetailLoading, setExerciseDetailLoading] = useState(false);
  const [setNumberInput, setSetNumberInput] = useState('1');
  const [repsInput, setRepsInput] = useState('10');
  const [weightKgInput, setWeightKgInput] = useState('');
  const [durationSecondsInput, setDurationSecondsInput] = useState('');
  const [addingSet, setAddingSet] = useState(false);
  const [addSetError, setAddSetError] = useState<string | null>(null);

  // Complete workout modal state
  const [completeModalVisible, setCompleteModalVisible] = useState(false);
  const [durationMinutesInput, setDurationMinutesInput] = useState('');
  const [workoutNotesInput, setWorkoutNotesInput] = useState('');
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);

  // Workout detail modal state (for history items)
  const [detailWorkout, setDetailWorkout] = useState<WorkoutDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  const catalogReqRef = useRef(0);
  const todayReqRef = useRef(0);
  const exerciseDetailReqRef = useRef(0);
  const workoutDetailReqRef = useRef(0);

  // Debounce search so we don't fire a request on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadCatalog = useCallback(async () => {
    const reqId = ++catalogReqRef.current;
    setCatalogLoading(true);
    setCatalogError(null);

    try {
      const items = await listExercises({
        search: debouncedSearch || undefined,
        category: selectedCategory,
      });

      if (reqId !== catalogReqRef.current) {
        return;
      }
      setExercises(items);
    } catch (err) {
      if (reqId !== catalogReqRef.current) {
        return;
      }
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setCatalogError(getUserFriendlyErrorMessage(err));
    } finally {
      if (reqId === catalogReqRef.current) {
        setCatalogLoading(false);
      }
    }
  }, [debouncedSearch, selectedCategory]);

  const loadToday = useCallback(async (tzOverride?: string) => {
    const reqId = ++todayReqRef.current;
    setTodayError(null);

    try {
      let tz = tzOverride;
      if (!tz) {
        const profile = await getProfile();
        tz = profile?.timezone ?? DEFAULT_TIMEZONE;
        if (reqId !== todayReqRef.current) {
          return;
        }
        setTimeZone(tz);
      }

      const dateStr = getLocalDateString(tz);
      setTodayDate(dateStr);

      const items = await listWorkouts(dateStr);
      if (reqId !== todayReqRef.current) {
        return;
      }
      setTodayWorkouts(items);

      // Keep activeWorkout synchronized with backend truth (resume latest IN_PROGRESS workout).
      const inProgress = items.find((w) => w.status === 'IN_PROGRESS');
      if (inProgress) {
        const full = await getWorkoutById(inProgress.id);
        if (reqId === todayReqRef.current) {
          setActiveWorkout(full.status === 'IN_PROGRESS' ? full : null);
        }
      } else {
        setActiveWorkout(null);
      }
    } catch (err) {
      if (reqId !== todayReqRef.current) {
        return;
      }
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setTodayError(getUserFriendlyErrorMessage(err));
    } finally {
      if (reqId === todayReqRef.current) {
        setTodayLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useFocusEffect(
    useCallback(() => {
      void loadToday();
      return () => {
        todayReqRef.current += 1;
      };
    }, [loadToday]),
  );

  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([loadCatalog(), loadToday(timeZone)]);
    setRefreshing(false);
  }

  async function handleStartWorkout() {
    if (starting) {
      return;
    }

    const name = workoutNameInput.trim();
    if (!name) {
      setStartError('Enter a workout name to get started.');
      return;
    }

    setStarting(true);
    setStartError(null);
    setSuccessMessage(null);

    try {
      const created = await createWorkout({
        name,
        workoutType,
        status: 'IN_PROGRESS',
      });

      setWorkoutNameInput('');
      setActiveWorkout({ ...created, sets: [] });
      setSuccessMessage(`Started "${created.name}". Add sets from the Exercises tab.`);
      await loadToday(timeZone);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setStartError(getUserFriendlyErrorMessage(err));
    } finally {
      setStarting(false);
    }
  }

  async function openExerciseModal(exercise: ExerciseItem) {
    const reqId = ++exerciseDetailReqRef.current;
    setSelectedExercise(exercise);
    setAddSetError(null);
    setSuccessMessage(null);
    setExerciseDetailLoading(true);

    if (activeWorkout) {
      setSetNumberInput(String(getNextSetNumber(activeWorkout.sets, exercise.id)));
      setRepsInput(exercise.category === 'CARDIO' ? '' : '10');
      setWeightKgInput('');
      setDurationSecondsInput(exercise.category === 'CARDIO' ? '60' : '');
    }

    try {
      const fresh = await getExerciseById(exercise.id);
      if (reqId === exerciseDetailReqRef.current) {
        setSelectedExercise(fresh);
      }
    } catch (err) {
      if (reqId !== exerciseDetailReqRef.current) {
        return;
      }
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setAddSetError(getUserFriendlyErrorMessage(err));
    } finally {
      if (reqId === exerciseDetailReqRef.current) {
        setExerciseDetailLoading(false);
      }
    }
  }

  function closeExerciseModal() {
    if (addingSet) {
      return;
    }
    exerciseDetailReqRef.current += 1;
    setSelectedExercise(null);
    setAddSetError(null);
  }

  async function handleAddSet() {
    if (!activeWorkout || !selectedExercise || addingSet) {
      return;
    }

    const setNumber = Number(setNumberInput.trim());
    if (!Number.isInteger(setNumber) || setNumber < 1 || setNumber > 100) {
      setAddSetError('Set number must be a whole number between 1 and 100.');
      return;
    }

    const rawReps = repsInput.trim();
    const rawWeight = weightKgInput.trim();
    const rawDuration = durationSecondsInput.trim();

    let reps: number | undefined;
    if (rawReps.length > 0) {
      const parsed = Number(rawReps);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10000) {
        setAddSetError('Reps must be a whole number of 0 or more.');
        return;
      }
      reps = parsed;
    }

    let weightKg: number | undefined;
    if (rawWeight.length > 0) {
      const parsed = Number(rawWeight);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 2000) {
        setAddSetError('Weight must be a valid number between 0 and 2000 kg.');
        return;
      }
      weightKg = parsed;
    }

    let durationSeconds: number | undefined;
    if (rawDuration.length > 0) {
      const parsed = Number(rawDuration);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 86400) {
        setAddSetError('Duration must be a whole number of seconds.');
        return;
      }
      durationSeconds = parsed;
    }

    if (reps === undefined && durationSeconds === undefined) {
      setAddSetError('Enter reps or duration in seconds for this set.');
      return;
    }

    setAddingSet(true);
    setAddSetError(null);

    try {
      const createdSet = await addWorkoutSet(activeWorkout.id, {
        exerciseId: selectedExercise.id,
        setNumber,
        reps,
        weightKg,
        durationSeconds,
        isCompleted: true,
      });

      setActiveWorkout((prev) =>
        prev && prev.id === activeWorkout.id
          ? { ...prev, sets: [...prev.sets, createdSet] }
          : prev,
      );
      setSelectedExercise(null);
      setSuccessMessage(
        `Added Set ${createdSet.setNumber} · ${createdSet.exercise.name} (${formatSetMetrics(createdSet)}).`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setAddSetError(getUserFriendlyErrorMessage(err));
    } finally {
      setAddingSet(false);
    }
  }

  function openCompleteModal() {
    if (!activeWorkout || completing) {
      return;
    }
    setDurationMinutesInput('');
    setWorkoutNotesInput(activeWorkout.notes ?? '');
    setCompleteError(null);
    setCompleteModalVisible(true);
  }

  function closeCompleteModal() {
    if (completing) {
      return;
    }
    setCompleteModalVisible(false);
    setCompleteError(null);
  }

  async function handleCompleteWorkout() {
    if (!activeWorkout || completing) {
      return;
    }

    const rawDuration = durationMinutesInput.trim();
    let durationMinutes: number | undefined;
    if (rawDuration.length > 0) {
      const parsed = Number(rawDuration);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1440) {
        setCompleteError('Duration must be a whole number of minutes (0–1440).');
        return;
      }
      durationMinutes = parsed;
    }

    const trimmedNotes = workoutNotesInput.trim();
    if (trimmedNotes.length > 1000) {
      setCompleteError('Notes must be 1000 characters or fewer.');
      return;
    }

    setCompleting(true);
    setCompleteError(null);

    try {
      const finished = await completeWorkout(activeWorkout.id, {
        ...(durationMinutes !== undefined ? { durationMinutes } : {}),
        ...(trimmedNotes.length > 0 ? { notes: trimmedNotes } : {}),
      });

      setCompleteModalVisible(false);
      setActiveWorkout(null);
      setActiveTab('today');
      setSuccessMessage(`Completed "${finished.name}". Your daily progress is updated.`);
      await loadToday(timeZone);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setCompleteError(getUserFriendlyErrorMessage(err));
    } finally {
      setCompleting(false);
    }
  }

  async function openWorkoutDetail(workout: WorkoutSummary) {
    const reqId = ++workoutDetailReqRef.current;
    setDetailWorkout({ ...workout, sets: [] });
    setDetailError(null);
    setDetailLoading(true);
    setDetailModalVisible(true);

    try {
      const full = await getWorkoutById(workout.id);
      if (reqId === workoutDetailReqRef.current) {
        setDetailWorkout(full);
      }
    } catch (err) {
      if (reqId !== workoutDetailReqRef.current) {
        return;
      }
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setDetailError(getUserFriendlyErrorMessage(err));
    } finally {
      if (reqId === workoutDetailReqRef.current) {
        setDetailLoading(false);
      }
    }
  }

  function closeWorkoutDetail() {
    workoutDetailReqRef.current += 1;
    setDetailModalVisible(false);
    setDetailWorkout(null);
    setDetailError(null);
  }

  function confirmDeleteWorkout(workout: WorkoutSummary) {
    if (deletingId !== null) {
      return;
    }

    Alert.alert(
      'Delete workout?',
      `Remove "${workout.name}" and all its logged sets?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void executeDeleteWorkout(workout);
          },
        },
      ],
    );
  }

  async function executeDeleteWorkout(workout: WorkoutSummary) {
    if (deletingId !== null) {
      return;
    }

    setDeletingId(workout.id);
    setTodayError(null);
    setSuccessMessage(null);

    try {
      await deleteWorkout(workout.id);
      if (activeWorkout?.id === workout.id) {
        setActiveWorkout(null);
      }
      if (detailWorkout?.id === workout.id) {
        closeWorkoutDetail();
      }
      setSuccessMessage(`Deleted "${workout.name}".`);
      await loadToday(timeZone);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setTodayError(getUserFriendlyErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  }

  const hasCompletedToday = todayWorkouts.some((w) => w.status === 'COMPLETED');
  const statusSummary = activeWorkout ? 'ACTIVE' : hasCompletedToday ? 'DONE' : 'NONE';

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor="#10B981"
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>TRAIN</Text>
          <Text style={styles.subtitle}>Workouts & exercises · {todayDate}</Text>
        </View>

        {/* Summary Strip */}
        <View style={styles.summaryStrip}>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>DATE</Text>
            <Text style={styles.summaryValueSmall}>{todayDate.slice(5)}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>WORKOUTS</Text>
            <Text style={styles.summaryValue}>{todayWorkouts.length}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>STATUS</Text>
            <Text
              style={[
                styles.summaryValueSmall,
                statusSummary !== 'NONE' && styles.summaryAccent,
              ]}
            >
              {statusSummary}
            </Text>
          </View>
        </View>

        {/* Success Feedback Banner */}
        {successMessage ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{successMessage}</Text>
            <Pressable onPress={() => setSuccessMessage(null)} hitSlop={8}>
              <Text style={styles.dismissText}>OK</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Segmented Control */}
        <View style={styles.segmentedRow}>
          <Pressable
            style={[styles.segmentBtn, activeTab === 'active' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('active')}
          >
            <Text
              style={[styles.segmentText, activeTab === 'active' && styles.segmentTextActive]}
            >
              {activeWorkout ? 'ACTIVE' : 'START'}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segmentBtn, activeTab === 'exercises' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('exercises')}
          >
            <Text
              style={[styles.segmentText, activeTab === 'exercises' && styles.segmentTextActive]}
            >
              EXERCISES
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segmentBtn, activeTab === 'today' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('today')}
          >
            <Text
              style={[styles.segmentText, activeTab === 'today' && styles.segmentTextActive]}
            >
              TODAY ({todayWorkouts.length})
            </Text>
          </Pressable>
        </View>

        {/* Tab 1: Active / Start Workout */}
        {activeTab === 'active' ? (
          todayLoading && !activeWorkout ? (
            <View style={styles.stateBox}>
              <ActivityIndicator color="#10B981" />
              <Text style={styles.stateText}>Checking today&apos;s workout…</Text>
            </View>
          ) : activeWorkout ? (
            <View style={styles.section}>
              <View style={styles.activeCard}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.activeTitle}>{activeWorkout.name}</Text>
                  <View style={styles.badgeActive}>
                    <Text style={styles.badgeActiveText}>IN PROGRESS</Text>
                  </View>
                </View>
                <Text style={styles.metaLine}>
                  {activeWorkout.workoutType ? `${activeWorkout.workoutType} · ` : ''}
                  {activeWorkout.sets.length} {activeWorkout.sets.length === 1 ? 'set' : 'sets'} logged
                </Text>

                <View style={styles.activeActionRow}>
                  <Pressable
                    style={styles.secondaryBtn}
                    onPress={() => setActiveTab('exercises')}
                    disabled={completing || deletingId !== null}
                  >
                    <Text style={styles.secondaryBtnText}>+ ADD SET</Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.primaryBtn,
                      (completing || deletingId !== null) && styles.disabled,
                    ]}
                    onPress={openCompleteModal}
                    disabled={completing || deletingId !== null}
                  >
                    <Text style={styles.primaryBtnText}>FINISH</Text>
                  </Pressable>
                </View>
              </View>

              <Text style={styles.sectionHeading}>LOGGED SETS</Text>
              {activeWorkout.sets.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.stateTitle}>No sets yet</Text>
                  <Text style={styles.stateText}>
                    Tap + ADD SET to pick an exercise and record your first set.
                  </Text>
                </View>
              ) : (
                <View style={styles.list}>
                  {activeWorkout.sets.map((set) => (
                    <View key={set.id} style={styles.setCard}>
                      <View style={styles.setBadge}>
                        <Text style={styles.setBadgeText}>S{set.setNumber}</Text>
                      </View>
                      <View style={styles.flex}>
                        <Text style={styles.itemName}>{set.exercise.name}</Text>
                        <Text style={styles.itemMeta}>{formatSetMetrics(set)}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              <Pressable
                style={[styles.discardBtn, deletingId !== null && styles.disabled]}
                onPress={() => confirmDeleteWorkout(activeWorkout)}
                disabled={deletingId !== null || completing}
              >
                {deletingId === activeWorkout.id ? (
                  <ActivityIndicator size="small" color="#FCA5A5" />
                ) : (
                  <Text style={styles.deleteText}>DELETE WORKOUT</Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.startCard}>
              <Text style={styles.startTitle}>Start a workout</Text>
              <Text style={styles.startSubtitle}>
                Log sets as you train and finish when you&apos;re done.
              </Text>

              {startError ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{startError}</Text>
                </View>
              ) : null}

              <Text style={styles.fieldLabel}>WORKOUT NAME</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Upper Body Strength"
                placeholderTextColor="#475569"
                value={workoutNameInput}
                onChangeText={setWorkoutNameInput}
                maxLength={120}
                editable={!starting}
              />

              <Text style={styles.fieldLabel}>WORKOUT TYPE</Text>
              <View style={styles.chipWrap}>
                {WORKOUT_TYPE_OPTIONS.map((opt) => {
                  const selected = workoutType === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      style={[styles.chip, selected && styles.chipSelected]}
                      onPress={() => setWorkoutType(opt.value)}
                      disabled={starting}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                style={[styles.startSubmitBtn, starting && styles.disabled]}
                onPress={() => void handleStartWorkout()}
                disabled={starting}
              >
                {starting ? (
                  <ActivityIndicator color="#08090C" />
                ) : (
                  <Text style={styles.primaryBtnText}>START WORKOUT</Text>
                )}
              </Pressable>
            </View>
          )
        ) : null}

        {/* Tab 2: Exercise Catalog */}
        {activeTab === 'exercises' ? (
          <View>
            {activeWorkout ? (
              <View style={styles.contextBanner}>
                <Text style={styles.contextBannerText}>
                  Adding sets to: {activeWorkout.name}
                </Text>
              </View>
            ) : (
              <View style={styles.contextBannerMuted}>
                <Text style={styles.contextBannerMutedText}>
                  Tap an exercise to view details. Start a workout to log sets.
                </Text>
              </View>
            )}

            <TextInput
              style={styles.searchInput}
              placeholder="Search exercises…"
              placeholderTextColor="#475569"
              value={searchInput}
              onChangeText={setSearchInput}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {CATEGORY_OPTIONS.map((opt) => {
                const selected = selectedCategory === opt.value;
                return (
                  <Pressable
                    key={opt.label}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => setSelectedCategory(opt.value)}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {catalogError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{catalogError}</Text>
                <Pressable style={styles.retryBtn} onPress={() => void loadCatalog()}>
                  <Text style={styles.retryText}>RETRY</Text>
                </Pressable>
              </View>
            ) : catalogLoading ? (
              <View style={styles.stateBox}>
                <ActivityIndicator color="#10B981" />
                <Text style={styles.stateText}>Loading exercises…</Text>
              </View>
            ) : exercises.length === 0 ? (
              <View style={styles.stateBox}>
                <Text style={styles.stateTitle}>No exercises found</Text>
                <Text style={styles.stateText}>
                  Try clearing your search or choosing another category.
                </Text>
              </View>
            ) : (
              <View style={styles.list}>
                {exercises.map((exercise) => (
                  <Pressable
                    key={exercise.id}
                    style={styles.itemCard}
                    onPress={() => void openExerciseModal(exercise)}
                  >
                    <View style={styles.cardHeaderRow}>
                      <Text style={styles.itemName}>{exercise.name}</Text>
                      <Text style={styles.categoryBadge}>{exercise.category}</Text>
                    </View>
                    <Text style={styles.itemMeta}>
                      {exercise.muscleGroup}
                      {exercise.equipment ? ` · ${exercise.equipment}` : ''}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ) : null}

        {/* Tab 3: Today's Workouts */}
        {activeTab === 'today' ? (
          <View>
            {todayError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{todayError}</Text>
                <Pressable style={styles.retryBtn} onPress={() => void loadToday(timeZone)}>
                  <Text style={styles.retryText}>RETRY</Text>
                </Pressable>
              </View>
            ) : todayLoading ? (
              <View style={styles.stateBox}>
                <ActivityIndicator color="#10B981" />
                <Text style={styles.stateText}>Loading today&apos;s workouts…</Text>
              </View>
            ) : todayWorkouts.length === 0 ? (
              <View style={styles.stateBox}>
                <Text style={styles.stateTitle}>No workouts logged today</Text>
                <Text style={styles.stateText}>
                  Start a workout to track your sets and complete today&apos;s session.
                </Text>
                <Pressable
                  style={styles.retryBtn}
                  onPress={() => setActiveTab('active')}
                >
                  <Text style={styles.retryText}>START WORKOUT</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.list}>
                {todayWorkouts.map((workout) => {
                  const isDeleting = deletingId === workout.id;
                  const isCompleted = workout.status === 'COMPLETED';
                  const isInProgress = workout.status === 'IN_PROGRESS';

                  return (
                    <View key={workout.id} style={styles.historyCard}>
                      <Pressable
                        style={styles.flex}
                        onPress={() => void openWorkoutDetail(workout)}
                      >
                        <View style={styles.cardHeaderRow}>
                          <Text style={styles.itemName}>{workout.name}</Text>
                          <View
                            style={[
                              styles.statusPill,
                              isCompleted && styles.statusPillDone,
                              isInProgress && styles.statusPillActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusPillText,
                                isCompleted && styles.statusPillTextDone,
                                isInProgress && styles.statusPillTextActive,
                              ]}
                            >
                              {formatStatusLabel(workout.status)}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.itemMeta}>
                          {workout.workoutType ?? 'Workout'}
                          {workout.durationMinutes !== null
                            ? ` · ${workout.durationMinutes} min`
                            : ''}
                          {' · Tap for details'}
                        </Text>
                      </Pressable>

                      <Pressable
                        style={[styles.deleteBtn, isDeleting && styles.disabled]}
                        onPress={() => confirmDeleteWorkout(workout)}
                        disabled={deletingId !== null}
                      >
                        {isDeleting ? (
                          <ActivityIndicator size="small" color="#FCA5A5" />
                        ) : (
                          <Text style={styles.deleteText}>DELETE</Text>
                        )}
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Exercise Modal: Add Set (if activeWorkout) or Exercise Detail */}
      <Modal
        visible={selectedExercise !== null}
        animationType="slide"
        transparent
        onRequestClose={closeExerciseModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {selectedExercise ? (
              <>
                <Text style={styles.modalTitle}>{selectedExercise.name}</Text>
                <Text style={styles.itemMeta}>
                  {selectedExercise.category} · {selectedExercise.muscleGroup}
                  {selectedExercise.equipment ? ` · ${selectedExercise.equipment}` : ''}
                </Text>
                {exerciseDetailLoading ? (
                  <Text style={styles.detailHint}>Loading exercise details…</Text>
                ) : selectedExercise.description ? (
                  <Text style={styles.descriptionText}>{selectedExercise.description}</Text>
                ) : null}

                {addSetError ? (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{addSetError}</Text>
                  </View>
                ) : null}

                {activeWorkout ? (
                  <>
                    <View style={styles.inputGridRow}>
                      <View style={styles.gridCol}>
                        <Text style={styles.modalLabel}>SET #</Text>
                        <TextInput
                          style={styles.modalInput}
                          value={setNumberInput}
                          onChangeText={setSetNumberInput}
                          keyboardType="number-pad"
                          editable={!addingSet}
                        />
                      </View>
                      <View style={styles.gridCol}>
                        <Text style={styles.modalLabel}>REPS</Text>
                        <TextInput
                          style={styles.modalInput}
                          value={repsInput}
                          onChangeText={setRepsInput}
                          placeholder="—"
                          placeholderTextColor="#475569"
                          keyboardType="number-pad"
                          editable={!addingSet}
                        />
                      </View>
                    </View>

                    <View style={styles.inputGridRow}>
                      <View style={styles.gridCol}>
                        <Text style={styles.modalLabel}>WEIGHT (KG)</Text>
                        <TextInput
                          style={styles.modalInput}
                          value={weightKgInput}
                          onChangeText={setWeightKgInput}
                          placeholder="0 / BW"
                          placeholderTextColor="#475569"
                          keyboardType="decimal-pad"
                          editable={!addingSet}
                        />
                      </View>
                      <View style={styles.gridCol}>
                        <Text style={styles.modalLabel}>DURATION (SEC)</Text>
                        <TextInput
                          style={styles.modalInput}
                          value={durationSecondsInput}
                          onChangeText={setDurationSecondsInput}
                          placeholder="—"
                          placeholderTextColor="#475569"
                          keyboardType="number-pad"
                          editable={!addingSet}
                        />
                      </View>
                    </View>

                    <View style={styles.modalActions}>
                      <Pressable
                        style={styles.cancelBtn}
                        onPress={closeExerciseModal}
                        disabled={addingSet}
                      >
                        <Text style={styles.cancelText}>CANCEL</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.primaryModalBtn, addingSet && styles.disabled]}
                        onPress={() => void handleAddSet()}
                        disabled={addingSet}
                      >
                        {addingSet ? (
                          <ActivityIndicator color="#08090C" />
                        ) : (
                          <Text style={styles.primaryBtnText}>ADD SET</Text>
                        )}
                      </Pressable>
                    </View>
                  </>
                ) : (
                  <View style={styles.modalActions}>
                    <Pressable style={styles.cancelBtn} onPress={closeExerciseModal}>
                      <Text style={styles.cancelText}>CLOSE</Text>
                    </Pressable>
                    <Pressable
                      style={styles.primaryModalBtn}
                      onPress={() => {
                        closeExerciseModal();
                        setActiveTab('active');
                      }}
                    >
                      <Text style={styles.primaryBtnText}>START A WORKOUT</Text>
                    </Pressable>
                  </View>
                )}
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Complete Workout Modal */}
      <Modal
        visible={completeModalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeCompleteModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Finish Workout</Text>
            <Text style={styles.itemMeta}>
              {activeWorkout ? `${activeWorkout.name} · ${activeWorkout.sets.length} sets` : ''}
            </Text>

            {completeError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{completeError}</Text>
              </View>
            ) : null}

            <Text style={styles.modalLabel}>DURATION (MINUTES, OPTIONAL)</Text>
            <TextInput
              style={styles.modalInput}
              value={durationMinutesInput}
              onChangeText={setDurationMinutesInput}
              placeholder="e.g. 45"
              placeholderTextColor="#475569"
              keyboardType="number-pad"
              editable={!completing}
            />

            <Text style={styles.modalLabel}>NOTES (OPTIONAL)</Text>
            <TextInput
              style={[styles.modalInput, styles.notesInput]}
              value={workoutNotesInput}
              onChangeText={setWorkoutNotesInput}
              placeholder="How did the session feel?"
              placeholderTextColor="#475569"
              multiline
              maxLength={1000}
              editable={!completing}
            />

            <View style={styles.modalActions}>
              <Pressable
                style={styles.cancelBtn}
                onPress={closeCompleteModal}
                disabled={completing}
              >
                <Text style={styles.cancelText}>CANCEL</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryModalBtn, completing && styles.disabled]}
                onPress={() => void handleCompleteWorkout()}
                disabled={completing}
              >
                {completing ? (
                  <ActivityIndicator color="#08090C" />
                ) : (
                  <Text style={styles.primaryBtnText}>COMPLETE</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Workout Detail Modal */}
      <Modal
        visible={detailModalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeWorkoutDetail}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, styles.detailModalCard]}>
            {detailWorkout ? (
              <>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.modalTitle}>{detailWorkout.name}</Text>
                  <Text style={styles.categoryBadge}>
                    {formatStatusLabel(detailWorkout.status)}
                  </Text>
                </View>
                <Text style={styles.itemMeta}>
                  {detailWorkout.workoutType ?? 'Workout'}
                  {detailWorkout.durationMinutes !== null
                    ? ` · ${detailWorkout.durationMinutes} min`
                    : ''}
                </Text>

                {detailWorkout.notes ? (
                  <Text style={styles.descriptionText}>{detailWorkout.notes}</Text>
                ) : null}

                {detailError ? (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{detailError}</Text>
                  </View>
                ) : detailLoading ? (
                  <View style={styles.stateBox}>
                    <ActivityIndicator color="#10B981" />
                    <Text style={styles.stateText}>Loading sets…</Text>
                  </View>
                ) : detailWorkout.sets.length === 0 ? (
                  <Text style={styles.detailHint}>No sets recorded for this workout.</Text>
                ) : (
                  <ScrollView style={styles.detailSetsScroll}>
                    <View style={styles.list}>
                      {detailWorkout.sets.map((set) => (
                        <View key={set.id} style={styles.setCard}>
                          <View style={styles.setBadge}>
                            <Text style={styles.setBadgeText}>S{set.setNumber}</Text>
                          </View>
                          <View style={styles.flex}>
                            <Text style={styles.itemName}>{set.exercise.name}</Text>
                            <Text style={styles.itemMeta}>{formatSetMetrics(set)}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  </ScrollView>
                )}

                <View style={styles.modalActions}>
                  <Pressable style={styles.cancelBtn} onPress={closeWorkoutDetail}>
                    <Text style={styles.cancelText}>CLOSE</Text>
                  </Pressable>
                  {detailWorkout.status === 'IN_PROGRESS' ? (
                    <Pressable
                      style={styles.primaryModalBtn}
                      onPress={() => {
                        setActiveWorkout(detailWorkout);
                        closeWorkoutDetail();
                        setActiveTab('active');
                      }}
                    >
                      <Text style={styles.primaryBtnText}>RESUME</Text>
                    </Pressable>
                  ) : null}
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#08090C' },
  flex: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 32 },
  header: { paddingTop: 12, paddingBottom: 14 },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 2,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  subtitle: { fontSize: 13, fontWeight: '500', color: '#64748B' },
  summaryStrip: {
    flexDirection: 'row',
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 14,
    paddingVertical: 12,
    marginBottom: 14,
  },
  summaryCell: { flex: 1, alignItems: 'center' },
  summaryDivider: { width: 1, backgroundColor: '#181E2B' },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#64748B',
    marginBottom: 4,
  },
  summaryValue: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  summaryValueSmall: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  summaryAccent: { color: '#10B981' },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#06281E',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  successText: { flex: 1, fontSize: 13, color: '#A7F3D0', lineHeight: 18 },
  dismissText: { fontSize: 10, fontWeight: '800', letterSpacing: 1, color: '#10B981' },
  segmentedRow: {
    flexDirection: 'row',
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: '#10B981' },
  segmentText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: '#64748B',
  },
  segmentTextActive: { color: '#08090C' },
  section: { gap: 12 },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: '#10B981',
    marginTop: 4,
  },
  activeCard: {
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 14,
    padding: 16,
  },
  activeTitle: { fontSize: 19, fontWeight: '800', color: '#FFFFFF', flexShrink: 1 },
  metaLine: { fontSize: 13, color: '#94A3B8', marginTop: 4, marginBottom: 14 },
  badgeActive: {
    backgroundColor: '#06281E',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeActiveText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, color: '#10B981' },
  activeActionRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#181E2B',
    backgroundColor: '#08090C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 12, fontWeight: '800', letterSpacing: 1.2, color: '#FFFFFF' },
  primaryBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 12, fontWeight: '800', letterSpacing: 1.4, color: '#08090C' },
  startCard: {
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 14,
    padding: 18,
  },
  startTitle: { fontSize: 19, fontWeight: '800', color: '#FFFFFF', marginBottom: 4 },
  startSubtitle: { fontSize: 13, color: '#64748B', marginBottom: 10, lineHeight: 19 },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#64748B',
    marginTop: 12,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#08090C',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#FFFFFF',
  },
  startSubmitBtn: {
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  contextBanner: {
    backgroundColor: '#06281E',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  contextBannerText: { fontSize: 12, fontWeight: '700', color: '#A7F3D0' },
  contextBannerMuted: {
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  contextBannerMutedText: { fontSize: 12, color: '#64748B' },
  searchInput: {
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 10,
  },
  chipRow: { gap: 8, paddingBottom: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: '#08090C',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipSelected: { borderColor: '#10B981', backgroundColor: '#06281E' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#CBD5E1' },
  chipTextSelected: { color: '#10B981' },
  list: { gap: 10, marginTop: 4 },
  itemCard: {
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 14,
    padding: 14,
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 14,
    padding: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  itemName: { fontSize: 15, fontWeight: '700', color: '#FFFFFF', flexShrink: 1 },
  itemMeta: { fontSize: 12, color: '#94A3B8' },
  categoryBadge: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#10B981',
  },
  statusPill: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#181E2B',
    backgroundColor: '#08090C',
  },
  statusPillDone: { borderColor: '#10B981', backgroundColor: '#06281E' },
  statusPillActive: { borderColor: '#F59E0B', backgroundColor: '#241A08' },
  statusPillText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.7, color: '#94A3B8' },
  statusPillTextDone: { color: '#10B981' },
  statusPillTextActive: { color: '#FBBF24' },
  setCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 12,
    padding: 12,
  },
  setBadge: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#06281E',
    borderWidth: 1,
    borderColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  setBadgeText: { fontSize: 11, fontWeight: '800', color: '#10B981' },
  emptyCard: {
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
  },
  discardBtn: {
    marginTop: 4,
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#7F1D1D',
    backgroundColor: '#1F1215',
  },
  deleteBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#7F1D1D',
    backgroundColor: '#1F1215',
    minWidth: 66,
    alignItems: 'center',
  },
  deleteText: { fontSize: 10, fontWeight: '800', letterSpacing: 1, color: '#FCA5A5' },
  stateBox: { paddingVertical: 40, alignItems: 'center', paddingHorizontal: 20 },
  stateTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginBottom: 6 },
  stateText: { fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 6 },
  errorBox: {
    backgroundColor: '#1F1215',
    borderWidth: 1,
    borderColor: '#7F1D1D',
    borderRadius: 12,
    padding: 12,
    marginVertical: 8,
  },
  errorText: { fontSize: 13, color: '#FCA5A5', lineHeight: 18 },
  retryBtn: {
    marginTop: 12,
    alignSelf: 'flex-start',
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  retryText: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, color: '#08090C' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#0E1118',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: '#181E2B',
    padding: 24,
  },
  detailModalCard: { maxHeight: '80%' },
  detailSetsScroll: { maxHeight: 280, marginTop: 12 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', flexShrink: 1, marginBottom: 4 },
  detailHint: { fontSize: 12, color: '#64748B', marginTop: 8 },
  descriptionText: { fontSize: 13, color: '#CBD5E1', lineHeight: 19, marginTop: 10 },
  modalLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#64748B',
    marginTop: 14,
    marginBottom: 8,
  },
  inputGridRow: { flexDirection: 'row', gap: 12 },
  gridCol: { flex: 1 },
  modalInput: {
    backgroundColor: '#08090C',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  notesInput: { minHeight: 76, textAlignVertical: 'top' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 22 },
  cancelBtn: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#181E2B',
    backgroundColor: '#08090C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontSize: 12, fontWeight: '700', letterSpacing: 1.2, color: '#CBD5E1' },
  primaryModalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  disabled: { opacity: 0.65 },
});
