import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Share,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "../../src/theme";
import { api } from "../../src/lib/api";

export default function Receipt() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [accent, setAccent] = useState(colors.accent);

  useEffect(() => {
    (async () => {
      try {
        const [r, s] = await Promise.all([
          api<any>(`/jobs/${id}/receipt`),
          api<any>("/settings"),
        ]);
        setData(r);
        setAccent(s.accent_color ?? colors.accent);
      } catch (e: any) {
        Alert.alert("Error", e?.message ?? "No se pudo generar");
        router.back();
      }
    })();
  }, [id, router]);

  if (!data) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator color={colors.accent} size="large" style={{ marginTop: 80 }} />
      </SafeAreaView>
    );
  }

  const sendWhatsapp = async () => {
    const phone = (data.whatsapp_number ?? "").replace(/[^0-9]/g, "");
    const msg = encodeURIComponent(data.text);
    const url = phone ? `https://wa.me/${phone}?text=${msg}` : `https://wa.me/?text=${msg}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Error", "No se pudo abrir WhatsApp");
    }
  };

  const copyText = async () => {
    try {
      await Clipboard.setStringAsync(data.text);
      Alert.alert("Copiado", "Recibo copiado al portapapeles");
    } catch {}
  };

  const shareText = async () => {
    if (Platform.OS === "web") {
      copyText();
      return;
    }
    try {
      await Share.share({ message: data.text });
    } catch {}
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="close" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Recibo</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.receipt}>
          <Text style={styles.receiptText} testID="receipt-text">{data.text}</Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            testID="receipt-whatsapp-btn"
            style={[styles.cta, { backgroundColor: "#25D366" }]}
            onPress={sendWhatsapp}
            activeOpacity={0.8}
          >
            <Ionicons name="logo-whatsapp" size={20} color="#FFFFFF" />
            <Text style={[styles.ctaText, { color: "#FFFFFF" }]}>Enviar por WhatsApp</Text>
          </TouchableOpacity>

          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <TouchableOpacity
              testID="receipt-copy-btn"
              style={[styles.secondaryCta, { flex: 1 }]}
              onPress={copyText}
              activeOpacity={0.7}
            >
              <Ionicons name="copy-outline" size={18} color={colors.textPrimary} />
              <Text style={styles.secondaryCtaText}>Copiar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="receipt-share-btn"
              style={[styles.secondaryCta, { flex: 1 }]}
              onPress={shareText}
              activeOpacity={0.7}
            >
              <Ionicons name="share-outline" size={18} color={colors.textPrimary} />
              <Text style={styles.secondaryCtaText}>Compartir</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  iconBtn: { padding: 8, width: 40 },
  topTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: "700", flex: 1, textAlign: "center" },
  scroll: { padding: spacing.md, paddingBottom: 80 },
  receipt: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  receiptText: {
    color: colors.textPrimary,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
    fontSize: 13,
    lineHeight: 20,
  },
  actions: { gap: spacing.sm },
  cta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 16, borderRadius: radius.sm },
  ctaText: { color: colors.textInverse, fontWeight: "700", fontSize: 16 },
  secondaryCta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderColor: colors.borderStrong, borderWidth: 1, borderRadius: radius.sm },
  secondaryCtaText: { color: colors.textPrimary, fontWeight: "600" },
});
