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
import { colors, radius, spacing, typography } from "../../src/theme";
import { api } from "../../src/lib/api";

export default function Inventory() {
  const router = useRouter();
  const [filaments, setFilaments] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [settings, setSettings] = useState<any>(null);

  const load = useCallback(async () => {
    const [f, s] = await Promise.all([api<any[]>("/filaments"), api<any>("/settings")]);
    setFilaments(f);
    setSettings(s);
  }, []);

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

  const accent = settings?.accent_color ?? colors.accent;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Inventario</Text>
        <Text style={styles.subtitle}>
          {filaments.length} bobina{filaments.length === 1 ? "" : "s"}
        </Text>
      </View>

      <FlatList
        data={filaments}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        numColumns={2}
        columnWrapperStyle={{ gap: spacing.sm }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="cube-outline" size={32} color={colors.textTertiary} />
            <Text style={styles.emptyText}>Sin bobinas registradas</Text>
          </View>
        }
        renderItem={({ item }) => {
          const pct = item.total_grams > 0 ? Math.max(0, Math.min(1, item.remaining_grams / item.total_grams)) : 0;
          const low = pct < 0.2;
          return (
            <TouchableOpacity
              testID={`filament-card-${item.id}`}
              style={styles.card}
              onPress={() => router.push(`/filament/${item.id}`)}
              activeOpacity={0.8}
            >
              <View style={[styles.swatch, { backgroundColor: item.color_hex }]} />
              <Text style={styles.material}>{item.material}</Text>
              <Text style={styles.colorName} numberOfLines={1}>
                {item.color}
              </Text>
              <View style={styles.barBg}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${pct * 100}%`, backgroundColor: low ? colors.pending : accent },
                  ]}
                />
              </View>
              <Text style={[styles.weight, low && { color: colors.pending }]}>
                {Math.round(item.remaining_grams)} / {Math.round(item.total_grams)} g
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      <TouchableOpacity
        testID="fab-new-filament"
        style={[styles.fab, { backgroundColor: accent }]}
        onPress={() => router.push("/filament/new")}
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
  title: { color: colors.textPrimary, ...typography.h1 },
  subtitle: { color: colors.textTertiary, fontSize: 13, marginBottom: spacing.md },
  list: { padding: spacing.md, paddingBottom: 120, gap: spacing.sm },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  swatch: {
    width: "100%",
    height: 60,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  material: { color: colors.textPrimary, fontWeight: "700", fontSize: 14 },
  colorName: { color: colors.textSecondary, fontSize: 12, marginTop: 2, marginBottom: spacing.sm },
  barBg: {
    height: 6,
    backgroundColor: colors.bg,
    borderRadius: radius.full,
    overflow: "hidden",
    marginBottom: 6,
  },
  barFill: { height: "100%", borderRadius: radius.full },
  weight: { color: colors.textTertiary, fontSize: 11 },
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
    width: "100%",
  },
  emptyText: { color: colors.textSecondary, fontSize: 14 },
});
