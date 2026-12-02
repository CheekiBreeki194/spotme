import React, { useCallback, useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, Modal, ActivityIndicator } from "react-native";
import { supabase } from "../lib/supabase";
import { Alert } from "../lib/alert";
import ExercisePicker from "../lib/ExercisePicker";
import { Btn, Chip, H, Input, Label, C } from "../lib/ui";

const num = (t: any) => { const v = parseFloat(String(t).replace(",", ".")); return isNaN(v) ? 0 : v; };
const pad2 = (n: number) => String(n).padStart(2, "0");
const clock = (ms: number) => { const s = Math.floor(ms / 1000); return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`; };

type SetRow = { weight: string; reps: string; done: boolean };
type SessEx = { exercise_id: string; name: string; last?: string; sets: SetRow[] };

function Stepper({ value, onChange, min, max }: any) {
  const b = { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" } as const;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Pressable style={b} onPress={() => onChange(Math.max(min, value - 1))}><Text style={{ color: C.ink, fontSize: 18 }}>−</Text></Pressable>
      <Text style={{ color: C.ink, fontWeight: "800", minWidth: 22, textAlign: "center" }}>{value}</Text>
      <Pressable style={b} onPress={() => onChange(Math.min(max, value + 1))}><Text style={{ color: C.ink, fontSize: 18 }}>+</Text></Pressable>
    </View>
  );
}

async function lastSets(ids: string[]) {
  const { data } = await supabase.from("log_sets").select("exercise_id,weight_kg,reps,created_at")
    .in("exercise_id", ids).order("created_at", { ascending: false }).limit(300);
  const out: any = {};
  for (const s of data || []) if (!out[s.exercise_id]) out[s.exercise_id] = s;
  return out;
}
const mkEx = (id: string, name: string, sets: number, reps: number, last?: any): SessEx => ({
  exercise_id: id, name,
  last: last ? `${Number(last.weight_kg)} kg × ${last.reps}` : undefined,
  sets: Array.from({ length: sets }, () => ({ weight: last ? String(Number(last.weight_kg)) : "", reps: String(reps), done: false })),
});

export default function Tracker({ me }: any) {
  const [routines, setRoutines] = useState<any[] | null>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [openLog, setOpenLog] = useState<string | null>(null);
  const [ed, setEd] = useState<any>(null);          // routine editor
  const [sess, setSess] = useState<any>(null);      // running session
  const [summary, setSummary] = useState<any>(null);
  const [picker, setPicker] = useState<null | "ed" | "sess">(null);
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);

  const load = useCallback(async () => {
    const [r, l] = await Promise.all([
      supabase.from("routines").select("id,name,created_at,routine_exercises(id,exercise_id,position,target_sets,target_reps,exercises(name,primary_muscle))").order("created_at"),
      supabase.from("workout_logs").select("id,name,started_at,finished_at,log_sets(set_no,weight_kg,reps,exercise_id,exercises(name))").order("started_at", { ascending: false }).limit(15),
    ]);
    if (r.error) Alert.alert("Couldn’t load workouts", r.error.message);
    setRoutines(r.data || []);
    setLogs(l.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!sess) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, [!!sess]);

  // ---------- routine editor ----------
  const newRoutine = () => setEd({ id: null, name: "", exs: [] });
  const editRoutine = (r: any) => setEd({
    id: r.id, name: r.name,
    exs: [...r.routine_exercises].sort((a: any, b: any) => a.position - b.position)
      .map((e: any) => ({ exercise_id: e.exercise_id, name: e.exercises.name, sets: e.target_sets, reps: e.target_reps })),
  });
  const saveRoutine = async () => {
    if (!ed.name.trim()) return Alert.alert("Give your workout a name");
    if (!ed.exs.length) return Alert.alert("Add at least one exercise");
    setBusy(true);
    let id = ed.id;
    if (id) {
      await supabase.from("routines").update({ name: ed.name.trim() }).eq("id", id);
      await supabase.from("routine_exercises").delete().eq("routine_id", id);
    } else {
      const { data, error } = await supabase.from("routines").insert({ user_id: me, name: ed.name.trim() }).select("id").single();
      if (error) { setBusy(false); return Alert.alert("Couldn’t save", error.message); }
      id = data.id;
    }
    const { error } = await supabase.from("routine_exercises").insert(
      ed.exs.map((e: any, i: number) => ({ routine_id: id, exercise_id: e.exercise_id, position: i, target_sets: e.sets, target_reps: e.reps })));
    setBusy(false);
    if (error) return Alert.alert("Couldn’t save exercises", error.message);
    setEd(null); load();
  };
  const deleteRoutine = () =>
    Alert.alert("Delete this workout?", "Your logged history stays.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => { await supabase.from("routines").delete().eq("id", ed.id); setEd(null); load(); } },
    ]);

  // ---------- running a session ----------
  const start = async (r?: any) => {
    const exs = r ? [...r.routine_exercises].sort((a: any, b: any) => a.position - b.position) : [];
    const last = exs.length ? await lastSets(exs.map((e: any) => e.exercise_id)) : {};
    setSess({
      routine_id: r?.id ?? null, name: r?.name ?? "Quick workout", started: Date.now(),
      exercises: exs.map((e: any) => mkEx(e.exercise_id, e.exercises.name, e.target_sets, e.target_reps, last[e.exercise_id])),
    });
  };
  const patchSet = (ei: number, si: number, patch: Partial<SetRow>) =>
    setSess((s: any) => ({ ...s, exercises: s.exercises.map((e: SessEx, i: number) => i !== ei ? e : { ...e, sets: e.sets.map((x, j) => j !== si ? x : { ...x, ...patch }) }) }));
  const addSet = (ei: number) =>
    setSess((s: any) => ({ ...s, exercises: s.exercises.map((e: SessEx, i: number) => {
      if (i !== ei) return e;
      const p = e.sets[e.sets.length - 1];
      return { ...e, sets: [...e.sets, { weight: p?.weight ?? "", reps: p?.reps ?? "10", done: false }] };
    }) }));
  const cancelSession = () =>
    Alert.alert("Discard this workout?", "Nothing will be saved.", [
      { text: "Keep going", style: "cancel" }, { text: "Discard", style: "destructive", onPress: () => setSess(null) },
    ]);

  const finish = async () => {
    const done: any[] = [];
    for (const e of sess.exercises) e.sets.forEach((s: SetRow) => { if (s.done && num(s.reps) > 0) done.push({ e, w: num(s.weight), reps: Math.round(num(s.reps)) }); });
    if (!done.length) return Alert.alert("Nothing logged yet", "Tick at least one set as done.");
    setBusy(true);
    const { data: log, error } = await supabase.from("workout_logs").insert({
      user_id: me, routine_id: sess.routine_id, name: sess.name,
      started_at: new Date(sess.started).toISOString(), finished_at: new Date().toISOString(),
    }).select("id").single();
    if (error) { setBusy(false); return Alert.alert("Couldn’t save", error.message); }
    const { error: e2 } = await supabase.from("log_sets").insert(
      done.map((x, n) => ({ log_id: log.id, exercise_id: x.e.exercise_id, set_no: n + 1, weight_kg: x.w, reps: x.reps })));
    if (e2) { setBusy(false); return Alert.alert("Couldn’t save sets", e2.message); }

    // suggest new PRs
    const ids = Array.from(new Set(done.map((x) => x.e.exercise_id)));
    const { data: cur } = await supabase.from("pr_records").select("*").in("exercise_id", ids);
    const prs: any[] = [];
    for (const id of ids) {
      const sets = done.filter((x) => x.e.exercise_id === id);
      const name = sets[0].e.name;
      const one = sets.filter((x) => x.reps === 1).sort((a, b) => b.w - a.w)[0];
      const c1 = (cur || []).find((r: any) => r.exercise_id === id && r.kind === "one_rm");
      if (one && one.w > Number(c1?.weight_kg ?? 0)) prs.push({ exercise_id: id, name, kind: "one_rm", w: one.w, reps: 1 });
      const most = [...sets].sort((a, b) => b.reps - a.reps || b.w - a.w)[0];
      const cm = (cur || []).find((r: any) => r.exercise_id === id && r.kind === "max_reps");
      if (most && most.reps > 1 && (!cm || (most.reps > cm.reps && most.w >= Number(cm.weight_kg)))) prs.push({ exercise_id: id, name, kind: "max_reps", w: most.w, reps: most.reps });
    }
    setBusy(false);
    setSummary({ sets: done.length, volume: Math.round(done.reduce((a, x) => a + x.w * x.reps, 0)), mins: Math.max(1, Math.round((Date.now() - sess.started) / 60000)), prs, saved: {} });
    setSess(null); load();
  };
  const savePr = async (p: any, i: number) => {
    const { error } = await supabase.rpc("set_pr", { p_exercise: p.exercise_id, p_kind: p.kind, p_weight: p.w, p_reps: p.reps });
    if (error) return Alert.alert("Couldn’t save PR", error.message);
    setSummary((s: any) => ({ ...s, saved: { ...s.saved, [i]: true } }));
  };

  if (!routines) return <ActivityIndicator color={C.gold} style={{ marginTop: 80 }} />;

  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <H>My workouts ({routines.length}/5)</H>
        <Text style={{ color: C.mute, marginBottom: 12 }}>Save up to 5 workouts, then tap Start to log your sets.</Text>
        {routines.map((r) => (
          <View key={r.id} style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14, marginBottom: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.ink, fontWeight: "800", fontSize: 17 }}>{r.name}</Text>
                <Text style={{ color: C.mute, fontSize: 13 }}>{r.routine_exercises.length} exercises</Text>
              </View>
              <Chip label="Edit" onPress={() => editRoutine(r)} />
              <Btn title="Start" onPress={() => start(r)} style={{ paddingVertical: 9, paddingHorizontal: 18 }} />
            </View>
          </View>
        ))}
        <Btn title="New workout" onPress={newRoutine} disabled={routines.length >= 5} style={{ marginTop: 6 }} />
        {routines.length >= 5 && <Text style={{ color: C.mute, fontSize: 12, marginTop: 6 }}>You’re at the limit of 5. Delete one to add another.</Text>}
        <Btn alt title="Start an empty workout" onPress={() => start()} style={{ marginTop: 10 }} />

        <H style={{ marginTop: 28, marginBottom: 10 }}>History</H>
        {!logs.length && <Text style={{ color: C.mute }}>Finished workouts show up here.</Text>}
        {logs.map((l) => {
          const vol = Math.round(l.log_sets.reduce((a: number, s: any) => a + Number(s.weight_kg) * s.reps, 0));
          const byEx: any = {};
          for (const s of [...l.log_sets].sort((a: any, b: any) => a.set_no - b.set_no)) (byEx[s.exercises.name] = byEx[s.exercises.name] || []).push(s);
          return (
            <Pressable key={l.id} onPress={() => setOpenLog(openLog === l.id ? null : l.id)}
              style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14, marginBottom: 10 }}>
              <Text style={{ color: C.ink, fontWeight: "800" }}>{l.name}</Text>
              <Text style={{ color: C.mute, fontSize: 13 }}>
                {new Date(l.started_at).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })} · {l.log_sets.length} sets · {vol} kg total
              </Text>
              {openLog === l.id && Object.keys(byEx).map((n) => (
                <View key={n} style={{ marginTop: 8 }}>
                  <Text style={{ color: C.gold, fontWeight: "700" }}>{n}</Text>
                  <Text style={{ color: C.ink }}>{byEx[n].map((s: any) => `${Number(s.weight_kg)}×${s.reps}`).join("   ")}</Text>
                </View>
              ))}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* routine editor */}
      <Modal visible={!!ed} animationType="slide" onRequestClose={() => setEd(null)}>
        <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", paddingTop: 48 }}>
          {ed && (
            <ScrollView style={{ width: "100%", maxWidth: 480 }} contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
              <H>{ed.id ? "Edit workout" : "New workout"}</H>
              <Label>Name</Label>
              <Input value={ed.name} onChangeText={(t: string) => setEd({ ...ed, name: t })} placeholder="e.g. Push Day" autoCapitalize="words" maxLength={40} />
              <Label>Exercises</Label>
              {ed.exs.map((e: any, i: number) => (
                <View key={i} style={{ backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 12, marginBottom: 8 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: C.ink, fontWeight: "700", flex: 1 }}>{e.name}</Text>
                    <Text onPress={() => setEd({ ...ed, exs: ed.exs.filter((_: any, j: number) => j !== i) })} style={{ color: C.bad, fontWeight: "700" }}>Remove</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 10 }}>
                    <View><Text style={{ color: C.mute, fontSize: 11 }}>SETS</Text><Stepper value={e.sets} min={1} max={20} onChange={(v: number) => setEd({ ...ed, exs: ed.exs.map((x: any, j: number) => j === i ? { ...x, sets: v } : x) })} /></View>
                    <View><Text style={{ color: C.mute, fontSize: 11 }}>REPS</Text><Stepper value={e.reps} min={1} max={100} onChange={(v: number) => setEd({ ...ed, exs: ed.exs.map((x: any, j: number) => j === i ? { ...x, reps: v } : x) })} /></View>
                  </View>
                </View>
              ))}
              <Btn alt title="Add exercise" onPress={() => setPicker("ed")} />
              <Btn title="Save workout" onPress={saveRoutine} disabled={busy} style={{ marginTop: 16 }} />
              {ed.id && <Btn alt title="Delete workout" onPress={deleteRoutine} style={{ marginTop: 10, borderColor: C.bad }} textStyle={{ color: C.bad }} />}
              <Btn alt title="Cancel" onPress={() => setEd(null)} style={{ marginTop: 10 }} />
            </ScrollView>
          )}
        </View>
      </Modal>

      {/* running session */}
      <Modal visible={!!sess} animationType="slide" onRequestClose={cancelSession}>
        <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", paddingTop: 48 }}>
          {sess && (
            <ScrollView style={{ width: "100%", maxWidth: 480 }} contentContainerStyle={{ padding: 20, paddingBottom: 80 }} keyboardShouldPersistTaps="handled">
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View><H>{sess.name}</H><Text style={{ color: C.gold, fontWeight: "800", fontSize: 18 }}>{clock(Date.now() - sess.started)}</Text></View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Chip label="Discard" onPress={cancelSession} />
                  <Btn title="Finish" onPress={finish} disabled={busy} style={{ paddingVertical: 9, paddingHorizontal: 18 }} />
                </View>
              </View>
              {sess.exercises.map((e: SessEx, ei: number) => (
                <View key={ei} style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14, marginTop: 14 }}>
                  <Text style={{ color: C.ink, fontWeight: "800", fontSize: 17 }}>{e.name}</Text>
                  {!!e.last && <Text style={{ color: C.mute, fontSize: 12 }}>Last time: {e.last}</Text>}
                  <View style={{ flexDirection: "row", marginTop: 10, gap: 8 }}>
                    <Text style={{ color: C.mute, fontSize: 11, width: 24 }}>SET</Text>
                    <Text style={{ color: C.mute, fontSize: 11, flex: 1 }}>KG</Text>
                    <Text style={{ color: C.mute, fontSize: 11, flex: 1 }}>REPS</Text>
                    <View style={{ width: 44 }} />
                  </View>
                  {e.sets.map((s, si) => (
                    <View key={si} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 }}>
                      <Text style={{ color: C.ink, fontWeight: "700", width: 24 }}>{si + 1}</Text>
                      <Input value={s.weight} onChangeText={(t: string) => patchSet(ei, si, { weight: t })} keyboardType="decimal-pad" placeholder="0" style={{ flex: 1, padding: 8, textAlign: "center" }} />
                      <Input value={s.reps} onChangeText={(t: string) => patchSet(ei, si, { reps: t })} keyboardType="number-pad" placeholder="0" style={{ flex: 1, padding: 8, textAlign: "center" }} />
                      <Pressable onPress={() => patchSet(ei, si, { done: !s.done })}
                        style={{ width: 44, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: s.done ? C.gold : C.bg, borderWidth: 1, borderColor: s.done ? C.gold : C.line }}>
                        <Text style={{ color: s.done ? C.onGold : C.mute, fontWeight: "900" }}>✓</Text>
                      </Pressable>
                    </View>
                  ))}
                  <Btn alt title="+ Add set" onPress={() => addSet(ei)} style={{ marginTop: 10, paddingVertical: 9 }} />
                </View>
              ))}
              <Btn alt title="Add exercise" onPress={() => setPicker("sess")} style={{ marginTop: 14 }} />
            </ScrollView>
          )}
        </View>
      </Modal>

      {/* finished: summary + PR suggestions */}
      <Modal visible={!!summary} transparent animationType="fade" onRequestClose={() => setSummary(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(10,6,3,0.75)", justifyContent: "center", padding: 28, alignItems: "center" }}>
          {summary && (
            <View style={{ width: "100%", maxWidth: 440, backgroundColor: C.surface, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 22 }}>
              <H>Workout saved</H>
              <Text style={{ color: C.mute, marginVertical: 8 }}>{summary.mins} min · {summary.sets} sets · {summary.volume} kg total</Text>
              {summary.prs.length > 0 && <Text style={{ color: C.gold, fontWeight: "800", marginTop: 6 }}>Possible new PRs</Text>}
              {summary.prs.map((p: any, i: number) => (
                <View key={i} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8, gap: 8 }}>
                  <Text style={{ color: C.ink, flex: 1 }}>{p.name}: {p.kind === "one_rm" ? `1RM ${p.w} kg` : `${p.reps} × ${p.w} kg`}</Text>
                  <Btn alt={!!summary.saved[i]} title={summary.saved[i] ? "Saved" : "Save PR"} disabled={!!summary.saved[i]} onPress={() => savePr(p, i)} style={{ paddingVertical: 8, paddingHorizontal: 14 }} />
                </View>
              ))}
              <Btn title="Done" onPress={() => setSummary(null)} style={{ marginTop: 18 }} />
            </View>
          )}
        </View>
      </Modal>

      <ExercisePicker visible={!!picker} onClose={() => setPicker(null)} onPick={async (ex: any) => {
        const which = picker; setPicker(null);
        if (which === "ed") setEd((s: any) => ({ ...s, exs: [...s.exs, { exercise_id: ex.id, name: ex.name, sets: 3, reps: 10 }] }));
        else { const l = await lastSets([ex.id]); setSess((s: any) => ({ ...s, exercises: [...s.exercises, mkEx(ex.id, ex.name, 3, 10, l[ex.id])] })); }
      }} />
    </>
  );
}
