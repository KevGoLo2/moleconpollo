import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, statusMeta, typography } from "../../src/theme";
import { api } from "../../src/lib/api";

const FILTERS: { key: string; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "pending", label: "Pendientes" },
  { key: "in_progress", label: "En Curso" },
  { key: "completed", label: "Completados" },
];

export default function Jobs() {
  const router = useRouter();
  const [jobs, setJobs] = useState<any[]>([]);
  const [filter, setFilter] = useState("all");
  const [settings, setSettings] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [j, s] = await Promise.all([
      api<any[]>(`/jobs${filter !== "all" ? `?status=${filter}` : ""}`),
      api<any>("/settings"),
    ]);
    setJobs(j);
    setSettings(s);
  }, [filter]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try { await load(); } catch {}
    setRefreshing(false);
  };

  const sym = settings?.currency_symbol ?? "$";
  const accent = settings?.accent_color ?? colors.accent;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Trabajos</Text>
      </View>

      <View style={styles.filtersRow}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.key}
            testID={`filter-${f.key}`}
            style={[
              styles.filterChip,
              filter === f.key && {
                backgroundColor: accent,
                borderColor: accent,
              },
            ]}
            onPress={() => setFilter(f.key)}
          >
            <Text
              style={[
                styles.filterText,
                filter === f.key && { color: colors.textInverse, fontWeight: "700" },
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={jobs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="layers-outline" size={32} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No hay trabajos en esta categoría</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            testID={`job-card-${item.id}`}
            style={styles.card}
            onPress={() => router.push(`/job/${item.id}`)}
            activeOpacity={0.7}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: statusMeta[item.status].bg },
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    { color: statusMeta[item.status].color },
                  ]}
                >
                  {statusMeta[item.status].label}
                </Text>
              </View>
            </View>
            {item.client_name ? (
              <Text style={styles.client}>👤 {item.client_name}</Text>
            ) : null}
            <View style={styles.metaRow}>
              <View style={styles.metaPill}>
                <Ionicons name="cube-outline" size={12} color={colors.textSecondary} />
                <Text style={styles.metaText}>{item.filament_grams || 0}g</Text>
              </View>
              <View style={styles.metaPill}>
                <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
                <Text style={styles.metaText}>{item.print_hours || 0}h</Text>
              </View>
              <View style={[styles.metaPill, { marginLeft: "auto" }]}>
                <Text style={[styles.priceText, { color: accent }]}>
                  {sym}{(item.total_price ?? 0).toFixed(2)}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />

      <TouchableOpacity
        testID="fab-new-job"
        style={[styles.fab, { backgroundColor: accent }]}
        onPress={() => router.push("/job/new")}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color={colors.textInverse} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  title: { color: colors.textPrimary, ...typography.h1, marginBottom: spacing.md },
  filtersRow: {
    flexDirection: "row",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
    flexWrap: "wrap",
  },
  filterChip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  filterText: { color: colors.textSecondary, fontSize: 12, fontWeight: "600" },
  list: { padding: spacing.md, paddingBottom: 120, gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  cardTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: "700", flex: 1, marginRight: 8 },
  client: { color: colors.textSecondary, fontSize: 13, marginBottom: 6 },
  metaRow: { flexDirection: "row", gap: spacing.xs, marginTop: 4, alignItems: "center" },
  metaPill: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { color: colors.textSecondary, fontSize: 12 },
  priceText: { fontSize: 16, fontWeight: "800" },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  statusText: { fontSize: 11, fontWeight: "700", letterSpacing: 0.3 },
  fab: {
    position: "absolute",
    bottom: 90,
    right: spacing.md,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  emptyBox: {
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
  },
  emptyText: { color: colors.textSecondary, fontSize: 14 },
});
