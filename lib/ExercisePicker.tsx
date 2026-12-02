import React, { useEffect, useMemo, useState } from "react";
import { Modal, View, Text, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { supabase } from "./supabase";
import { Alert } from "./alert";
import { Btn, Chip, H, Input, Label, C } from "./ui";

export const MUSCLES = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Forearms", "Quads", "Hamstrings", "Glutes", "Calves", "Core", "Full body"];
const EQUIPMENT = ["Barbell", "Dumbbell", "Machine", "Cable", "Bodyweight", "Kettlebell", "Other"];

let CACHE: any[] | null = null;
export async function loadExercises(force = false) {
  if (CACHE && !force) return CACHE;
  const { data } = await supabase.from("exercises")
    .select("id,name,primary_muscle,equipment,kind,created_by").order("name");
  CACHE = data || [];
  return CACHE;
}

// Search the exercise list, filter by muscle, or create your own exercise.
export default function ExercisePicker({ visible, onClose, onPick }: any) {
  const [all, setAll] = useState<any[] | null>(null);
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState("All");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [cm, setCm] = useState("Chest");
  const [eq, setEq] = useState("Barbell");
  const [bw, setBw] = useState(false);

  useEffect(() => { if (visible) { setQ(""); setCreating(false); loadExercises().then(setAll); } }, [visible]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (all || []).filter((e) => (muscle === "All" || e.primary_muscle === muscle) && (!t || e.name.toLowerCase().includes(t))).slice(0, 80);
  }, [all, q, muscle]);

  const create = async () => {
    const n = name.trim();
    if (n.length < 2) return Alert.alert("Give the exercise a name");
    const { data: u } = await supabase.auth.getUser();
    const { data, error } = await supabase.from("exercises")
      .insert({ name: n, primary_muscle: cm, equipment: eq, kind: bw ? "bodyweight_reps" : "weight_reps", created_by: u.user?.id })
      .select("id,name,primary_muscle,equipment,kind,created_by").single();
    if (error) return Alert.alert("Couldn’t create exercise", error.message);
    CACHE = [...(CACHE || []), data].sort((a, b) => a.name.localeCompare(b.name));
    setName(""); setCreating(false);
    onPick(data);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: 48, alignItems: "center" }}>
        <View style={{ flex: 1, width: "100%", maxWidth: 480, paddingHorizontal: 20 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <H>{creating ? "New exercise" : "Pick an exercise"}</H>
            <Chip label="Close" onPress={onClose} />
          </View>
          {creating ? (
            <ScrollView keyboardShouldPersistTaps="handled">
              <Label>Name</Label>
              <Input value={name} onChangeText={setName} placeholder="e.g. Cable Y-Raise" autoCapitalize="words" />
              <Label>Main muscle</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                {MUSCLES.map((m) => <Chip key={m} label={m} on={cm === m} onPress={() => setCm(m)} />)}
              </View>
              <Label>Equipment</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                {EQUIPMENT.map((m) => <Chip key={m} label={m} on={eq === m} onPress={() => setEq(m)} />)}
              </View>
              <Label>Type</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                <Chip label="Weight × reps" on={!bw} onPress={() => setBw(false)} />
                <Chip label="Bodyweight reps" on={bw} onPress={() => setBw(true)} />
              </View>
              <Btn title="Create and use" onPress={create} style={{ marginTop: 20 }} />
              <Btn alt title="Back to list" onPress={() => setCreating(false)} style={{ marginTop: 10 }} />
            </ScrollView>
          ) : (
            <>
              <Input value={q} onChangeText={setQ} placeholder="Search exercises" autoCapitalize="none" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginVertical: 10 }}>
                {["All", ...MUSCLES].map((m) => <Chip key={m} label={m} on={muscle === m} onPress={() => setMuscle(m)} />)}
              </ScrollView>
              {!all ? <ActivityIndicator color={C.gold} style={{ marginTop: 40 }} /> : (
                <ScrollView keyboardShouldPersistTaps="handled">
                  {list.map((e) => (
                    <Pressable key={e.id} onPress={() => onPick(e)}
                      style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
                      <Text style={{ color: C.ink, fontWeight: "700", fontSize: 16 }}>{e.name}</Text>
                      <Text style={{ color: C.mute, fontSize: 13 }}>{e.primary_muscle} · {e.equipment}{e.created_by ? " · custom" : ""}</Text>
                    </Pressable>
                  ))}
                  {!list.length && <Text style={{ color: C.mute, marginTop: 20 }}>No match. You can create it yourself.</Text>}
                  <Btn alt title="Create my own exercise" onPress={() => { setName(q.trim()); setCreating(true); }} style={{ marginVertical: 20 }} />
                </ScrollView>
              )}
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}
