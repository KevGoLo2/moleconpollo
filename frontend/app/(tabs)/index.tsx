import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, statusMeta, typography } from "../../src/theme";
import { api } from "../../src/lib/api";
import { useAuth } from "../../src/lib/auth";

type Summary = {
  counts: {
    pending: number;
    in_progress: number;
    completed: number;
    total_jobs: number;
    filament_spools: number;
  };
  revenue: number;
  pending_revenue: number;
  filament_remaining_grams: number;
  recent_jobs: any[];
  low_filaments: any[];
};

export default function Dashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<Summary | null>(null);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, st] = await Promise.all([
        api<Summary>("/dashboard/summary"),
        api<any>("/settings"),
      ]);
      setData(s);
      setSettings(st);
    } catch {}
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading || !data) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator color={colors.accent} size="large" style={{ marginTop: 80 }} />
      </SafeAreaView>
    );
  }

  const sym = settings?.currency_symbol ?? "$";
  const accent = settings?.accent_color ?? colors.accent;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
          />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hola, {user?.name?.split(" ")[0] ?? "Maker"}</Text>
            <Text style={styles.title}>Resumen</Text>
          </View>
          <View style={[styles.avatar, { borderColor: accent }]}>
            <Text style={[styles.avatarText, { color: accent }]}>
              {(user?.name?.[0] ?? "M").toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.heroCard} testID="dashboard-revenue-card">
          <Text style={styles.heroLabel}>Ingresos totales</Text>
          <Text style={[styles.heroValue, { color: accent }]}>
            {sym}{data.revenue.toFixed(2)}
          </Text>
          <View style={styles.heroBottom}>
            <View style={styles.heroPill}>
              <Ionicons name="time-outline" size={14} color={colors.pending} />
              <Text style={styles.heroPillText}>
                Pendientes: {sym}{data.pending_revenue.toFixed(2)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.statRow}>
          <StatCard
            testID="stat-in-progress"
            label="En curso"
            value={data.counts.in_progress}
            color={colors.inProgress}
            icon="play-circle-outline"
          />
          <StatCard
            testID="stat-pending"
            label="Pendientes"
            value={data.counts.pending}
            color={colors.pending}
            icon="hourglass-outline"
          />
        </View>
        <View style={styles.statRow}>
          <StatCard
            testID="stat-completed"
            label="Completados"
            value={data.counts.completed}
            color={colors.completed}
            icon="checkmark-done-outline"
          />
          <StatCard
            testID="stat-filament"
            label="Filamento (g)"
            value={Math.round(data.filament_remaining_grams)}
            color={colors.secondary}
            icon="cube-outline"
          />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Trabajos recientes</Text>
          <TouchableOpacity onPress={() => router.push("/(tabs)/jobs")}>
            <Text style={[styles.linkText, { color: accent }]}>Ver todos →</Text>
          </TouchableOpacity>
        </View>

        {data.recent_jobs.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="layers-outline" size={28} color={colors.textTertiary} />
            <Text style={styles.emptyText}>Aún no hay trabajos</Text>
            <TouchableOpacity
              style={[styles.ctaBtn, { backgroundColor: accent }]}
              onPress={() => router.push("/job/new")}
              testID="dashboard-create-first-job"
            >
              <Text style={styles.ctaBtnText}>Crear primer trabajo</Text>
            </TouchableOpacity>
          </View>
        ) : (
          data.recent_jobs.map((job) => (
            <TouchableOpacity
              key={job.id}
              style={styles.jobRow}
              onPress={() => router.push(`/job/${job.id}`)}
              testID={`recent-job-${job.id}`}
              activeOpacity={0.7}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.jobTitle} numberOfLines={1}>
                  {job.title}
                </Text>
                <Text style={styles.jobSub} numberOfLines={1}>
                  {job.client_name || "Sin cliente"} · {sym}
                  {(job.total_price ?? 0).toFixed(2)}
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: statusMeta[job.status].bg },
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    { color: statusMeta[job.status].color },
                  ]}
                >
                  {statusMeta[job.status].label}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        )}

        {data.low_filaments.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Bobinas con poco material</Text>
            </View>
            {data.low_filaments.map((f) => (
              <View key={f.id} style={styles.jobRow}>
                <View
                  style={[styles.swatch, { backgroundColor: f.color_hex }]}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.jobTitle}>
                    {f.material} {f.color}
                  </Text>
                  <Text style={styles.jobSub}>
                    {Math.round(f.remaining_grams)}g / {Math.round(f.total_grams)}g
                  </Text>
                </View>
                <Ionicons name="alert-circle" size={20} color={colors.pending} />
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({
  label,
  value,
  color,
  icon,
  testID,
}: {
  label: string;
  value: number;
  color: string;
  icon: any;
  testID: string;
}) {
  return (
    <View style={styles.statCard} testID={testID}>
      <View style={[styles.statIcon, { backgroundColor: `${color}22` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.md, paddingBottom: spacing.xxl + spacing.lg },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  greeting: { color: colors.textTertiary, fontSize: 13, marginBottom: 2 },
  title: { color: colors.textPrimary, ...typography.h1 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    borderWidth: 1.5,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontWeight: "800", fontSize: 18 },
  heroCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  heroLabel: { color: colors.textSecondary, ...typography.label },
  heroValue: { fontSize: 36, fontWeight: "800", marginVertical: spacing.xs, letterSpacing: -1 },
  heroBottom: { flexDirection: "row", marginTop: spacing.sm },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.bg,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  heroPillText: { color: colors.textSecondary, fontSize: 12 },
  statRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  statLabel: { color: colors.textTertiary, fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.8 },
  statValue: { fontSize: 26, fontWeight: "800", marginTop: 2, letterSpacing: -0.5 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitle: { color: colors.textPrimary, ...typography.h3 },
  linkText: { fontSize: 13, fontWeight: "600" },
  emptyBox: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
  },
  emptyText: { color: colors.textSecondary, fontSize: 14 },
  ctaBtn: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: radius.sm,
    marginTop: spacing.sm,
  },
  ctaBtnText: { color: colors.textInverse, fontWeight: "700" },
  jobRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  jobTitle: { color: colors.textPrimary, fontWeight: "600", fontSize: 15 },
  jobSub: { color: colors.textTertiary, fontSize: 12, marginTop: 2 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  statusText: { fontSize: 11, fontWeight: "700", letterSpacing: 0.3 },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
