import { useCallback, useEffect, useState } from "react";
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
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "../../src/theme";
import { api } from "../../src/lib/api";
import { useAuth } from "../../src/lib/auth";

const ACCENT_PRESETS = ["#00FFCC", "#FF007F", "#FFC107", "#10B981", "#3B82F6", "#A855F7"];

export default function Settings() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [s, setS] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const settings = await api<any>("/settings");
    setS(settings);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    load();
  }, [load]);

  const update = (key: string, v: any) => setS((prev: any) => ({ ...prev, [key]: v }));

  const save = async () => {
    setSaving(true);
    try {
      const updated = await api<any>("/settings", {
        method: "PUT",
        body: JSON.stringify(s),
      });
      setS(updated);
      Alert.alert("Guardado", "Configuración actualizada correctamente");
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    if (Platform.OS === "web") {
      // eslint-disable-next-line no-restricted-globals
      const ok = typeof window !== "undefined" && window.confirm("¿Cerrar sesión?");
      if (!ok) return;
      await logout();
      router.replace("/login");
    } else {
      Alert.alert("Cerrar sesión", "¿Estás seguro?", [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Cerrar sesión",
          style: "destructive",
          onPress: async () => {
            await logout();
            router.replace("/login");
          },
        },
      ]);
    }
  };

  if (!s) return <SafeAreaView style={styles.container} />;

  const accent = s.accent_color ?? colors.accent;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Configuración</Text>

          <View style={styles.userCard}>
            <View style={[styles.avatar, { borderColor: accent }]}>
              <Text style={[styles.avatarText, { color: accent }]}>
                {(user?.name?.[0] ?? "M").toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>{user?.name}</Text>
              <Text style={styles.userEmail}>{user?.email}</Text>
            </View>
          </View>

          <Section title="Perfil del Negocio">
            <Field label="Nombre del negocio" value={s.business_name} onChange={(v: string) => update("business_name", v)} testID="settings-business-name" />
            <Field label="Teléfono" value={s.business_phone} onChange={(v: string) => update("business_phone", v)} keyboardType="phone-pad" />
            <Field label="Email" value={s.business_email} onChange={(v: string) => update("business_email", v)} keyboardType="email-address" />
            <Field label="Dirección" value={s.business_address} onChange={(v: string) => update("business_address", v)} />
            <Field
              label="WhatsApp (con código país, ej. 525512345678)"
              value={s.whatsapp_number}
              onChange={(v: string) => update("whatsapp_number", v)}
              keyboardType="phone-pad"
              testID="settings-whatsapp"
            />
          </Section>

          <Section title="Fórmula de cobro">
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Tarifa por hora"
                  value={String(s.hourly_rate)}
                  onChange={(v: string) => update("hourly_rate", parseFloat(v) || 0)}
                  keyboardType="decimal-pad"
                  testID="settings-hourly-rate"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Energía por hora"
                  value={String(s.energy_cost)}
                  onChange={(v: string) => update("energy_cost", parseFloat(v) || 0)}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
            <Field
              label="Margen de ganancia (%)"
              value={String(s.profit_margin)}
              onChange={(v: string) => update("profit_margin", parseFloat(v) || 0)}
              keyboardType="decimal-pad"
              testID="settings-profit-margin"
            />
          </Section>

          <Section title="Moneda">
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field label="Símbolo" value={s.currency_symbol} onChange={(v: string) => update("currency_symbol", v)} />
              </View>
              <View style={{ flex: 2 }}>
                <Field label="Código (MXN, USD, EUR...)" value={s.currency} onChange={(v: string) => update("currency", v.toUpperCase())} />
              </View>
            </View>
          </Section>

          <Section title="Tema (Color de acento)">
            <View style={styles.colorRow}>
              {ACCENT_PRESETS.map((c) => (
                <TouchableOpacity
                  key={c}
                  testID={`accent-${c}`}
                  onPress={() => update("accent_color", c)}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c, borderColor: s.accent_color === c ? colors.textPrimary : "transparent" },
                  ]}
                />
              ))}
            </View>
          </Section>

          <Section title="Recibo">
            <Field label="Mensaje del recibo" value={s.receipt_footer} onChange={(v: string) => update("receipt_footer", v)} multiline />
          </Section>

          <TouchableOpacity
            testID="settings-save"
            style={[styles.cta, { backgroundColor: accent }]}
            onPress={save}
            disabled={saving}
            activeOpacity={0.8}
          >
            <Text style={styles.ctaText}>{saving ? "Guardando..." : "Guardar Cambios"}</Text>
          </TouchableOpacity>

          <TouchableOpacity testID="settings-logout" style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={18} color={colors.error} />
            <Text style={styles.logoutText}>Cerrar sesión</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Section({ title, children }: any) {
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBox}>{children}</View>
    </View>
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
        autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.md, paddingBottom: 120 },
  title: { color: colors.textPrimary, ...typography.h1, marginBottom: spacing.md },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    borderWidth: 1.5,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 20, fontWeight: "800" },
  userName: { color: colors.textPrimary, fontWeight: "700", fontSize: 15 },
  userEmail: { color: colors.textTertiary, fontSize: 12, marginTop: 2 },
  sectionTitle: {
    color: colors.textSecondary,
    ...typography.label,
    marginBottom: spacing.sm,
  },
  sectionBox: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  row: { flexDirection: "row", gap: spacing.sm },
  fieldLabel: {
    color: colors.textTertiary,
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  input: {
    backgroundColor: colors.bg,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    borderRadius: radius.sm,
    color: colors.textPrimary,
    padding: 12,
    fontSize: 14,
  },
  colorRow: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  colorDot: { width: 36, height: 36, borderRadius: 999, borderWidth: 2 },
  cta: {
    paddingVertical: 16,
    borderRadius: radius.sm,
    alignItems: "center",
    marginBottom: spacing.md,
  },
  ctaText: { color: colors.textInverse, fontWeight: "700", fontSize: 16 },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  logoutText: { color: colors.error, fontWeight: "600" },
});
