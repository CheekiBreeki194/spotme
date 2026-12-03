import React, { useState } from "react";
import { View, Text } from "react-native";
import { supabase } from "../lib/supabase";
import { Alert } from "../lib/alert";
import { Btn, H, Input, C } from "../lib/ui";

// Shown after someone opens the password-reset link from their email.
export default function NewPassword({ onDone }: any) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (pw.length < 8) return Alert.alert("Too short", "Use at least 8 characters.");
    if (pw !== pw2) return Alert.alert("Passwords don’t match");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return Alert.alert("Couldn’t change password", error.message);
    Alert.alert("Password changed", "You’re signed in.");
    onDone();
  };
  return (
    <View style={{ margin: 20, padding: 20, gap: 12, backgroundColor: C.surface, borderRadius: 24, borderWidth: 1, borderColor: C.line }}>
      <H>Choose a new password</H>
      <Text style={{ color: C.mute }}>At least 8 characters.</Text>
      <Input placeholder="New password" value={pw} onChangeText={setPw} secureTextEntry />
      <Input placeholder="Repeat new password" value={pw2} onChangeText={setPw2} secureTextEntry />
      <Btn title="Save password" onPress={save} disabled={busy || !pw} />
    </View>
  );
}
