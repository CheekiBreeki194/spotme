import React, { useState } from "react";
import { View } from "react-native";
import { Alert } from "../lib/alert";
import { supabase } from "../lib/supabase";
import { Btn, H, Input, C } from "../lib/ui";
import { Text } from "react-native";

export default function Auth() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setBusy(true);
    if (signup) {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: pw });
      if (error) Alert.alert("Sign up failed", error.message);
      else if (!data.session) Alert.alert("Check your email", "Confirm your address, then sign in.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
      if (error) Alert.alert("Sign in failed", error.message);
    }
    setBusy(false);
  };

  return (
    <View style={{ margin: 20, padding: 20, gap: 12, backgroundColor: C.surface, borderRadius: 24, borderWidth: 1, borderColor: C.line }}>
      <H>{signup ? "Create your account" : "Welcome back"}</H>
      <Text style={{ color: C.mute }}>Find someone who trains when and where you do.</Text>
      <Input placeholder="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <Input placeholder="Password (6+ characters)" value={pw} onChangeText={setPw} secureTextEntry />
      <Btn title={signup ? "Sign up" : "Sign in"} onPress={go} disabled={busy || !email || pw.length < 6} />
      <Btn alt title={signup ? "I already have an account" : "Create an account"} onPress={() => setSignup(!signup)} />
    </View>
  );
}
