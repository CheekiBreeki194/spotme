import React from "react";
import { Pressable, Text, TextInput, StyleSheet, Dimensions } from "react-native";

const common = { bad: "#FF8076", ok: "#4CC38A" };
export const THEMES: Record<string, any> = {
  brown:    { label: "Brown & Gold",   bg: "#2A170C", surface: "#3A2415", ink: "#F6E6B8", mute: "#BDA377", line: "#5A3D26", gold: "#FFC21F", onGold: "#2A170A", g1: "#FFCB3D", g2: "#E3A51F", g3: "#7A4A14", ...common },
  midnight: { label: "Midnight Blue",  bg: "#0F1626", surface: "#1A2540", ink: "#E8EEFF", mute: "#93A0C4", line: "#2C3A5E", gold: "#6E9BFF", onGold: "#0A1128", g1: "#8DB4FF", g2: "#4B76E0", g3: "#1E3A7A", ...common },
  forest:   { label: "Forest",         bg: "#0F2018", surface: "#183226", ink: "#E6F4EA", mute: "#9DBFA9", line: "#2A4A3A", gold: "#4ADE80", onGold: "#07200F", g1: "#7DEBAE", g2: "#2FA866", g3: "#14532D", ...common },
  crimson:  { label: "Crimson",        bg: "#1F0E12", surface: "#331A20", ink: "#FBE9EC", mute: "#C9A0A8", line: "#512A33", gold: "#FF5A6E", onGold: "#2A050B", g1: "#FF9AA6", g2: "#E04458", g3: "#7A1626", ...common },
  violet:   { label: "Violet",         bg: "#170F26", surface: "#261B3F", ink: "#EFE8FF", mute: "#B3A2D9", line: "#3F2F66", gold: "#B388FF", onGold: "#1A0B33", g1: "#D2B8FF", g2: "#8E63E8", g3: "#3E2478", ...common },
  graphite: { label: "Graphite & Orange", bg: "#141414", surface: "#222222", ink: "#F2F2F2", mute: "#A0A0A0", line: "#363636", gold: "#FF8A1F", onGold: "#1A0C00", g1: "#FFB056", g2: "#E07A18", g3: "#6B3A0A", ...common },
};
// Live colors: Settings changes these in place, then the app re-renders.
export const C: any = { ...THEMES.brown, key: "brown" };

export const SW = Math.min(Dimensions.get("window").width, 480);

export const GOALS = ["Physique", "Strength", "Weight loss", "Consistency", "Mobility", "Climbing", "Running", "Endurance", "Powerlifting", "CrossFit", "Calisthenics", "Sports performance"];
export const LOOKING = ["Training partner", "Spotter", "Accountability", "Motivation", "Someone to learn from", "Someone to teach", "New friends"];
export const SLOTS = ["Weekday Mornings", "Weekday Afternoons", "Weekday Evenings", "Weekend Mornings", "Weekend Afternoons", "Weekend Evenings"];
export const FOCUS = ["Push", "Pull", "Legs", "Upper body", "Lower body", "Full body", "Chest", "Back", "Shoulders", "Arms", "Core", "Glutes", "Cardio", "Running", "HIIT", "Mobility", "Climbing", "Calisthenics", "CrossFit"];
export const LEVELS = ["Beginner", "Intermediate", "Advanced"];

const makeGlow = () => ({ shadowColor: C.gold, shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 6 });
const makeS = () => StyleSheet.create({
  btn: { backgroundColor: C.gold, paddingVertical: 14, paddingHorizontal: 20, borderRadius: 14, alignItems: "center" },
  alt: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  btnText: { color: C.onGold, fontWeight: "800", fontSize: 16 },
  chip: { borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, marginRight: 8, marginBottom: 8 },
  input: { backgroundColor: C.surface, color: C.ink, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16 },
});
let glow = makeGlow();
let s = makeS();
export const rebuildUi = () => { glow = makeGlow(); s = makeS(); };

export function Btn({ title, onPress, alt, disabled, style, textStyle }: any) {
  return (
    <Pressable onPress={onPress} disabled={disabled}
      style={[s.btn, alt ? s.alt : glow, disabled && { opacity: 0.5 }, style]}>
      <Text style={[s.btnText, alt && { color: C.ink }, textStyle]}>{title}</Text>
    </Pressable>
  );
}
export function Chip({ label, on, onPress }: any) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && { backgroundColor: C.gold, borderColor: C.gold }]}>
      <Text style={{ color: on ? C.onGold : C.ink, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}
export function H({ children, style }: any) {
  return <Text style={[{ color: C.ink, fontSize: 24, fontWeight: "800" }, style]}>{children}</Text>;
}
export function Input(props: any) {
  return <TextInput placeholderTextColor={C.mute} autoCapitalize="none" {...props} style={[s.input, props.style]} />;
}
export function Label({ children }: any) {
  return <Text style={{ color: C.ink, fontWeight: "700", marginTop: 16, marginBottom: 6 }}>{children}</Text>;
}
