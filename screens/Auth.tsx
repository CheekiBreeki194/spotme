import React, { useState } from "react";
import { View, Text, Modal, ScrollView, Pressable } from "react-native";
import { supabase } from "../lib/supabase";
import { Alert } from "../lib/alert";
import { Btn, Chip, H, Input, C } from "../lib/ui";
import { DOCS } from "../lib/legal";
import { WEB_URL } from "../lib/config";

const TERMS_VERSION = "2026-12";

export default function Auth() {
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [doc, setDoc] = useState<string | null>(null);

  const go = async () => {
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password: pw,
          options: { data: { terms_accepted_at: new Date().toISOString(), terms_version: TERMS_VERSION, age_confirmed: true }, emailRedirectTo: WEB_URL || undefined },
        });
        if (error) Alert.alert("Sign up failed", error.message);
        else if (!data.session) Alert.alert("Check your email", "Open the confirmation link, then sign in.");
      } else if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) Alert.alert("Sign in failed", error.message);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: WEB_URL || undefined });
        if (error) Alert.alert("Couldn’t send the email", error.message);
        else Alert.alert("Check your email", "If that address has an account, we sent a link. It opens the SpotMe web page where you choose a new password.");
      }
    } finally { setBusy(false); }
  };

  const link = { color: C.gold, fontWeight: "700" } as const;
  const ok = !!email.includes("@") && (mode === "forgot" || pw.length >= (mode === "signup" ? 8 : 1)) && (mode !== "signup" || agree);

  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <View style={{ margin: 20, padding: 20, gap: 12, backgroundColor: C.surface, borderRadius: 24, borderWidth: 1, borderColor: C.line }}>
        <H>{mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Welcome back"}</H>
        <Text style={{ color: C.mute }}>
          {mode === "forgot" ? "Enter your email and we’ll send you a link." : "Find someone who trains when and where you do."}
        </Text>
        <Input placeholder="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
        {mode !== "forgot" && <Input placeholder={mode === "signup" ? "Password (8+ characters)" : "Password"} value={pw} onChangeText={setPw} secureTextEntry />}

        {mode === "signup" && (
          <Pressable onPress={() => setAgree(!agree)} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
            <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: agree ? C.gold : C.line, backgroundColor: agree ? C.gold : "transparent", alignItems: "center", justifyContent: "center", marginTop: 1 }}>
              {agree && <Text style={{ color: C.onGold, fontWeight: "900" }}>✓</Text>}
            </View>
            <Text style={{ flex: 1, color: C.mute, fontSize: 13, lineHeight: 19 }}>
              I’m 18 or older and I agree to the <Text style={link} onPress={() => setDoc("terms")}>Terms of Service</Text>, the{" "}
              <Text style={link} onPress={() => setDoc("privacy")}>Privacy Policy</Text> and the{" "}
              <Text style={link} onPress={() => setDoc("guidelines")}>Community Guidelines</Text>.
            </Text>
          </Pressable>
        )}

        <Btn title={mode === "signup" ? "Sign up" : mode === "forgot" ? "Send reset link" : "Sign in"} onPress={go} disabled={busy || !ok} />
        {mode === "signin" && <Btn alt title="Forgot your password?" onPress={() => setMode("forgot")} />}
        <Btn alt title={mode === "signup" ? "I already have an account" : mode === "forgot" ? "Back to sign in" : "Create an account"}
          onPress={() => setMode(mode === "signin" ? "signup" : "signin")} />
      </View>

      <Modal visible={!!doc} animationType="slide" onRequestClose={() => setDoc(null)}>
        <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", paddingTop: 48 }}>
          {doc && (
            <ScrollView style={{ width: "100%", maxWidth: 480 }} contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 }}>
                <Chip label="Close" onPress={() => setDoc(null)} />
                <H style={{ fontSize: 22 }}>{DOCS[doc].title}</H>
              </View>
              {DOCS[doc].sections.map((s) => (
                <View key={s.h} style={{ marginBottom: 14 }}>
                  <Text style={{ color: C.ink, fontWeight: "800", fontSize: 16, marginBottom: 4 }}>{s.h}</Text>
                  <Text style={{ color: C.mute, lineHeight: 20 }}>{s.p}</Text>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}
