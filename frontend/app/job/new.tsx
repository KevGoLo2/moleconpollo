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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "../../src/theme";
import { api } from "../../src/lib/api";

export default function NewJob() {
  const router = useRouter();
  const [filaments, setFilaments] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [form, setForm] = useState<any>({
    title: "",
    client_name: "",
    description: "",
    status: "pending",
    filament_id: null,
    filament_grams: "",
    print_hours: "",
    failure_rate: "",
    extra_cost: "",
    notes: "",
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const [f, s] = await Promise.all([api<any[]>("/filaments"), api<any>("/settings")]);
      setFilaments(f);
      setSettings(s);
    })();
  }, []);

  const accent = settings?.accent_color ?? colors.accent;
  const update = (k: string, v: any) => setForm((p: any) => ({ ...p, [k]: v }));

  const create = async () => {
    if (!form.title.trim()) {
      Alert.alert("Falta título", "Ingresa un nombre para el trabajo");
      return;
    }
    setBusy(true);
    try {
      const job = await api<any>("/jobs", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          filament_grams: parseFloat(form.filament_grams) || 0,
          print_hours: parseFloat(form.print_hours) || 0,
          failure_rate: parseFloat(form.failure_rate) || 0,
          extra_cost: parseFloat(form.extra_cost) || 0,
        }),
      });
      router.replace(`/job/${job.id}`);
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "No se pudo crear");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.topTitle}>Nuevo Trabajo</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Field label="Título *" value={form.title} onChange={(v: string) => update("title", v)} placeholder="Ej. Soporte de teléfono" testID="new-job-title" />
          <Field label="Cliente" value={form.client_name} onChange={(v: string) => update("client_name", v)} placeholder="Nombre del cliente" />
          <Field label="Descripción" value={form.description} onChange={(v: string) => update("description", v)} multiline />

          <Text style={styles.label}>Filamento</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              <TouchableOpacity
                onPress={() => update("filament_id", null)}
                style={[styles.chip, !form.filament_id && { backgroundColor: accent, borderColor: accent }]}
              >
                <Text style={[styles.chipText, !form.filament_id && { color: colors.textInverse }]}>Ninguno</Text>
              </TouchableOpacity>
              {filaments.map((f) => (
                <TouchableOpacity
                  key={f.id}
                  onPress={() => update("filament_id", f.id)}
                  style={[styles.chip, form.filament_id === f.id && { backgroundColor: accent, borderColor: accent }]}
                >
                  <View style={[styles.chipSwatch, { backgroundColor: f.color_hex }]} />
                  <Text style={[styles.chipText, form.filament_id === f.id && { color: colors.textInverse }]}>
                    {f.material} {f.color}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field label="Gramos" value={form.filament_grams} onChange={(v: string) => update("filament_grams", v)} keyboardType="decimal-pad" placeholder="0" testID="new-job-grams" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Horas" value={form.print_hours} onChange={(v: string) => update("print_hours", v)} keyboardType="decimal-pad" placeholder="0" testID="new-job-hours" />
            </View>
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field label="Fallo %" value={form.failure_rate} onChange={(v: string) => update("failure_rate", v)} keyboardType="decimal-pad" placeholder="0" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Extra" value={form.extra_cost} onChange={(v: string) => update("extra_cost", v)} keyboardType="decimal-pad" placeholder="0" />
            </View>
          </View>

          <Field label="Notas" value={form.notes} onChange={(v: string) => update("notes", v)} multiline />

          <TouchableOpacity
            testID="create-job-btn"
            style={[styles.cta, { backgroundColor: accent }]}
            onPress={create}
            disabled={busy}
            activeOpacity={0.8}
          >
            <Text style={styles.ctaText}>{busy ? "Creando..." : "Crear Trabajo"}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChange, placeholder, keyboardType, multiline, testID }: any) {
  return (
    <View style={{ marginBottom: spacing.sm }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        testID={testID}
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
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  iconBtn: { padding: 8, width: 40 },
  topTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: "700", flex: 1, textAlign: "center" },
  scroll: { padding: spacing.md, paddingBottom: 80 },
  label: { color: colors.textSecondary, ...typography.label, marginBottom: spacing.xs },
  fieldLabel: { color: colors.textTertiary, fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 4 },
  input: { backgroundColor: colors.surface, borderColor: colors.borderStrong, borderWidth: 1, borderRadius: radius.sm, color: colors.textPrimary, padding: 12, fontSize: 14 },
  row: { flexDirection: "row", gap: spacing.sm },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.full },
  chipSwatch: { width: 12, height: 12, borderRadius: 999 },
  chipText: { color: colors.textSecondary, fontSize: 12, fontWeight: "600" },
  cta: { paddingVertical: 16, borderRadius: radius.sm, alignItems: "center", marginTop: spacing.md },
  ctaText: { color: colors.textInverse, fontWeight: "700", fontSize: 16 },
});
