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
import { colors, radius, spacing, typography } from "../../src/theme";
import { api } from "../../src/lib/api";

const MATERIALS = ["PLA", "PETG", "ABS", "TPU", "PLA+", "ASA", "Nylon"];
const PRESET_COLORS = ["#FFFFFF", "#000000", "#FF3B30", "#FFC107", "#10B981", "#3B82F6", "#FF007F", "#00FFCC", "#A855F7", "#FF9500"];

export default function FilamentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [f, setF] = useState<any>(null);
  const [accent, setAccent] = useState(colors.accent);

  useEffect(() => {
    (async () => {
      try {
        const [list, s] = await Promise.all([api<any[]>("/filaments"), api<any>("/settings")]);
        const found = list.find((x) => x.id === id);
        if (!found) {
          router.back();
          return;
        }
        setF(found);
        setAccent(s.accent_color ?? colors.accent);
      } catch {
        router.back();
      }
    })();
  }, [id, router]);

  if (!f) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator color={colors.accent} size="large" style={{ marginTop: 80 }} />
      </SafeAreaView>
    );
  }

  const update = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  const save = async () => {
    try {
      const updated = await api<any>(`/filaments/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: f.name,
          material: f.material,
          color: f.color,
          color_hex: f.color_hex,
          total_grams: parseFloat(f.total_grams) || 0,
          remaining_grams: parseFloat(f.remaining_grams) || 0,
          cost_per_kg: parseFloat(f.cost_per_kg) || 0,
          notes: f.notes,
        }),
      });
      setF(updated);
      Alert.alert("Guardado", "Bobina actualizada");
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "No se pudo guardar");
    }
  };

  const remove = () => {
    const doDelete = async () => {
      try {
        await api(`/filaments/${id}`, { method: "DELETE" });
        router.back();
      } catch (e: any) {
        Alert.alert("Error", e?.message ?? "No se pudo borrar");
      }
    };
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.confirm("¿Eliminar esta bobina?")) doDelete();
    } else {
      Alert.alert("Eliminar", "¿Eliminar esta bobina?", [
        { text: "Cancelar", style: "cancel" },
        { text: "Eliminar", style: "destructive", onPress: doDelete },
      ]);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.topTitle}>Editar Bobina</Text>
          <TouchableOpacity onPress={remove} style={styles.iconBtn}>
            <Ionicons name="trash-outline" size={20} color={colors.error} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Field label="Nombre / Marca" value={f.name} onChange={(v: string) => update("name", v)} />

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

          <Field label="Color (nombre)" value={f.color} onChange={(v: string) => update("color", v)} placeholder="Ej. Rojo, Azul, Negro" />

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
              <Field label="Peso total (g)" value={String(f.total_grams)} onChange={(v: string) => update("total_grams", v)} keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Restante (g)" value={String(f.remaining_grams)} onChange={(v: string) => update("remaining_grams", v)} keyboardType="decimal-pad" />
            </View>
          </View>
          <Field label="Costo por kilo" value={String(f.cost_per_kg)} onChange={(v: string) => update("cost_per_kg", v)} keyboardType="decimal-pad" />
          <Field label="Notas" value={f.notes} onChange={(v: string) => update("notes", v)} multiline />

          <TouchableOpacity style={[styles.cta, { backgroundColor: accent }]} onPress={save} activeOpacity={0.8}>
            <Text style={styles.ctaText}>Guardar Cambios</Text>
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
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  iconBtn: { padding: 8 },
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
