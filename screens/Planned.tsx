import React, { useCallback, useEffect, useState } from "react";
import { View, Text, Image, Pressable, Modal, ScrollView, ActivityIndicator } from "react-native";
import { Alert } from "../lib/alert";
import { supabase } from "../lib/supabase";
import { Btn, H, C } from "../lib/ui";

const dateStr = (iso: string, long = false) =>
  new Date(iso).toLocaleDateString([], long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "short" });
const timeStr = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function Pic({ w, size }: any) {
  const url = w.buddy_photos?.[0];
  return url
    ? <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} />
    : <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#7A3E1D", alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: "#fff", fontWeight: "800", fontSize: size * 0.4 }}>{w.buddy_name[0]}</Text>
      </View>;
}

function statusOf(w: any, me: string) {
  if (w.status === "confirmed") return { label: "Confirmed", color: C.ok };
  if (w.status === "proposed") return w.proposer_id === me ? { label: "Waiting for reply", color: C.mute } : { label: "Needs your answer", color: C.gold };
  return { label: w.status[0].toUpperCase() + w.status.slice(1), color: C.mute };
}

export default function Planned({ me, onOpenChat, onChanged }: any) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [sel, setSel] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("my_workouts").select("*").order("starts_at");
    if (error) Alert.alert("Couldn’t load workouts", error.message);
    const list = data || [];
    setRows(list);
    setSel((s: any) => (s ? list.find((x: any) => x.id === s.id) || null : s));
  }, []);
  useEffect(() => { load(); }, [load]);

  const respond = async (status: string) => {
    if (!sel || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("respond_workout", { p_workout: sel.id, p_status: status });
    setBusy(false);
    if (error) return Alert.alert("Couldn’t update", error.message);
    await load();
    onChanged();
  };
  const remove = (w: any) =>
    Alert.alert("Remove this workout?", `It disappears from your list. ${w.buddy_name} keeps their own copy.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => {
        const { error } = await supabase.rpc("hide_workout", { p_workout: w.id });
        if (error) Alert.alert("Couldn’t remove", error.message);
        else { setRows((r) => (r || []).filter((x) => x.id !== w.id)); onChanged(); }
      } },
    ]);
  const confirmCancel = () =>
    Alert.alert("Cancel this workout?", `${sel.buddy_name} will see it as cancelled.`, [
      { text: "Keep it", style: "cancel" },
      { text: "Cancel workout", style: "destructive", onPress: () => respond("cancelled") },
    ]);

  if (!rows) return <ActivityIndicator color={C.gold} style={{ marginTop: 80 }} />;

  const t = (w: any) => new Date(w.starts_at).getTime();
  const byName = (a: any, b: any) => a.buddy_name.localeCompare(b.buddy_name);
  const now = Date.now();
  // Upcoming: soonest first, then by name. Once the time passes, it moves to Past (newest first).
  const upcoming = rows.filter((w) => ["proposed", "confirmed"].includes(w.status) && t(w) > now).sort((a, b) => t(a) - t(b) || byName(a, b));
  const past = rows.filter((w) => !upcoming.includes(w)).sort((a, b) => t(b) - t(a) || byName(a, b));

  const Row = ({ w, dim }: any) => {
    const st = statusOf(w, me);
    return (
      <Pressable onPress={() => setSel(w)} style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 12, marginBottom: 10, opacity: dim ? 0.6 : 1 }}>
        <Pic w={w} size={52} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.ink, fontWeight: "800", fontSize: 16 }}>{w.buddy_name}</Text>
          <Text style={{ color: C.ink }}>{dateStr(w.starts_at)} · {timeStr(w.starts_at)}</Text>
          <Text style={{ color: st.color, fontWeight: "700", fontSize: 12, marginTop: 2 }}>{st.label}</Text>
        </View>
        {dim && (
          <Pressable hitSlop={12} onPress={() => remove(w)} style={{ padding: 6 }}>
            <Text style={{ color: C.mute, fontSize: 20, fontWeight: "700" }}>✕</Text>
          </Pressable>
        )}
      </Pressable>
    );
  };

  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <H style={{ marginBottom: 12 }}>Planned workouts</H>
        {!rows.length && (
          <View style={{ alignItems: "center", marginTop: 60 }}>
            <H>Nothing planned yet</H>
            <Text style={{ color: C.mute, textAlign: "center", marginTop: 8 }}>Open a chat and tap Workout to plan a session with a buddy.</Text>
          </View>
        )}
        {upcoming.map((w) => <Row key={w.id} w={w} />)}
        {past.length > 0 && <Text style={{ color: C.mute, fontWeight: "700", marginTop: 16, marginBottom: 10 }}>Past and cancelled (removed automatically after 7 days)</Text>}
        {past.map((w) => <Row key={w.id} w={w} dim />)}
      </ScrollView>

      <Modal visible={!!sel} animationType="slide" onRequestClose={() => setSel(null)}>
        <View style={{ flex: 1, backgroundColor: C.bg }}>
          {sel && (
            <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 56, alignItems: "center" }}>
              <Pic w={sel} size={96} />
              <Text style={{ color: C.mute, marginTop: 12 }}>Workout with</Text>
              <H style={{ fontSize: 30 }}>{sel.buddy_name}</H>
              <Text style={{ color: statusOf(sel, me).color, fontWeight: "800", marginTop: 6 }}>{statusOf(sel, me).label}</Text>

              <View style={{ width: "100%", backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 16, marginTop: 20, gap: 14 }}>
                <Detail label="Date" value={dateStr(sel.starts_at, true)} />
                <Detail label="Time" value={timeStr(sel.starts_at)} />
                <Detail label="Where" value={sel.gym_name} sub={sel.gym_address} />
                <View>
                  <Text style={{ color: C.mute, fontSize: 12, fontWeight: "700" }}>TRAINING</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 6 }}>
                    {(sel.focus?.length ? sel.focus : ["Not set"]).map((f: string) => (
                      <Text key={f} style={{ color: C.onGold, backgroundColor: C.gold, fontWeight: "700", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, marginRight: 6, marginBottom: 6, overflow: "hidden" }}>{f}</Text>
                    ))}
                  </View>
                </View>
              </View>

              <View style={{ width: "100%", gap: 10, marginTop: 20 }}>
                {sel.status === "proposed" && sel.proposer_id !== me && (
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <Btn title="Accept" style={{ flex: 1 }} disabled={busy} onPress={() => respond("confirmed")} />
                    <Btn alt title="Decline" style={{ flex: 1 }} disabled={busy} onPress={() => respond("declined")} />
                  </View>
                )}
                <Btn alt title={`Open chat with ${sel.buddy_name}`} onPress={() => { const id = sel.match_id; setSel(null); onOpenChat(id); }} />
                {["proposed", "confirmed"].includes(sel.status) && (sel.status === "confirmed" || sel.proposer_id === me) && (
                  <Btn alt title="Cancel workout" style={{ borderColor: C.bad }} textStyle={{ color: C.bad }} onPress={confirmCancel} />
                )}
                <Btn alt title="Close" onPress={() => setSel(null)} />
              </View>
            </ScrollView>
          )}
        </View>
      </Modal>
    </>
  );
}

function Detail({ label, value, sub }: any) {
  return (
    <View>
      <Text style={{ color: C.mute, fontSize: 12, fontWeight: "700" }}>{label.toUpperCase()}</Text>
      <Text style={{ color: C.ink, fontSize: 18, fontWeight: "700" }}>{value}</Text>
      {!!sub && <Text style={{ color: C.mute }}>{sub}</Text>}
    </View>
  );
}
