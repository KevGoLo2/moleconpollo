import { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
  ActivityIndicator,
  Platform,
  Alert,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "../src/theme";
import { api } from "../src/lib/api";
import { useAuth } from "../src/lib/auth";

export default function Login() {
  const router = useRouter();
  const { setSession, user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const handledRef = useRef(false);

  // Web: detect session_id in URL hash and exchange (returning from emergent auth on web preview)
  useEffect(() => {
    if (Platform.OS !== "web") return;
    if (handledRef.current) return;
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    if (hash.includes("session_id=")) {
      handledRef.current = true;
      const sid = hash.split("session_id=")[1].split("&")[0];
      exchangeSession(sid);
    }
  }, []);

  useEffect(() => {
    if (user) router.replace("/(tabs)");
  }, [user, router]);

  const exchangeSession = async (session_id: string) => {
    setBusy(true);
    try {
      const res = await api<{ session_token: string; user: any }>(
        "/auth/google/session",
        {
          method: "POST",
          body: JSON.stringify({ session_id }),
        }
      );
      await setSession(res.session_token, res.user);
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.history.replaceState(null, "", window.location.pathname);
      }
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert("Error", "No se pudo iniciar sesión: " + (e?.message ?? "desconocido"));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    try {
      // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
      if (Platform.OS === "web") {
        const redirectUrl = window.location.origin + "/login";
        window.location.href =
          "https://auth.emergentagent.com/?redirect=" + encodeURIComponent(redirectUrl);
        return;
      }
      const redirect = Linking.createURL("/auth-callback");
      const authUrl =
        "https://auth.emergentagent.com/?redirect=" + encodeURIComponent(redirect);
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirect);
      if (result.type === "success" && result.url) {
        const parsed = Linking.parse(result.url);
        const sid =
          (parsed.queryParams?.session_id as string) ||
          (() => {
            const h = result.url.split("#")[1] || "";
            const params = new URLSearchParams(h);
            return params.get("session_id") || "";
          })();
        if (sid) {
          await exchangeSession(sid);
        } else {
          Alert.alert("Error", "No se obtuvo session_id");
        }
      }
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Error desconocido");
    } finally {
      setBusy(false);
    }
  };

  const handleManualToken = async () => {
    if (!manualToken.trim()) return;
    setBusy(true);
    try {
      // Validate token by hitting /auth/me with it
      const u = await fetch(
        process.env.EXPO_PUBLIC_BACKEND_URL + "/api/auth/me",
        { headers: { Authorization: "Bearer " + manualToken.trim() } }
      ).then((r) => (r.ok ? r.json() : Promise.reject("Token inválido")));
      await setSession(manualToken.trim(), u);
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert("Error", typeof e === "string" ? e : e?.message ?? "Token inválido");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ImageBackground
      source={{
        uri: "https://images.pexels.com/photos/29506609/pexels-photo-29506609.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
      }}
      style={styles.bg}
      resizeMode="cover"
    >
      <View style={styles.overlay} />
      <View style={styles.content}>
        <View style={styles.brand}>
          <View style={styles.logoBox}>
            <Ionicons name="cube-outline" size={28} color={colors.accent} />
          </View>
          <Text style={styles.brandText} testID="login-brand">MakerHub</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Bienvenido a MakerHub</Text>
          <Text style={styles.subtitle}>Gestión de impresión 3D</Text>

          <TouchableOpacity
            testID="login-google-button"
            style={styles.googleBtn}
            activeOpacity={0.8}
            onPress={handleGoogle}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color={colors.textInverse} />
            ) : (
              <>
                <Ionicons name="logo-google" size={20} color={colors.textInverse} />
                <Text style={styles.googleBtnText}>Continuar con Google</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowManual((v) => !v)}
            style={styles.toggleManual}
          >
            <Text style={styles.toggleManualText}>
              {showManual ? "Ocultar" : "¿Tienes un token de acceso?"}
            </Text>
          </TouchableOpacity>

          {showManual && (
            <View style={styles.manualBox}>
              <TextInput
                testID="login-manual-token"
                value={manualToken}
                onChangeText={setManualToken}
                placeholder="Pega tu token aquí"
                placeholderTextColor={colors.textTertiary}
                style={styles.manualInput}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                testID="login-manual-submit"
                style={styles.manualBtn}
                onPress={handleManualToken}
                disabled={busy}
              >
                <Text style={styles.manualBtnText}>Acceder con Token</Text>
              </TouchableOpacity>
            </View>
          )}

          <Text style={styles.footnote}>
            Acceso seguro mediante Google OAuth
          </Text>
        </View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: colors.bg },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(10,10,10,0.78)",
  },
  content: {
    flex: 1,
    justifyContent: "space-between",
    padding: spacing.lg,
    paddingTop: spacing.xxl + spacing.lg,
    paddingBottom: spacing.xl,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: { color: colors.textPrimary, fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  title: { color: colors.textPrimary, ...typography.h2, marginBottom: spacing.xs },
  subtitle: {
    color: colors.textSecondary,
    ...typography.bodyLarge,
    marginBottom: spacing.lg,
  },
  googleBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 16,
    borderRadius: radius.sm,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
  },
  googleBtnText: { color: colors.textInverse, fontWeight: "700", fontSize: 16 },
  toggleManual: { alignItems: "center", marginTop: spacing.md },
  toggleManualText: { color: colors.textSecondary, fontSize: 13 },
  manualBox: { marginTop: spacing.sm, gap: spacing.sm },
  manualInput: {
    backgroundColor: colors.bg,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    borderRadius: radius.sm,
    color: colors.textPrimary,
    padding: 14,
    fontSize: 14,
  },
  manualBtn: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingVertical: 14,
    borderRadius: radius.sm,
    alignItems: "center",
  },
  manualBtnText: { color: colors.textPrimary, fontWeight: "600" },
  footnote: {
    color: colors.textTertiary,
    fontSize: 12,
    textAlign: "center",
    marginTop: spacing.md,
  },
});
