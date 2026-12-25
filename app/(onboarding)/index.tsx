import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { useOnboarding } from '@/context/OnboardingContext';
import { ApiError, getUserFriendlyErrorMessage } from '@/lib/api';
import { createGoal, type GoalType } from '@/lib/goals';
import { buildStarterGoalTargets, getDeviceTimeZone } from '@/lib/onboarding';
import {
  saveProfile,
  type ActivityLevel,
  type DietType,
  type Gender,
} from '@/lib/profile';

const TOTAL_STEPS = 6;

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
  { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
];

const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; hint: string }[] = [
  { value: 'SEDENTARY', label: 'Sedentary', hint: 'Mostly sitting / desk study' },
  { value: 'LIGHT', label: 'Lightly Active', hint: 'Light walking or 1–2 sessions/week' },
  { value: 'MODERATE', label: 'Moderately Active', hint: '3–4 workouts/week' },
  { value: 'ACTIVE', label: 'Active', hint: '5+ workouts or daily sports' },
  { value: 'VERY_ACTIVE', label: 'Very Active', hint: 'Intense daily training' },
];

const DIET_OPTIONS: { value: DietType; label: string }[] = [
  { value: 'VEGETARIAN', label: 'Vegetarian' },
  { value: 'EGGETARIAN', label: 'Eggetarian' },
  { value: 'NON_VEGETARIAN', label: 'Non-Vegetarian' },
  { value: 'VEGAN', label: 'Vegan' },
];

const GOAL_OPTIONS: { value: GoalType; icon: string; label: string; hint: string }[] = [
  { value: 'MUSCLE_GAIN', icon: '💪', label: 'Muscle Gain', hint: 'Build lean size & strength' },
  { value: 'FAT_LOSS', icon: '🔥', label: 'Fat Loss', hint: 'Cut fat while keeping muscle' },
  { value: 'MAINTENANCE', icon: '⚖️', label: 'Maintenance', hint: 'Stay consistent & steady' },
  { value: 'GENERAL_FITNESS', icon: '🏃', label: 'General Fitness', hint: 'Feel fitter every day' },
];

function parseDateParts(dayStr: string, monthStr: string, yearStr: string): string | null | 'INVALID' {
  const hasAny = dayStr.trim() || monthStr.trim() || yearStr.trim();
  if (!hasAny) {
    return null;
  }

  const day = Number(dayStr);
  const month = Number(monthStr);
  const year = Number(yearStr);
  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) {
    return 'INVALID';
  }

  const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    return 'INVALID';
  }

  const currentYear = new Date().getUTCFullYear();
  if (year < currentYear - 120 || year > currentYear - 10) {
    return 'INVALID';
  }

  return iso;
}

