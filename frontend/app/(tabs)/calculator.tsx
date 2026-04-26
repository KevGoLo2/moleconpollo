import { useEffect, useMemo, useState } from "react";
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
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { colors, radius, spacing, typography } from "../../src/theme";
import { api } from "../../src/lib/api";

export default function Calculator() {
  const router = useRouter();
  const [settings, setSettings] = useState<any>(null);
  const [filaments, setFilaments] = useState<any[]>([]);
  const [filamentId, setFilamentId] = useState<string>("");
  const [grams, setGrams] = useState("");
  const [hours, setHours] = useState("");
  const [failure, setFailure] = useState("");
  const [extra, setExtra] = useState("");
  const [title, setTitle] = useState("");
  const [client, setClient] = useState("");

  useEffect(() => {
    (async () => {
      const [s, f] = await Promise.all([api<any>("/settings"), api<any[]>("/filaments")]);
      setSettings(s);
      setFilaments(f);
    })();
  }, []);

  const filament = useMemo(
    () => filaments.find((f) => f.id === filamentId),
    [filamentId, filaments]
  );

  const total = useMemo(() => {
    if (!settings) return 0;
    const g = parseFloat(grams) || 0;
    const h = parseFloat(hours) || 0;
    const fr = parseFloat(failure) || 0;
    const ex = parseFloat(extra) || 0;
    const cpk = filament?.cost_per_kg || 0;
    const matCost = (g / 1000) * cpk;
    const timeCost = h * (settings.hourly_rate || 0);
    const energy = h * (settings.energy_cost || 0);
    let base = matCost + timeCost + energy + ex;
    base *= 1 + fr / 100;
    return base * (1 + (settings.profit_margin || 0) / 100);
  }, [grams, hours, failure, extra, filament, settings]);

  const sym = settings?.currency_symbol ?? "$";
  const accent = settings?.accent_color ?? colors.accent;

  const saveAndReceipt = async () => {
    if (!title.trim()) {
      Alert.alert("Falta nombre", "Ingresa un nombre para el trabajo");
      return;
    }
    try {
      const job = await api<any>("/jobs", {
        method: "POST",
        body: JSON.stringify({
          title,
          client_name: client,
          filament_id: filamentId || null,
          filament_grams: parseFloat(grams) || 0,
          print_hours: parseFloat(hours) || 0,
          failure_rate: parseFloat(failure) || 0,
          extra_cost: parseFloat(extra) || 0,
          status: "pending",
        }),
      });
      router.push(`/receipt/${job.id}`);
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "No se pudo guardar");
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Calculadora</Text>
          <Text style={styles.subtitle}>Calcula el cobro de una impresión</Text>

          <Field label="Nombre del trabajo" value={title} onChange={setTitle} placeholder="Ej. Soporte de teléfono" testID="calc-title" />
          <Field label="Cliente (opcional)" value={client} onChange={setClient} placeholder="Nombre del cliente" testID="calc-client" />

          <Text style={styles.fieldLabel}>Filamento</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }}>
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              <TouchableOpacity
                onPress={() => setFilamentId("")}
                style={[styles.chip, !filamentId && { backgroundColor: accent, borderColor: accent }]}
              >
                <Text style={[styles.chipText, !filamentId && { color: colors.textInverse }]}>Ninguno</Text>
              </TouchableOpacity>
              {filaments.map((f) => (
                <TouchableOpacity
                  key={f.id}
                  testID={`calc-filament-${f.id}`}
                  onPress={() => setFilamentId(f.id)}
                  style={[styles.chip, filamentId === f.id && { backgroundColor: accent, borderColor: accent }]}
                >
                  <View style={[styles.chipSwatch, { backgroundColor: f.color_hex }]} />
                  <Text style={[styles.chipText, filamentId === f.id && { color: colors.textInverse }]}>
                    {f.material} {f.color}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field label="Gramos (g)" value={grams} onChange={setGrams} keyboardType="decimal-pad" placeholder="0" testID="calc-grams" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Horas (h)" value={hours} onChange={setHours} keyboardType="decimal-pad" placeholder="0" testID="calc-hours" />
            </View>
          </View>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field label="Tasa fallo (%)" value={failure} onChange={setFailure} keyboardType="decimal-pad" placeholder="0" testID="calc-failure" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Cargos extra" value={extra} onChange={setExtra} keyboardType="decimal-pad" placeholder="0" testID="calc-extra" />
            </View>
          </View>

          <View style={styles.formulaCard}>
            <Text style={styles.formulaTitle}>Fórmula</Text>
            <Text style={styles.formulaText}>
              ((Material + Tiempo × {sym}{settings?.hourly_rate}/h + Energía × {sym}
              {settings?.energy_cost}/h + Extra) × (1 + Fallo%)) × (1 + {settings?.profit_margin}% margen)
            </Text>
            <Text style={styles.formulaHint}>Ajustable desde Configuración</Text>
          </View>

          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>Total estimado</Text>
            <Text style={[styles.totalValue, { color: accent }]} testID="calc-total">
              {sym}{total.toFixed(2)}
            </Text>
          </View>

          <TouchableOpacity
            testID="calc-save-receipt"
            style={[styles.cta, { backgroundColor: accent }]}
            onPress={saveAndReceipt}
            activeOpacity={0.8}
          >
            <Ionicons name="logo-whatsapp" size={20} color={colors.textInverse} />
            <Text style={styles.ctaText}>Guardar y Generar Recibo</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
  testID,
}: any) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        keyboardType={keyboardType}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.md, paddingBottom: 120 },
  title: { color: colors.textPrimary, ...typography.h1 },
  subtitle: { color: colors.textTertiary, fontSize: 13, marginBottom: spacing.lg },
  row: { flexDirection: "row", gap: spacing.sm },
  fieldLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.bg,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    borderRadius: radius.sm,
    color: colors.textPrimary,
    padding: 14,
    fontSize: 15,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  chipSwatch: { width: 12, height: 12, borderRadius: 999 },
  chipText: { color: colors.textSecondary, fontSize: 12, fontWeight: "600" },
  formulaCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginVertical: spacing.md,
  },
  formulaTitle: { color: colors.textPrimary, fontWeight: "700", marginBottom: 4 },
  formulaText: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
  formulaHint: { color: colors.textTertiary, fontSize: 11, marginTop: 6 },
  totalCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
    alignItems: "center",
  },
  totalLabel: { color: colors.textSecondary, ...typography.label, marginBottom: spacing.xs },
  totalValue: { fontSize: 42, fontWeight: "800", letterSpacing: -1.5 },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    borderRadius: radius.sm,
  },
  ctaText: { color: colors.textInverse, fontWeight: "700", fontSize: 16 },
});
