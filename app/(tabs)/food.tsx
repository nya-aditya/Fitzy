import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import {
  getDailyStats,
  getLocalDateString,
  type DailyStatsSummary,
} from '@/lib/dailyStats';
import {
  createFoodLog,
  deleteFoodLog,
  listFoodLogs,
  type FoodLogItem,
  type MealType,
} from '@/lib/foodLogs';
import { getFoodById, listFoods, type FoodItem } from '@/lib/foods';
import { DEFAULT_TIMEZONE } from '@/lib/onboarding';
import { getProfile, type DietType } from '@/lib/profile';

type FoodViewTab = 'catalog' | 'today';

const CATEGORY_OPTIONS: { value: string | undefined; label: string }[] = [
  { value: undefined, label: 'All' },
  { value: 'protein', label: 'Protein' },
  { value: 'meal', label: 'Meals' },
  { value: 'staple', label: 'Staples' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'legumes', label: 'Legumes' },
  { value: 'fruit', label: 'Fruit' },
  { value: 'snack', label: 'Snacks' },
];

const DIET_OPTIONS: { value: DietType | undefined; label: string }[] = [
  { value: undefined, label: 'Any diet' },
  { value: 'VEGETARIAN', label: 'Veg' },
  { value: 'EGGETARIAN', label: 'Egg' },
  { value: 'NON_VEGETARIAN', label: 'Non-Veg' },
  { value: 'VEGAN', label: 'Vegan' },
];

const MEAL_TYPE_OPTIONS: { value: MealType; label: string }[] = [
  { value: 'BREAKFAST', label: 'Breakfast' },
  { value: 'LUNCH', label: 'Lunch' },
  { value: 'DINNER', label: 'Dinner' },
  { value: 'SNACK', label: 'Snack' },
];

function getDefaultMealType(): MealType {
  const hour = new Date().getHours();
  if (hour < 11) return 'BREAKFAST';
  if (hour < 16) return 'LUNCH';
  if (hour < 19) return 'SNACK';
  return 'DINNER';
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10);
}

