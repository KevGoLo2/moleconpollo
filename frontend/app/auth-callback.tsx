import { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { colors } from "../src/theme";
import { api } from "../src/lib/api";
import { useAuth } from "../src/lib/auth";

export default function AuthCallback() {
  const router = useRouter();
  const params = useLocalSearchParams<{ session_id?: string }>();
  const { setSession } = useAuth();

  useEffect(() => {
    const sid = params.session_id as string | undefined;
    if (!sid) {
      router.replace("/login");
      return;
    }
    (async () => {
      try {
        const res = await api<{ session_token: string; user: any }>(
          "/auth/google/session",
          { method: "POST", body: JSON.stringify({ session_id: sid }) }
        );
        await setSession(res.session_token, res.user);
        router.replace("/(tabs)");
      } catch {
        router.replace("/login");
      }
    })();
  }, [params.session_id, router, setSession]);

  return (
    <View style={styles.container}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
});