export default function OnboardingScreen() {
  const { user, signOut, refreshUser } = useAuth();
  const { profile, activeGoal, markOnboardingComplete } = useOnboarding();

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Screen 2: Basic info (persisted to User.name via PUT /v1/profile)
  const [name, setName] = useState(user?.name ?? '');
  const initialDob = profile?.dateOfBirth ? profile.dateOfBirth.split('-') : ['', '', ''];
  const [dobYear, setDobYear] = useState(initialDob[0] ?? '');
  const [dobMonth, setDobMonth] = useState(initialDob[1] ?? '');
  const [dobDay, setDobDay] = useState(initialDob[2] ?? '');
  const [gender, setGender] = useState<Gender | null>(profile?.gender ?? null);

  // Screen 3: Body
  const [heightInput, setHeightInput] = useState(profile?.heightCm ? String(profile.heightCm) : '');
  const [weightInput, setWeightInput] = useState(profile?.weightKg ? String(profile.weightKg) : '');

  // Screen 4: Lifestyle
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile?.activityLevel ?? 'MODERATE',
  );
  const [dietType, setDietType] = useState<DietType | null>(profile?.dietType ?? null);
  const [hasMessAccess, setHasMessAccess] = useState<boolean>(profile?.hasMessAccess ?? false);
  const [budgetInput, setBudgetInput] = useState(
    profile?.dailyFoodBudgetInr !== null && profile?.dailyFoodBudgetInr !== undefined
      ? String(profile.dailyFoodBudgetInr)
      : '',
  );

  // Screen 5: Goal
  const [goalType, setGoalType] = useState<GoalType | null>(activeGoal?.goalType ?? null);
  const [targetWeightInput, setTargetWeightInput] = useState(
    activeGoal?.targetWeightKg ? String(activeGoal.targetWeightKg) : '',
  );

  const timezone = profile?.timezone ?? getDeviceTimeZone();

  const starterTargets = useMemo(() => {
    const parsedWeight = Number(weightInput);
    if (!goalType || !Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      return null;
    }
    return buildStarterGoalTargets({
      weightKg: parsedWeight,
      activityLevel,
      goalType,
    });
  }, [activityLevel, goalType, weightInput]);

  function handleNext() {
    setError(null);

    if (step === 1) {
      const dob = parseDateParts(dobDay, dobMonth, dobYear);
      if (dob === 'INVALID') {
        setError('Enter a valid date of birth (DD / MM / YYYY) or leave it blank.');
        return;
      }
    }

    if (step === 2) {
      const height = Number(heightInput);
      const weight = Number(weightInput);
      if (!Number.isFinite(height) || height < 50 || height > 250) {
        setError('Enter a valid height in cm (between 50 and 250).');
        return;
      }
      if (!Number.isFinite(weight) || weight < 25 || weight > 300) {
        setError('Enter a valid weight in kg (between 25 and 300).');
        return;
      }
    }

    if (step === 3) {
      if (!dietType) {
        setError('Select your diet preference to continue.');
        return;
      }
      if (budgetInput.trim().length > 0) {
        const budget = Number(budgetInput);
        if (!Number.isInteger(budget) || budget < 0 || budget > 100000) {
          setError('Daily food budget must be a non-negative whole number in ₹.');
          return;
        }
      }
    }

    if (step === 4) {
      if (!activeGoal && !goalType) {
        setError('Select a goal to personalize your Fitzy plan.');
        return;
      }
      if (targetWeightInput.trim().length > 0) {
        const tw = Number(targetWeightInput);
        if (!Number.isFinite(tw) || tw < 25 || tw > 300) {
          setError('Target weight must be between 25 and 300 kg.');
          return;
        }
      }
    }

    setStep((prev) => Math.min(prev + 1, TOTAL_STEPS - 1));
  }

  function handleBack() {
    setError(null);
    setStep((prev) => Math.max(prev - 1, 0));
  }

  async function handleFinish() {
    setError(null);
    setSubmitting(true);

    try {
      const dob = parseDateParts(dobDay, dobMonth, dobYear);
      const heightCm = Number(heightInput);
      const weightKg = Number(weightInput);
      const dailyFoodBudgetInr =
        budgetInput.trim().length > 0 ? Number(budgetInput) : null;

      const trimmedName = name.trim();
      const savedProfile = await saveProfile({
        ...(trimmedName.length > 0 ? { name: trimmedName } : {}),
        dateOfBirth: dob === 'INVALID' ? null : dob,
        gender,
        heightCm,
        weightKg,
        activityLevel,
        dietType,
        hasMessAccess,
        dailyFoodBudgetInr,
        timezone,
      });

      if (trimmedName.length > 0) {
        await refreshUser();
      }

      // Avoid creating duplicate active goals when only the profile was incomplete.
      let finalGoal = activeGoal;
      if (!finalGoal) {
        const selectedGoal = goalType ?? 'GENERAL_FITNESS';
        const targets = buildStarterGoalTargets({
          weightKg,
          activityLevel,
          goalType: selectedGoal,
        });
        const targetWeightKg =
          targetWeightInput.trim().length > 0 ? Number(targetWeightInput) : null;

        finalGoal = await createGoal({
          goalType: selectedGoal,
          targetWeightKg,
          ...targets,
          isActive: true,
        });
      }

      markOnboardingComplete(savedProfile, finalGoal);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setError(getUserFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const progressPercent = ((step + 1) / TOTAL_STEPS) * 100;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {step === 0 ? (
            <View style={styles.centerBlock}>
              <Text style={styles.eyebrow}>FITZY SETUP</Text>
              <Text style={styles.heroTitle}>LET&apos;S BUILD YOUR{'\n'}FITZY PLAN</Text>
              <Text style={styles.bodyText}>
                We&apos;ll use a few details to personalize your nutrition, training, and daily
                recommendations.
              </Text>
            </View>
          ) : null}

          {step === 1 ? (
            <View>
              <Text style={styles.eyebrow}>STEP 2 OF 6</Text>
              <Text style={styles.title}>Basic details</Text>
              <Text style={styles.subtitle}>Helps personalize your experience.</Text>

              <Text style={styles.label}>NAME</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Your name"
                placeholderTextColor="#475569"
                autoCapitalize="words"
              />

              <Text style={styles.label}>DATE OF BIRTH (OPTIONAL)</Text>
              <View style={styles.dobRow}>
                <TextInput
                  style={[styles.input, styles.dobField]}
                  value={dobDay}
                  onChangeText={(t) => setDobDay(t.replace(/\D/g, '').slice(0, 2))}
                  placeholder="DD"
                  placeholderTextColor="#475569"
                  keyboardType="number-pad"
                />
                <TextInput
                  style={[styles.input, styles.dobField]}
                  value={dobMonth}
                  onChangeText={(t) => setDobMonth(t.replace(/\D/g, '').slice(0, 2))}
                  placeholder="MM"
                  placeholderTextColor="#475569"
                  keyboardType="number-pad"
                />
                <TextInput
                  style={[styles.input, styles.dobYearField]}
                  value={dobYear}
                  onChangeText={(t) => setDobYear(t.replace(/\D/g, '').slice(0, 4))}
                  placeholder="YYYY"
                  placeholderTextColor="#475569"
                  keyboardType="number-pad"
                />
              </View>

              <Text style={styles.label}>GENDER (OPTIONAL)</Text>
              <View style={styles.chipWrap}>
                {GENDER_OPTIONS.map((option) => {
                  const selected = gender === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      style={[styles.chip, selected && styles.chipSelected]}
                      onPress={() => setGender(selected ? null : option.value)}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {step === 2 ? (
            <View>
              <Text style={styles.eyebrow}>STEP 3 OF 6</Text>
              <Text style={styles.title}>Your body</Text>
              <Text style={styles.subtitle}>Used to estimate practical daily targets.</Text>

              <Text style={styles.label}>HEIGHT (CM)</Text>
              <TextInput
                style={styles.input}
                value={heightInput}
                onChangeText={setHeightInput}
                placeholder="e.g. 178"
                placeholderTextColor="#475569"
                keyboardType="decimal-pad"
              />

              <Text style={styles.label}>CURRENT WEIGHT (KG)</Text>
              <TextInput
                style={styles.input}
                value={weightInput}
                onChangeText={setWeightInput}
                placeholder="e.g. 68"
                placeholderTextColor="#475569"
                keyboardType="decimal-pad"
              />
            </View>
          ) : null}

          {step === 3 ? (
            <View>
              <Text style={styles.eyebrow}>STEP 4 OF 6</Text>
              <Text style={styles.title}>Lifestyle &amp; food</Text>
              <Text style={styles.subtitle}>So Fitzy fits your hostel, mess, and budget.</Text>

              <Text style={styles.label}>ACTIVITY LEVEL</Text>
              <View style={styles.stackList}>
                {ACTIVITY_OPTIONS.map((option) => {
                  const selected = activityLevel === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      style={[styles.optionCard, selected && styles.optionCardSelected]}
                      onPress={() => setActivityLevel(option.value)}
                    >
                      <Text style={[styles.optionTitle, selected && styles.optionTitleSelected]}>
                        {option.label}
                      </Text>
                      <Text style={styles.optionHint}>{option.hint}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>DIET TYPE</Text>
              <View style={styles.chipWrap}>
                {DIET_OPTIONS.map((option) => {
                  const selected = dietType === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      style={[styles.chip, selected && styles.chipSelected]}
                      onPress={() => setDietType(option.value)}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>HOSTEL MESS ACCESS</Text>
              <View style={styles.chipWrap}>
                <Pressable
                  style={[styles.chip, hasMessAccess && styles.chipSelected]}
                  onPress={() => setHasMessAccess(true)}
                >
                  <Text style={[styles.chipText, hasMessAccess && styles.chipTextSelected]}>
                    Yes, I eat at a mess
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.chip, !hasMessAccess && styles.chipSelected]}
                  onPress={() => setHasMessAccess(false)}
                >
                  <Text style={[styles.chipText, !hasMessAccess && styles.chipTextSelected]}>
                    No mess access
                  </Text>
                </Pressable>
              </View>

              <Text style={styles.label}>DAILY FOOD BUDGET (₹, OPTIONAL)</Text>
              <TextInput
                style={styles.input}
                value={budgetInput}
                onChangeText={(t) => setBudgetInput(t.replace(/\D/g, ''))}
                placeholder="e.g. 200"
                placeholderTextColor="#475569"
                keyboardType="number-pad"
              />
            </View>
          ) : null}

          {step === 4 ? (
            <View>
              <Text style={styles.eyebrow}>STEP 5 OF 6</Text>
              <Text style={styles.title}>WHAT ARE YOU{'\n'}WORKING TOWARD?</Text>
              <Text style={styles.subtitle}>
                {activeGoal
                  ? 'You already have an active goal — we will keep it when saving your profile.'
                  : 'Pick your primary focus right now.'}
              </Text>

              {!activeGoal ? (
                <>
                  <View style={styles.stackList}>
                    {GOAL_OPTIONS.map((option) => {
                      const selected = goalType === option.value;
                      return (
                        <Pressable
                          key={option.value}
                          style={[styles.optionCard, selected && styles.optionCardSelected]}
                          onPress={() => setGoalType(option.value)}
                        >
                          <Text
                            style={[styles.optionTitle, selected && styles.optionTitleSelected]}
                          >
                            {option.icon} {option.label}
                          </Text>
                          <Text style={styles.optionHint}>{option.hint}</Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={styles.label}>TARGET WEIGHT (KG, OPTIONAL)</Text>
                  <TextInput
                    style={styles.input}
                    value={targetWeightInput}
                    onChangeText={setTargetWeightInput}
                    placeholder="e.g. 72"
                    placeholderTextColor="#475569"
                    keyboardType="decimal-pad"
                  />

                  {starterTargets ? (
                    <View style={styles.summaryCard}>
                      <Text style={styles.summaryHeading}>STARTER DAILY TARGETS</Text>
                      <Text style={styles.summaryValue}>
                        {starterTargets.targetCalories} kcal · {starterTargets.targetProteinG}g
                        protein
                      </Text>
                      <Text style={styles.summarySub}>
                        {starterTargets.targetCarbsG}g carbs · {starterTargets.targetFatG}g fat
                      </Text>
                    </View>
                  ) : null}
                </>
              ) : (
                <View style={styles.summaryCard}>
                  <Text style={styles.summaryHeading}>CURRENT ACTIVE GOAL</Text>
                  <Text style={styles.summaryValue}>
                    {activeGoal.targetCalories} kcal · {activeGoal.targetProteinG}g protein
                  </Text>
                  <Text style={styles.summarySub}>
                    {activeGoal.goalType.replaceAll('_', ' ')}
                  </Text>
                </View>
              )}
            </View>
          ) : null}

          {step === 5 ? (
            <View style={styles.centerBlock}>
              <Text style={styles.eyebrow}>ALL SET{name.trim() ? `, ${name.trim().toUpperCase()}` : ''}</Text>
              <Text style={styles.heroTitle}>YOUR FITZY PLAN{'\n'}IS READY</Text>
              <Text style={styles.bodyText}>
                We&apos;ll use your profile and goal to personalize your day.
              </Text>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryHeading}>SNAPSHOT</Text>
                <Text style={styles.summaryValue}>
                  {heightInput} cm · {weightInput} kg
                </Text>
                <Text style={styles.summarySub}>
                  {DIET_OPTIONS.find((d) => d.value === dietType)?.label ?? 'Diet unset'} ·{' '}
                  {hasMessAccess ? 'Mess access' : 'No mess'} · {timezone}
                </Text>
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {step === 0 ? (
            <Pressable style={styles.primaryButton} onPress={handleNext}>
              <Text style={styles.primaryButtonText}>LET&apos;S GO</Text>
            </Pressable>
          ) : step < TOTAL_STEPS - 1 ? (
            <View style={styles.footerRow}>
              <Pressable style={styles.secondaryButton} onPress={handleBack}>
                <Text style={styles.secondaryButtonText}>BACK</Text>
              </Pressable>
              <Pressable style={[styles.primaryButton, styles.flex]} onPress={handleNext}>
                <Text style={styles.primaryButtonText}>CONTINUE</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.footerRow}>
              <Pressable
                style={styles.secondaryButton}
                onPress={handleBack}
                disabled={submitting}
              >
                <Text style={styles.secondaryButtonText}>BACK</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryButton, styles.flex, submitting && styles.disabled]}
                onPress={() => void handleFinish()}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#08090C" />
                ) : (
                  <Text style={styles.primaryButtonText}>START FITZY</Text>
                )}
              </Pressable>
            </View>
          )}

          {step === 0 ? (
            <Pressable style={styles.signOutLink} onPress={() => void signOut()}>
              <Text style={styles.signOutText}>Use a different account</Text>
            </Pressable>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#08090C' },
  flex: { flex: 1 },
  progressTrack: {
    height: 3,
    backgroundColor: '#181E2B',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#10B981',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
  },
  centerBlock: {
    flex: 1,
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2.5,
    color: '#10B981',
    marginBottom: 12,
  },
  heroTitle: {
    fontSize: 34,
    fontWeight: '900',
    lineHeight: 40,
    color: '#FFFFFF',
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 24,
    lineHeight: 20,
  },
  bodyText: {
    fontSize: 16,
    color: '#94A3B8',
    lineHeight: 24,
    marginBottom: 24,
  },
  errorBox: {
    backgroundColor: '#1F1215',
    borderWidth: 1,
    borderColor: '#7F1D1D',
    borderRadius: 10,
    padding: 12,
    marginBottom: 18,
  },
  errorText: {
    fontSize: 13,
    color: '#FCA5A5',
    lineHeight: 18,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#64748B',
    marginTop: 14,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
    color: '#FFFFFF',
  },
  dobRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dobField: {
    flex: 1,
    textAlign: 'center',
  },
  dobYearField: {
    flex: 1.5,
    textAlign: 'center',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  chipSelected: {
    borderColor: '#10B981',
    backgroundColor: '#06281E',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  chipTextSelected: {
    color: '#10B981',
  },
  stackList: {
    gap: 10,
  },
  optionCard: {
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 14,
    padding: 15,
  },
  optionCardSelected: {
    borderColor: '#10B981',
    backgroundColor: '#06281E',
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  optionTitleSelected: {
    color: '#10B981',
  },
  optionHint: {
    fontSize: 13,
    color: '#64748B',
  },
  summaryCard: {
    marginTop: 20,
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 14,
    padding: 16,
  },
  summaryHeading: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: '#10B981',
    marginBottom: 6,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  summarySub: {
    fontSize: 13,
    color: '#64748B',
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#181E2B',
    backgroundColor: '#08090C',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 12,
  },
  primaryButton: {
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  primaryButtonText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.8,
    color: '#08090C',
  },
  secondaryButton: {
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  secondaryButtonText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: '#CBD5E1',
  },
  disabled: {
    opacity: 0.7,
  },
  signOutLink: {
    alignItems: 'center',
    marginTop: 14,
  },
  signOutText: {
    fontSize: 13,
    color: '#64748B',
  },
});