export default function FoodScreen() {
  const [activeTab, setActiveTab] = useState<FoodViewTab>('catalog');
  const [timeZone, setTimeZone] = useState<string>(DEFAULT_TIMEZONE);
  const [todayDate, setTodayDate] = useState<string>(() => getLocalDateString(DEFAULT_TIMEZONE));

  // Catalog state
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>(undefined);
  const [selectedDiet, setSelectedDiet] = useState<DietType | undefined>(undefined);
  const [underFiftyOnly, setUnderFiftyOnly] = useState(false);

  // Today logs & stats state
  const [logs, setLogs] = useState<FoodLogItem[]>([]);
  const [stats, setStats] = useState<DailyStatsSummary | null>(null);
  const [todayLoading, setTodayLoading] = useState(true);
  const [todayError, setTodayError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Feedback banner
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Log food modal state
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [mealType, setMealType] = useState<MealType>(getDefaultMealType);
  const [quantityInput, setQuantityInput] = useState('1');
  const [logging, setLogging] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);

  const catalogReqRef = useRef(0);
  const todayReqRef = useRef(0);
  const detailReqRef = useRef(0);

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
      const items = await listFoods({
        search: debouncedSearch || undefined,
        category: selectedCategory,
        dietType: selectedDiet,
        maxCostInr: underFiftyOnly ? 50 : undefined,
      });

      if (reqId !== catalogReqRef.current) {
        return;
      }
      setFoods(items);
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
  }, [debouncedSearch, selectedCategory, selectedDiet, underFiftyOnly]);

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

      const [dailyLogs, dailyStats] = await Promise.all([
        listFoodLogs(dateStr),
        getDailyStats(dateStr),
      ]);

      if (reqId !== todayReqRef.current) {
        return;
      }

      setLogs(dailyLogs);
      setStats(dailyStats);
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

  const groupedLogs = useMemo(() => {
    const groups: Record<MealType, FoodLogItem[]> = {
      BREAKFAST: [],
      LUNCH: [],
      DINNER: [],
      SNACK: [],
    };
    for (const log of logs) {
      groups[log.mealType].push(log);
    }
    return groups;
  }, [logs]);

  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([loadCatalog(), loadToday(timeZone)]);
    setRefreshing(false);
  }

  async function openFoodModal(food: FoodItem) {
    const reqId = ++detailReqRef.current;
    setSelectedFood(food);
    setMealType(getDefaultMealType());
    setQuantityInput('1');
    setLogError(null);
    setSuccessMessage(null);
    setDetailLoading(true);

    try {
      const freshFood = await getFoodById(food.id);
      if (reqId === detailReqRef.current) {
        setSelectedFood(freshFood);
      }
    } catch (err) {
      if (reqId !== detailReqRef.current) {
        return;
      }
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setLogError(getUserFriendlyErrorMessage(err));
    } finally {
      if (reqId === detailReqRef.current) {
        setDetailLoading(false);
      }
    }
  }

  function closeFoodModal() {
    if (logging) {
      return;
    }
    detailReqRef.current += 1;
    setSelectedFood(null);
    setLogError(null);
  }

  function adjustQuantity(delta: number) {
    const current = Number(quantityInput);
    const base = Number.isFinite(current) && current > 0 ? current : 1;
    const next = Math.min(100, Math.max(0.5, Math.round((base + delta) * 2) / 2));
    setQuantityInput(String(next));
  }

  async function handleLogFood() {
    if (!selectedFood || logging) {
      return;
    }

    const quantity = Number(quantityInput);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100) {
      setLogError('Enter a valid quantity between 0.1 and 100.');
      return;
    }

    setLogging(true);
    setLogError(null);

    try {
      const created = await createFoodLog({
        foodId: selectedFood.id,
        mealType,
        quantity,
      });

      setSelectedFood(null);
      setSuccessMessage(
        `Logged ${created.foodNameSnapshot} (${Math.round(created.caloriesSnapshot)} kcal, ${formatNumber(created.proteinGSnapshot)}g protein).`,
      );
      await loadToday(timeZone);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setLogError(getUserFriendlyErrorMessage(err));
    } finally {
      setLogging(false);
    }
  }

  async function handleDeleteLog(log: FoodLogItem) {
    if (deletingId !== null) {
      return;
    }

    setDeletingId(log.id);
    setTodayError(null);
    setSuccessMessage(null);

    try {
      await deleteFoodLog(log.id);
      setSuccessMessage(`Removed ${log.foodNameSnapshot}.`);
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
          <Text style={styles.title}>FOOD</Text>
          <Text style={styles.subtitle}>Nutrition &amp; Fuel · {todayDate}</Text>
        </View>

        {/* Compact Today Rollup */}
        <View style={styles.summaryStrip}>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>CALORIES</Text>
            <Text style={styles.summaryValue}>
              {Math.round(stats?.totals.caloriesConsumed ?? 0)}
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>PROTEIN</Text>
            <Text style={styles.summaryValue}>
              {formatNumber(stats?.totals.proteinConsumedG ?? 0)}g
            </Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>SPENT</Text>
            <Text style={styles.summaryValue}>
              ₹{Math.round(stats?.totals.costConsumedInr ?? 0)}
            </Text>
          </View>
        </View>

        {/* Success Feedback Banner */}
        {successMessage ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{successMessage}</Text>
            <Pressable onPress={() => setSuccessMessage(null)}>
              <Text style={styles.dismissText}>DISMISS</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Segmented Tabs */}
        <View style={styles.segmentedRow}>
          <Pressable
            style={[styles.segmentBtn, activeTab === 'catalog' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('catalog')}
          >
            <Text
              style={[styles.segmentText, activeTab === 'catalog' && styles.segmentTextActive]}
            >
              CATALOG
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segmentBtn, activeTab === 'today' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('today')}
          >
            <Text
              style={[styles.segmentText, activeTab === 'today' && styles.segmentTextActive]}
            >
              TODAY ({logs.length})
            </Text>
          </Pressable>
        </View>

        {activeTab === 'catalog' ? (
          <View>
            <TextInput
              style={styles.searchInput}
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder="Search foods (e.g. egg, dal, paneer)…"
              placeholderTextColor="#475569"
              autoCorrect={false}
            />

            {/* Category filter chips */}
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

            {/* Diet & budget filter chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {DIET_OPTIONS.map((opt) => {
                const selected = selectedDiet === opt.value;
                return (
                  <Pressable
                    key={opt.label}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => setSelectedDiet(opt.value)}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                style={[styles.chip, underFiftyOnly && styles.chipSelected]}
                onPress={() => setUnderFiftyOnly((prev) => !prev)}
              >
                <Text style={[styles.chipText, underFiftyOnly && styles.chipTextSelected]}>
                  ≤ ₹50
                </Text>
              </Pressable>
            </ScrollView>

            {catalogLoading ? (
              <View style={styles.stateBox}>
                <ActivityIndicator color="#10B981" />
                <Text style={styles.stateText}>Loading foods…</Text>
              </View>
            ) : catalogError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{catalogError}</Text>
                <Pressable style={styles.retryBtn} onPress={() => void loadCatalog()}>
                  <Text style={styles.retryText}>RETRY</Text>
                </Pressable>
              </View>
            ) : foods.length === 0 ? (
              <View style={styles.stateBox}>
                <Text style={styles.stateTitle}>No foods found</Text>
                <Text style={styles.stateText}>Try a different search or clear filters.</Text>
              </View>
            ) : (
              <View style={styles.list}>
                {foods.map((food) => (
                  <Pressable
                    key={food.id}
                    style={styles.foodCard}
                    onPress={() => void openFoodModal(food)}
                  >
                    <View style={styles.foodHeaderRow}>
                      <Text style={styles.foodName}>{food.name}</Text>
                      {food.estimatedCostInr !== null ? (
                        <Text style={styles.costBadge}>~₹{Math.round(food.estimatedCostInr)}</Text>
                      ) : null}
                    </View>
                    <Text style={styles.foodServing}>
                      {formatNumber(food.servingSize)} {food.servingUnit}
                      {food.category ? ` · ${food.category}` : ''}
                    </Text>
                    <Text style={styles.macroLine}>
                      {Math.round(food.calories)} kcal · {formatNumber(food.proteinG)}g P ·{' '}
                      {formatNumber(food.carbsG)}g C · {formatNumber(food.fatG)}g F
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ) : (
          <View>
            {todayLoading ? (
              <View style={styles.stateBox}>
                <ActivityIndicator color="#10B981" />
                <Text style={styles.stateText}>Loading today&apos;s logs…</Text>
              </View>
            ) : todayError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{todayError}</Text>
                <Pressable style={styles.retryBtn} onPress={() => void loadToday(timeZone)}>
                  <Text style={styles.retryText}>RETRY</Text>
                </Pressable>
              </View>
            ) : logs.length === 0 ? (
              <View style={styles.stateBox}>
                <Text style={styles.stateTitle}>Nothing logged today</Text>
                <Text style={styles.stateText}>
                  Switch to Catalog to add your first meal for {todayDate}.
                </Text>
              </View>
            ) : (
              <View style={styles.list}>
                {MEAL_TYPE_OPTIONS.map((section) => {
                  const items = groupedLogs[section.value];
                  if (items.length === 0) {
                    return null;
                  }
                  return (
                    <View key={section.value} style={styles.mealGroup}>
                      <Text style={styles.mealHeading}>{section.label.toUpperCase()}</Text>
                      {items.map((log) => {
                        const isDeleting = deletingId === log.id;
                        return (
                          <View key={log.id} style={styles.logCard}>
                            <View style={styles.flex}>
                              <Text style={styles.foodName}>{log.foodNameSnapshot}</Text>
                              <Text style={styles.foodServing}>
                                {formatNumber(log.quantity)} × {log.servingUnitSnapshot}
                                {log.costInrSnapshot !== null
                                  ? ` · ₹${Math.round(log.costInrSnapshot)}`
                                  : ''}
                              </Text>
                              <Text style={styles.macroLine}>
                                {Math.round(log.caloriesSnapshot)} kcal ·{' '}
                                {formatNumber(log.proteinGSnapshot)}g P ·{' '}
                                {formatNumber(log.carbsGSnapshot)}g C ·{' '}
                                {formatNumber(log.fatGSnapshot)}g F
                              </Text>
                            </View>
                            <Pressable
                              style={[styles.deleteBtn, isDeleting && styles.disabled]}
                              onPress={() => void handleDeleteLog(log)}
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
                  );
                })}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Log Food Modal */}
      <Modal
        visible={selectedFood !== null}
        animationType="slide"
        transparent
        onRequestClose={closeFoodModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {selectedFood ? (
              <>
                <Text style={styles.modalTitle}>{selectedFood.name}</Text>
                <Text style={styles.foodServing}>
                  Per {formatNumber(selectedFood.servingSize)} {selectedFood.servingUnit} ·{' '}
                  {Math.round(selectedFood.calories)} kcal · {formatNumber(selectedFood.proteinG)}g P
                  {selectedFood.estimatedCostInr !== null
                    ? ` · ~₹${Math.round(selectedFood.estimatedCostInr)}`
                    : ''}
                </Text>
                {detailLoading ? (
                  <Text style={styles.detailHint}>Refreshing nutrition details…</Text>
                ) : null}

                {logError ? (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{logError}</Text>
                  </View>
                ) : null}

                <Text style={styles.modalLabel}>MEAL TYPE</Text>
                <View style={styles.modalChipWrap}>
                  {MEAL_TYPE_OPTIONS.map((opt) => {
                    const selected = mealType === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        style={[styles.chip, selected && styles.chipSelected]}
                        onPress={() => setMealType(opt.value)}
                        disabled={logging}
                      >
                        <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.modalLabel}>QUANTITY (SERVINGS)</Text>
                <View style={styles.qtyRow}>
                  <Pressable
                    style={styles.qtyBtn}
                    onPress={() => adjustQuantity(-0.5)}
                    disabled={logging}
                  >
                    <Text style={styles.qtyBtnText}>−</Text>
                  </Pressable>
                  <TextInput
                    style={styles.qtyInput}
                    value={quantityInput}
                    onChangeText={setQuantityInput}
                    keyboardType="decimal-pad"
                    editable={!logging}
                  />
                  <Pressable
                    style={styles.qtyBtn}
                    onPress={() => adjustQuantity(0.5)}
                    disabled={logging}
                  >
                    <Text style={styles.qtyBtnText}>+</Text>
                  </Pressable>
                </View>

                <View style={styles.modalActions}>
                  <Pressable
                    style={styles.cancelBtn}
                    onPress={closeFoodModal}
                    disabled={logging}
                  >
                    <Text style={styles.cancelText}>CANCEL</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.logBtn, logging && styles.disabled]}
                    onPress={() => void handleLogFood()}
                    disabled={logging}
                  >
                    {logging ? (
                      <ActivityIndicator color="#08090C" />
                    ) : (
                      <Text style={styles.logBtnText}>LOG FOOD</Text>
                    )}
                  </Pressable>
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
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: '#64748B',
  },
  segmentTextActive: { color: '#08090C' },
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
  chip: {
    backgroundColor: '#0E1118',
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
  foodCard: {
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 14,
    padding: 14,
  },
  foodHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  foodName: { fontSize: 15, fontWeight: '700', color: '#FFFFFF', flexShrink: 1 },
  costBadge: { fontSize: 12, fontWeight: '700', color: '#10B981' },
  foodServing: { fontSize: 12, color: '#64748B', marginBottom: 6 },
  macroLine: { fontSize: 13, fontWeight: '600', color: '#94A3B8' },
  mealGroup: { gap: 8, marginBottom: 10 },
  mealHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: '#10B981',
    marginBottom: 2,
  },
  logCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#0E1118',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 14,
    padding: 14,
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
    marginTop: 10,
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
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', marginBottom: 4 },
  detailHint: { fontSize: 12, color: '#64748B', marginBottom: 8 },
  modalLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#64748B',
    marginTop: 14,
    marginBottom: 8,
  },
  modalChipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qtyBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#08090C',
    borderWidth: 1,
    borderColor: '#181E2B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: { fontSize: 20, fontWeight: '700', color: '#10B981' },
  qtyInput: {
    flex: 1,
    backgroundColor: '#08090C',
    borderWidth: 1,
    borderColor: '#181E2B',
    borderRadius: 10,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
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
  logBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  logBtnText: { fontSize: 13, fontWeight: '800', letterSpacing: 1.6, color: '#08090C' },
  disabled: { opacity: 0.65 },
});
