import React, { useCallback, useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, Modal, ActivityIndicator } from "react-native";
import { supabase } from "../lib/supabase";
import { Alert } from "../lib/alert";
import ExercisePicker from "../lib/ExercisePicker";
import { Btn, Chip, H, Input, Label, C } from "../lib/ui";

const num = (t: any) => { const v = parseFloat(String(t).replace(",", ".")); return isNaN(v) ? 0 : v; };
const kg = (n: number) => `${Number(n)} kg`;

export default function PRs() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [ed, setEd] = useState<any>(null);     // { exercise, kind, weight, reps, existing }
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("pr_records")
      .select("*, exercises(name,primary_muscle,kind)").order("updated_at", { ascending: false });
    if (error) Alert.alert("Couldn’t load PRs", error.message);
    // group both PR types per exercise
    const map = new Map<string, any>();
    for (const r of data || []) {
      const g = map.get(r.exercise_id) || { exercise_id: r.exercise_id, exercise: { id: r.exercise_id, ...r.exercises }, one_rm: null, max_reps: null, at: r.updated_at };
      g[r.kind] = r;
      map.set(r.exercise_id, g);
    }
    setRows(Array.from(map.values()));
  }, []);
  useEffect(() => { load(); }, [load]);

  const openNew = () => setEd({ exercise: null, kind: "one_rm", weight: "", reps: "", existing: false });
  const openEdit = (g: any, kind: string) => {
    const r = g[kind];
    setEd({ exercise: g.exercise, kind, weight: r ? String(Number(r.weight_kg)) : "", reps: r ? String(r.reps) : "", existing: !!r });
  };

  const save = async () => {
    if (!ed.exercise) return Alert.alert("Pick an exercise first");
    const w = num(ed.weight), reps = ed.kind === "one_rm" ? 1 : Math.round(num(ed.reps));
    const bodyweight = ed.exercise.kind === "bodyweight_reps";
    if (!bodyweight && w <= 0) return Alert.alert("Enter the weight in kg");
    if (ed.kind === "max_reps" && reps < 1) return Alert.alert("Enter how many reps");
    setBusy(true);
    const { error } = await supabase.rpc("set_pr", { p_exercise: ed.exercise.id, p_kind: ed.kind, p_weight: w, p_reps: reps });
    setBusy(false);
    if (error) return Alert.alert("Couldn’t save", error.message);
    setEd(null); load();
  };
  const remove = () =>
    Alert.alert("Delete this PR?", "It disappears from your list.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        await supabase.from("pr_records").delete().eq("exercise_id", ed.exercise.id).eq("kind", ed.kind);
        setEd(null); load();
      } },
    ]);

  if (!rows) return <ActivityIndicator color={C.gold} style={{ marginTop: 80 }} />;

  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <H>Personal records</H>
          <Btn title="Add PR" onPress={openNew} style={{ paddingVertical: 10 }} />
        </View>
        {!rows.length && (
          <View style={{ alignItems: "center", marginTop: 50 }}>
            <H>No PRs yet</H>
            <Text style={{ color: C.mute, textAlign: "center", marginTop: 8 }}>Add your 1 rep max or your most reps in a set for any exercise.</Text>
          </View>
        )}
        {rows.map((g) => (
          <View key={g.exercise_id} style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14, marginBottom: 10 }}>
            <Text style={{ color: C.ink, fontWeight: "800", fontSize: 17 }}>{g.exercise.name}</Text>
            <Text style={{ color: C.mute, fontSize: 12, marginBottom: 8 }}>{g.exercise.primary_muscle}</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {(["one_rm", "max_reps"] as const).map((k) => (
                <Pressable key={k} onPress={() => openEdit(g, k)} style={{ flex: 1, borderRadius: 12, borderWidth: 1, borderColor: g[k] ? C.gold : C.line, padding: 10 }}>
                  <Text style={{ color: C.mute, fontSize: 11, fontWeight: "700" }}>{k === "one_rm" ? "1 REP MAX" : "MOST REPS"}</Text>
                  <Text style={{ color: g[k] ? C.gold : C.mute, fontWeight: "800", fontSize: 18 }}>
                    {g[k] ? (k === "one_rm" ? kg(g[k].weight_kg) : `${g[k].reps} × ${kg(g[k].weight_kg)}`) : "+ Add"}
                  </Text>
                  {!!g[k] && <Text style={{ color: C.mute, fontSize: 11 }}>{new Date(g[k].achieved_on).toLocaleDateString()}</Text>}
                </Pressable>
              ))}
            </View>
          </View>
        ))}
        <Text style={{ color: C.mute, fontSize: 12, marginTop: 8 }}>Weights are in kg.</Text>
      </ScrollView>

      <Modal visible={!!ed} transparent animationType="slide" onRequestClose={() => setEd(null)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(10,6,3,0.7)" }} onPress={() => setEd(null)} />
        <View style={{ backgroundColor: C.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 34, alignItems: "center" }}>
          {ed && (
            <View style={{ width: "100%", maxWidth: 480 }}>
              <H>{ed.existing ? "Update PR" : "Add a PR"}</H>
              <Label>Exercise</Label>
              <Pressable onPress={() => !ed.existing && setPicker(true)} style={{ backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 14 }}>
                <Text style={{ color: ed.exercise ? C.ink : C.mute, fontWeight: "700", fontSize: 16 }}>{ed.exercise ? ed.exercise.name : "Tap to choose"}</Text>
              </Pressable>
              <Label>Type</Label>
              <View style={{ flexDirection: "row" }}>
                <Chip label="1 Rep Max" on={ed.kind === "one_rm"} onPress={() => !ed.existing && setEd({ ...ed, kind: "one_rm" })} />
                <Chip label="Most reps in a set" on={ed.kind === "max_reps"} onPress={() => !ed.existing && setEd({ ...ed, kind: "max_reps" })} />
              </View>
              <Label>Weight (kg){ed.exercise?.kind === "bodyweight_reps" ? " — 0 for bodyweight" : ""}</Label>
              <Input value={ed.weight} onChangeText={(t: string) => setEd({ ...ed, weight: t })} keyboardType="decimal-pad" placeholder="0" />
              {ed.kind === "max_reps" && (
                <>
                  <Label>Reps</Label>
                  <Input value={ed.reps} onChangeText={(t: string) => setEd({ ...ed, reps: t })} keyboardType="number-pad" placeholder="0" />
                </>
              )}
              <Btn title="Save" onPress={save} disabled={busy} style={{ marginTop: 18 }} />
              {ed.existing && <Btn alt title="Delete this PR" onPress={remove} style={{ marginTop: 10, borderColor: C.bad }} textStyle={{ color: C.bad }} />}
            </View>
          )}
        </View>
      </Modal>
      <ExercisePicker visible={picker} onClose={() => setPicker(false)} onPick={(e: any) => { setEd((s: any) => ({ ...s, exercise: e })); setPicker(false); }} />
    </>
  );
}
