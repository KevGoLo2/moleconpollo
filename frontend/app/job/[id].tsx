import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, statusMeta, typography } from "../../src/theme";
import { api } from "../../src/lib/api";

const STATUSES: ("pending" | "in_progress" | "completed")[] = ["pending", "in_progress", "completed"];

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<any>(null);
  const [filaments, setFilaments] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [j, f, s] = await Promise.all([
          api<any>(`/jobs/${id}`),
          api<any[]>("/filaments"),
          api<any>("/settings"),
        ]);
        setJob(j);
        setFilaments(f);
        setSettings(s);
      } catch (e: any) {
        Alert.alert("Error", e?.message ?? "No se pudo cargar");
        router.back();
      }
    })();
  }, [id, router]);

  if (!job) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator color={colors.accent} size="large" style={{ marginTop: 80 }} />
      </SafeAreaView>
    );
  }

  const update = (key: string, v: any) => setJob((p: any) => ({ ...p, [key]: v }));
  const accent = settings?.accent_color ?? colors.accent;
  const sym = settings?.currency_symbol ?? "$";

  const save = async () => {
    setBusy(true);
    try {
      const updated = await api<any>(`/jobs/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: job.title,
          client_name: job.client_name,
          description: job.description,
          status: job.status,
          filament_id: job.filament_id || null,
          filament_grams: parseFloat(job.filament_grams) || 0,
          print_hours: parseFloat(job.print_hours) || 0,
          failure_rate: parseFloat(job.failure_rate) || 0,
          extra_cost: parseFloat(job.extra_cost) || 0,
          custom_price: job.custom_price ? parseFloat(job.custom_price) : null,
          notes: job.notes,
        }),
      });
      setJob(updated);
      Alert.alert("Guardado", "Trabajo actualizado");
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "No se pudo guardar");
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    const doDelete = async () => {
      try {
        await api(`/jobs/${id}`, { method: "DELETE" });
        router.back();
      } catch (e: any) {
        Alert.alert("Error", e?.message ?? "No se pudo borrar");
      }
    };
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.confirm("¿Eliminar este trabajo?")) doDelete();
    } else {
      Alert.alert("Eliminar", "¿Eliminar este trabajo?", [
        { text: "Cancelar", style: "cancel" },
        { text: "Eliminar", style: "destructive", onPress: doDelete },
      ]);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()} testID="back-btn" style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.topTitle} numberOfLines={1}>{job.title}</Text>
          <TouchableOpacity onPress={remove} testID="delete-job-btn" style={styles.iconBtn}>
            <Ionicons name="trash-outline" size={20} color={colors.error} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Estado</Text>
          <View style={styles.statusRow}>
            {STATUSES.map((st) => (
              <TouchableOpacity
                key={st}
                testID={`status-${st}`}
                onPress={() => update("status", st)}
                style={[
                  styles.statusChip,
                  job.status === st && { backgroundColor: statusMeta[st].bg, borderColor: statusMeta[st].color },
                ]}
              >
                <Text style={[styles.statusChipText, { color: statusMeta[st].color }]}>
                  {statusMeta[st].label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Field label="Título" value={job.title} onChange={(v: string) => update("title", v)} />
          <Field label="Cliente" value={job.client_name} onChange={(v: string) => update("client_name", v)} />
          <Field label="Descripción" value={job.description} onChange={(v: string) => update("description", v)} multiline />

          <Text style={styles.label}>Filamento</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              <TouchableOpacity
                onPress={() => update("filament_id", null)}
                style={[styles.chip, !job.filament_id && { backgroundColor: accent, borderColor: accent }]}
              >
                <Text style={[styles.chipText, !job.filament_id && { color: colors.textInverse }]}>Ninguno</Text>
              </TouchableOpacity>
              {filaments.map((f) => (
                <TouchableOpacity
                  key={f.id}
                  onPress={() => update("filament_id", f.id)}
                  style={[styles.chip, job.filament_id === f.id && { backgroundColor: accent, borderColor: accent }]}
                >
                  <View style={[styles.chipSwatch, { backgroundColor: f.color_hex }]} />
                  <Text style={[styles.chipText, job.filament_id === f.id && { color: colors.textInverse }]}>
                    {f.material} {f.color}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field label="Gramos (g)" value={String(job.filament_grams ?? 0)} onChange={(v: string) => update("filament_grams", v)} keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Horas (h)" value={String(job.print_hours ?? 0)} onChange={(v: string) => update("print_hours", v)} keyboardType="decimal-pad" />
            </View>
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field label="Fallo %" value={String(job.failure_rate ?? 0)} onChange={(v: string) => update("failure_rate", v)} keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Extra" value={String(job.extra_cost ?? 0)} onChange={(v: string) => update("extra_cost", v)} keyboardType="decimal-pad" />
            </View>
          </View>
          <Field
            label="Precio personalizado (opcional, sobrescribe cálculo)"
            value={job.custom_price ? String(job.custom_price) : ""}
            onChange={(v: string) => update("custom_price", v)}
            keyboardType="decimal-pad"
          />
          <Field label="Notas" value={job.notes} onChange={(v: string) => update("notes", v)} multiline />

          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>Total calculado</Text>
            <Text style={[styles.totalValue, { color: accent }]} testID="job-total-price">
              {sym}{(job.total_price ?? 0).toFixed(2)}
            </Text>
          </View>

          <TouchableOpacity
            testID="save-job-btn"
            style={[styles.cta, { backgroundColor: accent }]}
            onPress={save}
            disabled={busy}
            activeOpacity={0.8}
          >
            <Text style={styles.ctaText}>{busy ? "Guardando..." : "Guardar Cambios"}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            testID="generate-receipt-btn"
            style={styles.secondaryCta}
            onPress={() => router.push(`/receipt/${id}`)}
            activeOpacity={0.7}
          >
            <Ionicons name="logo-whatsapp" size={18} color={colors.textPrimary} />
            <Text style={styles.secondaryCtaText}>Generar Recibo</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChange, placeholder, keyboardType, multiline }: any) {
  return (
    <View style={{ marginBottom: spacing.sm }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value ?? ""}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        keyboardType={keyboardType}
        multiline={multiline}
        style={[styles.input, multiline && { minHeight: 70, textAlignVertical: "top" }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconBtn: { padding: 8 },
  topTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: "700", flex: 1, marginHorizontal: spacing.sm },
  scroll: { padding: spacing.md, paddingBottom: 80 },
  label: { color: colors.textSecondary, ...typography.label, marginBottom: spacing.xs },
  fieldLabel: { color: colors.textTertiary, fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 4 },
  input: { backgroundColor: colors.surface, borderColor: colors.borderStrong, borderWidth: 1, borderRadius: radius.sm, color: colors.textPrimary, padding: 12, fontSize: 14 },
  row: { flexDirection: "row", gap: spacing.sm },
  statusRow: { flexDirection: "row", gap: spacing.xs, marginBottom: spacing.md, flexWrap: "wrap" },
  statusChip: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full },
  statusChipText: { fontSize: 12, fontWeight: "700" },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.full },
  chipSwatch: { width: 12, height: 12, borderRadius: 999 },
  chipText: { color: colors.textSecondary, fontSize: 12, fontWeight: "600" },
  totalCard: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, alignItems: "center", marginVertical: spacing.md },
  totalLabel: { color: colors.textSecondary, ...typography.label, marginBottom: 4 },
  totalValue: { fontSize: 32, fontWeight: "800", letterSpacing: -1 },
  cta: { paddingVertical: 16, borderRadius: radius.sm, alignItems: "center", marginBottom: spacing.sm },
  ctaText: { color: colors.textInverse, fontWeight: "700", fontSize: 16 },
  secondaryCta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderColor: colors.borderStrong, borderWidth: 1, borderRadius: radius.sm },
  secondaryCtaText: { color: colors.textPrimary, fontWeight: "600" },
});
