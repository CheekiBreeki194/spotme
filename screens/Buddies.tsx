import React, { useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, Image, Modal, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import { Alert } from "../lib/alert";
import { supabase } from "../lib/supabase";
import { Btn, Chip, H, Input, Label, C, FOCUS } from "../lib/ui";
import GymSearch from "../lib/GymSearch";
// The native picker doesn't exist on the web, where we use the browser's own date and time inputs.
const DTP: any = Platform.OS === "web" ? null : require("@react-native-community/datetimepicker");
const DateTimePicker: any = DTP?.default;
const DateTimePickerAndroid: any = DTP?.DateTimePickerAndroid;
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export function BuddyList({ onOpen }: any) {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    supabase.from("my_buddies").select("*").order("matched_at", { ascending: false }).then(({ data }) => setRows(data || []));
  }, []);
  if (!rows) return <ActivityIndicator color={C.gold} style={{ marginTop: 80 }} />;
  if (!rows.length) return (
    <View style={{ alignItems: "center", marginTop: 80, padding: 20 }}>
      <H>No buddies yet</H>
      <Text style={{ color: C.mute, textAlign: "center", marginTop: 8 }}>Swipe right on people whose schedule fits yours.</Text>
    </View>
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 20 }}>
      <H style={{ marginBottom: 12 }}>Your buddies</H>
      {rows.map((b) => (
        <Pressable key={b.match_id} onPress={() => onOpen(b)}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 12, marginBottom: 10 }}>
          <Avatar b={b} />
          <View>
            <Text style={{ color: C.ink, fontWeight: "700", fontSize: 16 }}>{b.display_name}, {b.age}</Text>
            <Text style={{ color: C.mute }}>{b.gym_name || b.level}</Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Avatar({ b }: any) {
  return b.photos?.[0]
    ? <Image source={{ uri: b.photos[0] }} style={{ width: 46, height: 46, borderRadius: 23 }} />
    : <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: "#7A3E1D", alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: "#fff", fontWeight: "800", fontSize: 18 }}>{b.display_name[0]}</Text>
      </View>;
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function Chat({ buddy, me, onBack, onGone }: any) {
  const [msgs, setMsgs] = useState<any[]>([]);
  const [ws, setWs] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState<null | "main" | "report">(null);
  const scroller = useRef<any>(null);
  const mid = buddy.match_id;

  const load = async () => {
    const [m, w] = await Promise.all([
      supabase.from("messages").select("*").eq("match_id", mid).order("created_at"),
      supabase.from("workouts").select("*").eq("match_id", mid),
    ]);
    setMsgs(m.data || []);
    setWs(w.data || []);
  };

  useEffect(() => {
    load();
    const ch = supabase.channel("match-" + mid)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${mid}` },
        (p: any) => setMsgs((a) => (a.some((x) => x.id === p.new.id) ? a : [...a, p.new])))
      .on("postgres_changes", { event: "*", schema: "public", table: "workouts", filter: `match_id=eq.${mid}` }, () => load())
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "matches" },
        (p: any) => { if (p.old?.id === mid) { Alert.alert("This match has ended"); onGone(); } })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [mid]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    const { data, error } = await supabase.from("messages").insert({ match_id: mid, sender_id: me, body }).select().single();
    if (error) Alert.alert("Message not sent", error.message);
    else setMsgs((a) => (a.some((x) => x.id === data.id) ? a : [...a, data]));
  };

  const respond = async (id: string, status: string) => {
    const { error } = await supabase.rpc("respond_workout", { p_workout: id, p_status: status });
    if (error) Alert.alert("Couldn’t update", error.message); else load();
  };

  const unmatch = () => {
    setMenu(null);
    Alert.alert(`Unmatch with ${buddy.display_name}?`, "The chat is deleted for both of you. You’ll still see each other in Discover, and if you both like each other again you match again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Unmatch", style: "destructive", onPress: async () => {
        const { error } = await supabase.rpc("unmatch", { p_match: mid });
        if (error) Alert.alert("Couldn’t unmatch", error.message); else onGone();
      } },
    ]);
  };
  const block = () => {
    setMenu(null);
    Alert.alert(`Block ${buddy.display_name}?`, "You’ll disappear from each other for good and the chat is deleted.", [
      { text: "Cancel", style: "cancel" },
      { text: "Block", style: "destructive", onPress: async () => { await supabase.rpc("block_user", { p_target: buddy.buddy_id }); onGone(); } },
    ]);
  };
  const report = async (reason: string) => {
    setMenu(null);
    const { error } = await supabase.from("reports").insert({ reporter_id: me, reported_id: buddy.buddy_id, reason, context: "chat" });
    Alert.alert(error ? "Couldn’t send report" : "Report sent", error?.message || "Thanks. We’ll review it.");
  };

  const items = [
    ...msgs.map((m) => ({ ...m, kind: "m" })),
    ...ws.map((w) => ({ ...w, kind: "w" })),
  ].sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingBottom: 8 }}>
        <Chip label="Back" onPress={onBack} />
        <Avatar b={buddy} />
        <Text style={{ color: C.ink, fontWeight: "800", fontSize: 18, flex: 1 }} numberOfLines={1}>{buddy.display_name}</Text>
        <Chip label="•••" onPress={() => setMenu("main")} />
      </View>
      <ScrollView ref={scroller} contentContainerStyle={{ padding: 20, gap: 8 }}
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}>
        {!items.length && <Text style={{ color: C.mute, textAlign: "center" }}>Say hi, or propose a workout to get started.</Text>}
        {items.map((it) => it.kind === "m" ? (
          <View key={it.id} style={{ alignSelf: it.sender_id === me ? "flex-end" : "flex-start", maxWidth: "80%", padding: 10, borderRadius: 16,
            backgroundColor: it.sender_id === me ? C.gold : C.surface, borderWidth: 1, borderColor: it.sender_id === me ? C.gold : C.line }}>
            <Text style={{ color: it.sender_id === me ? C.onGold : C.ink }}>{it.body}</Text>
          </View>
        ) : (
          <View key={it.id} style={{ alignSelf: "center", width: "90%", padding: 12, borderRadius: 16, backgroundColor: C.surface, alignItems: "center",
            borderWidth: 2, borderStyle: it.status === "proposed" ? "dashed" : "solid", borderColor: it.status === "confirmed" ? C.ok : it.status === "proposed" ? C.gold : C.line }}>
            <Text style={{ color: C.ink, fontWeight: "800", fontSize: 17 }}>{fmt(it.starts_at)}</Text>
            <Text style={{ color: C.mute }}>{it.gym_name}</Text>
            {!!it.focus?.length && <Text style={{ color: C.gold, fontWeight: "700", marginTop: 2 }}>{it.focus.join(" · ")}</Text>}
            {it.status === "proposed" && it.proposer_id !== me ? (
              <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                <Btn title="Accept" onPress={() => respond(it.id, "confirmed")} style={{ paddingVertical: 8 }} />
                <Btn alt title="Decline" onPress={() => respond(it.id, "declined")} style={{ paddingVertical: 8 }} />
              </View>
            ) : (
              <Text style={{ color: it.status === "confirmed" ? C.ok : C.mute, fontWeight: "700", marginTop: 4 }}>
                {it.status === "proposed" ? `Waiting for ${buddy.display_name}` : it.status[0].toUpperCase() + it.status.slice(1)}
              </Text>
            )}
            {(it.status === "proposed" || it.status === "confirmed") && it.proposer_id === me &&
              <Text onPress={() => respond(it.id, "cancelled")} style={{ color: C.bad, marginTop: 6 }}>Cancel</Text>}
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: "row", gap: 8, padding: 12, paddingTop: 4 }}>
        <Btn alt title="Workout" onPress={() => setSheet(true)} style={{ paddingHorizontal: 12 }} />
        <Input value={text} onChangeText={setText} placeholder="Message" style={{ flex: 1 }} onSubmitEditing={send} returnKeyType="send" autoCapitalize="sentences" />
        <Btn title="Send" onPress={send} style={{ paddingHorizontal: 14 }} />
      </View>
      <Modal visible={!!menu} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(30,16,6,0.6)", justifyContent: "flex-end" }} onPress={() => setMenu(null)}>
          <View style={{ backgroundColor: C.surface, padding: 20, paddingBottom: 32, borderTopLeftRadius: 22, borderTopRightRadius: 22, gap: 10 }}>
            {menu === "main" ? (
              <>
                <Btn alt title="Unmatch" onPress={unmatch} />
                <Btn alt title="Report" onPress={() => setMenu("report")} />
                <Btn alt title="Block" onPress={block} style={{ borderColor: C.bad }} />
                <Btn alt title="Cancel" onPress={() => setMenu(null)} />
              </>
            ) : (
              <>
                <H style={{ fontSize: 18 }}>What’s wrong?</H>
                {["harassment", "fake", "inappropriate", "spam", "underage", "other"].map((r) => (
                  <Btn key={r} alt title={r[0].toUpperCase() + r.slice(1)} onPress={() => report(r)} />
                ))}
                <Btn alt title="Cancel" onPress={() => setMenu(null)} />
              </>
            )}
          </View>
        </Pressable>
      </Modal>
      <ProposeSheet visible={sheet} buddy={buddy} me={me} onClose={() => setSheet(false)} onSent={() => { setSheet(false); load(); }} />
    </KeyboardAvoidingView>
  );
}

function ProposeSheet({ visible, buddy, me, onClose, onSent }: any) {
  const [opts, setOpts] = useState<any[]>([]);
  const [gym, setGym] = useState<any>(null);
  const [focus, setFocus] = useState<string[]>([]);
  const [when, setWhen] = useState<Date>(() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(18, 0, 0, 0); return d; });
  const [iosMode, setIosMode] = useState<null | "date" | "time">(null);

  useEffect(() => {
    if (!visible) return;
    setFocus([]);
    setIosMode(null);
    (async () => {
      const { data: p } = await supabase.from("profiles").select("home_gym_id").eq("id", me).maybeSingle();
      const ids = [buddy.gym_id, p?.home_gym_id].filter(Boolean);
      const { data } = ids.length ? await supabase.from("gyms").select("id,name").in("id", ids) : { data: [] as any[] };
      const g = data || [];
      setOpts(g);
      setGym(g.find((x: any) => x.id === buddy.gym_id) || g[0] || null);
    })();
  }, [visible, buddy.match_id]);

  const apply = (mode: "date" | "time", d: Date) => {
    const n = new Date(when);
    if (mode === "date") n.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
    else n.setHours(d.getHours(), d.getMinutes(), 0, 0);
    setWhen(n);
  };
  const pick = (mode: "date" | "time") => {
    if (Platform.OS === "android") {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      DateTimePickerAndroid.open({
        value: when, mode, is24Hour: true, minimumDate: mode === "date" ? today : undefined,
        onChange: (e: any, d?: Date) => { if (e.type === "set" && d) apply(mode, d); },
      });
    } else setIosMode(iosMode === mode ? null : mode);
  };

  const send = async () => {
    if (!gym) return Alert.alert("Pick a gym first");
    if (!focus.length) return Alert.alert("What are you training?", "Pick at least one, like Push, Pull or Legs.");
    if (when.getTime() < Date.now()) return Alert.alert("Pick a time in the future");
    const { error } = await supabase.rpc("propose_workout", { p_match: buddy.match_id, p_gym_name: gym.name, p_starts_at: when.toISOString(), p_gym_id: gym.id, p_focus: focus });
    if (error) Alert.alert("Couldn’t send invite", error.message); else onSent();
  };

  const field = { backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 14 } as const;
  const webField: any = { backgroundColor: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 12, padding: 14, fontSize: 16, width: "100%", boxSizing: "border-box", colorScheme: "dark" };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(30,16,6,0.6)" }} onPress={onClose} />
      <View style={{ backgroundColor: C.surface, maxHeight: "88%", borderTopLeftRadius: 22, borderTopRightRadius: 22 }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 36 }} keyboardShouldPersistTaps="handled">
          <H>Propose a workout</H>
          <Label>Where</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {opts.map((g) => <Chip key={g.id} label={g.name} on={gym?.id === g.id} onPress={() => setGym(g)} />)}
          </View>
          <GymSearch selected={null} onSelect={(g: any) => { setOpts((o) => (o.some((x) => x.id === g.id) ? o : [...o, g])); setGym(g); }} placeholder="Or search another gym" />
          <Label>What are you training?</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {FOCUS.map((f) => <Chip key={f} label={f} on={focus.includes(f)} onPress={() => setFocus(focus.includes(f) ? focus.filter((x) => x !== f) : [...focus, f])} />)}
          </View>
          {Platform.OS === "web" ? (
            <>
              <Label>Date</Label>
              {React.createElement("input", {
                type: "date", value: ymd(when), min: ymd(new Date()), style: webField,
                onChange: (e: any) => { if (!e.target.value) return; const [y, m, d] = e.target.value.split("-").map(Number); const n = new Date(when); n.setFullYear(y, m - 1, d); setWhen(n); },
              })}
              <Label>Time</Label>
              {React.createElement("input", {
                type: "time", value: hm(when), style: webField,
                onChange: (e: any) => { if (!e.target.value) return; const [h, mi] = e.target.value.split(":").map(Number); const n = new Date(when); n.setHours(h, mi, 0, 0); setWhen(n); },
              })}
            </>
          ) : (
            <>
              <Label>Date</Label>
              <Pressable style={field} onPress={() => pick("date")}>
                <Text style={{ color: C.ink, fontSize: 16, fontWeight: "700" }}>{when.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</Text>
              </Pressable>
              <Label>Time</Label>
              <Pressable style={field} onPress={() => pick("time")}>
                <Text style={{ color: C.ink, fontSize: 16, fontWeight: "700" }}>{when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Text>
              </Pressable>
            </>
          )}
          {Platform.OS === "ios" && iosMode && (
            <View>
              <DateTimePicker value={when} mode={iosMode} display="spinner" themeVariant="dark" minimumDate={iosMode === "date" ? new Date() : undefined}
                onChange={(_: any, d?: Date) => d && apply(iosMode, d)} />
              <Btn alt title="Done" onPress={() => setIosMode(null)} />
            </View>
          )}
          <Btn title="Send invite" onPress={send} style={{ marginTop: 16 }} />
        </ScrollView>
      </View>
    </Modal>
  );
}
