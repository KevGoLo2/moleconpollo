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

const MATERIALS = ["PLA", "PETG", "ABS", "TPU", "PLA+", "ASA", "Nylon"];
const PRESET_COLORS = ["#FFFFFF", "#000000", "#FF3B30", "#FFC107", "#10B981", "#3B82F6", "#FF007F", "#00FFCC", "#A855F7", "#FF9500"];

export default function NewFilament() {
  const router = useRouter();
  const [accent, setAccent] = useState(colors.accent);
  const [f, setF] = useState<any>({
    name: "",
    material: "PLA",
    color: "",
    color_hex: "#00FFCC",
    total_grams: "1000",
    remaining_grams: "",
    cost_per_kg: "",
    notes: "",
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const s = await api<any>("/settings");
        setAccent(s.accent_color ?? colors.accent);
      } catch {}
    })();
  }, []);

  const update = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  const create = async () => {
    if (!f.color.trim()) {
      Alert.alert("Falta color", "Ingresa el color del filamento");
      return;
    }
    setBusy(true);
    try {
      const total = parseFloat(f.total_grams) || 1000;
      const remaining = f.remaining_grams ? parseFloat(f.remaining_grams) : total;
      await api<any>("/filaments", {
        method: "POST",
        body: JSON.stringify({
          name: f.name || `${f.material} ${f.color}`,
          material: f.material,
          color: f.color,
          color_hex: f.color_hex,
          total_grams: total,
          remaining_grams: remaining,
          cost_per_kg: parseFloat(f.cost_per_kg) || 0,
          notes: f.notes,
        }),
      });
      router.back();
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
          <Text style={styles.topTitle}>Nueva Bobina</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Field label="Nombre / Marca (opcional)" value={f.name} onChange={(v: string) => update("name", v)} placeholder="Ej. eSUN PLA+" />

          <Text style={styles.label}>Material</Text>
          <View style={styles.chipRow}>
            {MATERIALS.map((m) => (
              <TouchableOpacity
                key={m}
                onPress={() => update("material", m)}
                style={[styles.chip, f.material === m && { backgroundColor: accent, borderColor: accent }]}
              >
                <Text style={[styles.chipText, f.material === m && { color: colors.textInverse }]}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Field label="Color *" value={f.color} onChange={(v: string) => update("color", v)} placeholder="Ej. Rojo, Negro, Azul" testID="new-filament-color" />

          <Text style={styles.label}>Color visual</Text>
          <View style={styles.colorRow}>
            {PRESET_COLORS.map((c) => (
              <TouchableOpacity
                key={c}
                onPress={() => update("color_hex", c)}
                style={[styles.colorDot, { backgroundColor: c, borderColor: f.color_hex === c ? colors.textPrimary : colors.border }]}
              />
            ))}
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field label="Peso total (g)" value={f.total_grams} onChange={(v: string) => update("total_grams", v)} keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Restante (g)" value={f.remaining_grams} onChange={(v: string) => update("remaining_grams", v)} keyboardType="decimal-pad" placeholder="= total" />
            </View>
          </View>
          <Field label="Costo por kilo" value={f.cost_per_kg} onChange={(v: string) => update("cost_per_kg", v)} keyboardType="decimal-pad" placeholder="0" />
          <Field label="Notas" value={f.notes} onChange={(v: string) => update("notes", v)} multiline />

          <TouchableOpacity testID="create-filament-btn" style={[styles.cta, { backgroundColor: accent }]} onPress={create} disabled={busy} activeOpacity={0.8}>
            <Text style={styles.ctaText}>{busy ? "Creando..." : "Añadir Bobina"}</Text>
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
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginBottom: spacing.md },
  chip: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full },
  chipText: { color: colors.textSecondary, fontSize: 12, fontWeight: "600" },
  colorRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
  colorDot: { width: 36, height: 36, borderRadius: 999, borderWidth: 2 },
  cta: { paddingVertical: 16, borderRadius: radius.sm, alignItems: "center", marginTop: spacing.md },
  ctaText: { color: colors.textInverse, fontWeight: "700", fontSize: 16 },
});
