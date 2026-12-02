import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, Switch, Modal } from "react-native";
import * as Location from "expo-location";
import { supabase } from "../lib/supabase";
import { Alert } from "../lib/alert";
import { Btn, Chip, H, Input, C, THEMES } from "../lib/ui";
import Slider from "../lib/Slider";
import { setTheme } from "../lib/theme";
import { DOCS, CONTACT_EMAIL } from "../lib/legal";

const Section = ({ title }: any) => (
  <Text style={{ color: C.gold, fontWeight: "800", marginTop: 26, marginBottom: 8, letterSpacing: 0.5 }}>{title.toUpperCase()}</Text>
);
const Box = ({ children }: any) => (
  <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14, gap: 12 }}>{children}</View>
);
function ToggleRow({ label, sub, value, onChange, disabled }: any) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, opacity: disabled ? 0.5 : 1 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.ink, fontWeight: "600" }}>{label}</Text>
        {!!sub && <Text style={{ color: C.mute, fontSize: 12 }}>{sub}</Text>}
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: C.gold, false: C.line }} thumbColor={value ? C.onGold : C.mute} />
    </View>
  );
}
function LinkRow({ label, onPress }: any) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
      <Text style={{ color: C.ink, fontWeight: "600" }}>{label}</Text>
      <Text style={{ color: C.mute, fontSize: 18 }}>›</Text>
    </Pressable>
  );
}
function Top({ title, onBack }: any) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 }}>
      <Chip label="Back" onPress={onBack} />
      <H style={{ fontSize: 22 }}>{title}</H>
    </View>
  );
}

export default function Settings({ session, profile, onBack, onChanged, onTheme }: any) {
  const uid = session.user.id;
  const [view, setView] = useState("main");
  const [dist, setDist] = useState<number>(profile.max_distance_km ?? 25);
  const [age, setAge] = useState<number[]>([profile.age_min ?? 18, profile.age_max ?? 80]);
  const [distFlex, setDistFlex] = useState<boolean>(profile.distance_flex ?? true);
  const [ageFlex, setAgeFlex] = useState<boolean>(profile.age_flex ?? true);
  const [notif, setNotif] = useState<any>({ email: true, push: true, sms: false, ...(profile.notif_prefs || {}) });
  const [paused, setPaused] = useState<boolean>(profile.is_active === false);
  const [themeKey, setThemeKey] = useState<string>(C.key);
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [blocks, setBlocks] = useState<any[] | null>(null);
  const [del, setDel] = useState(false);

  const save = async (patch: any) => {
    const { error } = await supabase.from("profiles").update(patch).eq("id", uid);
    if (error) Alert.alert("Couldn’t save", error.message); else onChanged();
  };

  const loadBlocks = async () => {
    const { data } = await supabase.rpc("get_my_blocks");
    setBlocks(data || []);
  };
  useEffect(() => { if (view === "blocked") loadBlocks(); }, [view]);

  const changeEmail = async () => {
    const { error } = await supabase.auth.updateUser({ email: email.trim() });
    if (error) Alert.alert("Couldn’t change email", error.message);
    else { Alert.alert("Check your inbox", "If a confirmation email arrives, open the link to finish the change."); setEmail(""); }
  };
  const updateLocation = async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return Alert.alert("Location is off", "Allow location access for this app or site, then try again.");
      const c = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { error } = await supabase.rpc("set_my_location", { p_lat: c.coords.latitude, p_lng: c.coords.longitude });
      if (error) throw error;
      Alert.alert("Location updated");
    } catch (e: any) { Alert.alert("Couldn’t update location", e.message); }
  };
  const send = async (kind: string) => {
    if (msg.trim().length < 5) return Alert.alert("Write a few words first");
    const { error } = await supabase.from("support_tickets").insert({ user_id: uid, kind, message: msg.trim() });
    if (error) return Alert.alert("Couldn’t send", error.message);
    setMsg(""); Alert.alert("Thanks!", "We got your message."); setView("main");
  };

  const doReset = () =>
    Alert.alert("Reset swipe history?", "Everyone you passed on or liked comes back in Discover. Your profile, matches, chats and workouts stay.", [
      { text: "Cancel", style: "cancel" },
      { text: "Reset", style: "destructive", onPress: async () => {
        const { error } = await supabase.rpc("reset_swipes");
        setDel(false);
        Alert.alert(error ? "Couldn’t reset" : "Swipe history reset", error?.message);
      } },
    ]);
  const doDelete = () =>
    Alert.alert("Delete your account?", "Your profile, photos, matches, chats and workouts are permanently deleted.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () =>
        Alert.alert("Are you absolutely sure?", "This can’t be undone.", [
          { text: "Cancel", style: "cancel" },
          { text: "Yes, delete everything", style: "destructive", onPress: async () => {
            try {
              const { data: files } = await supabase.storage.from("profile-photos").list(uid, { limit: 100 });
              if (files?.length) await supabase.storage.from("profile-photos").remove(files.map((f) => `${uid}/${f.name}`));
            } catch {}
            const { error } = await supabase.rpc("delete_my_account");
            if (error) return Alert.alert("Couldn’t delete account", error.message);
            await supabase.auth.signOut();
          } },
        ]) },
    ]);

  const pad = { padding: 20, paddingBottom: 60 };

  if (view === "blocked") return (
    <ScrollView contentContainerStyle={pad}>
      <Top title="Blocked accounts" onBack={() => setView("main")} />
      {!blocks ? null : !blocks.length ? <Text style={{ color: C.mute }}>You haven’t blocked anyone.</Text> : blocks.map((b) => (
        <Box key={b.blocked_id}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ color: C.ink, fontWeight: "700", fontSize: 16 }}>{b.display_name}</Text>
            <Btn alt title="Unblock" style={{ paddingVertical: 8 }} onPress={async () => {
              await supabase.from("blocks").delete().eq("blocked_id", b.blocked_id);
              loadBlocks();
            }} />
          </View>
        </Box>
      ))}
    </ScrollView>
  );

  if (view === "help" || view === "problem") return (
    <ScrollView contentContainerStyle={pad} keyboardShouldPersistTaps="handled">
      <Top title={view === "help" ? "Help & Support" : "Report a problem"} onBack={() => setView("main")} />
      <Text style={{ color: C.mute, marginBottom: 10 }}>
        {view === "help" ? "Ask us anything about using SpotMe." : "Tell us what went wrong. What did you do, and what happened?"} You can also email {CONTACT_EMAIL}.
      </Text>
      <Input value={msg} onChangeText={setMsg} multiline placeholder="Your message" autoCapitalize="sentences" style={{ minHeight: 140, textAlignVertical: "top" }} />
      <Btn title="Send" onPress={() => send(view === "help" ? "help" : "problem")} style={{ marginTop: 14 }} />
    </ScrollView>
  );

  if (view === "privacyprefs") return (
    <ScrollView contentContainerStyle={pad}>
      <Top title="Privacy preferences" onBack={() => setView("main")} />
      <Box>
        <ToggleRow label="Pause my profile" sub="Hide me from Discover. Matches and chats keep working." value={paused}
          onChange={(v: boolean) => { setPaused(v); save({ is_active: !v }); }} />
      </Box>
      <Text style={{ color: C.mute, marginTop: 12, fontSize: 13 }}>
        Other people only ever see your age and a rounded distance, never your exact birth date or location. SpotMe shows no ads and uses no tracking.
      </Text>
    </ScrollView>
  );

  if (view.startsWith("doc:")) {
    const d = DOCS[view.slice(4)];
    return (
      <ScrollView contentContainerStyle={pad}>
        <Top title={d.title} onBack={() => setView("main")} />
        <Text style={{ color: C.mute, fontSize: 12, marginBottom: 10 }}>Draft text for the closed beta.</Text>
        {d.sections.map((s) => (
          <View key={s.h} style={{ marginBottom: 14 }}>
            <Text style={{ color: C.ink, fontWeight: "800", fontSize: 16, marginBottom: 4 }}>{s.h}</Text>
            <Text style={{ color: C.mute, lineHeight: 20 }}>{s.p}</Text>
          </View>
        ))}
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={pad} keyboardShouldPersistTaps="handled">
      <Top title="Settings" onBack={onBack} />

      <Section title="Theme" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {Object.entries(THEMES).map(([k, t]: any) => (
          <Pressable key={k} onPress={async () => { setThemeKey(k); await setTheme(k); onTheme(); }}
            style={{ width: "31%", borderRadius: 14, overflow: "hidden", borderWidth: 2, borderColor: themeKey === k ? C.gold : C.line, backgroundColor: t.bg }}>
            <View style={{ flexDirection: "row", height: 34 }}>
              <View style={{ flex: 1, backgroundColor: t.g1 }} /><View style={{ flex: 1, backgroundColor: t.g2 }} /><View style={{ flex: 1, backgroundColor: t.g3 }} />
            </View>
            <Text style={{ color: t.ink, fontSize: 11, fontWeight: "700", padding: 6, textAlign: "center" }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <Section title="Account" />
      <Box>
        <View>
          <Text style={{ color: C.mute, fontSize: 12 }}>Email</Text>
          <Text style={{ color: C.ink, fontWeight: "600" }}>{session.user.email}</Text>
        </View>
        <Input value={email} onChangeText={setEmail} placeholder="New email address" keyboardType="email-address" />
        <Btn alt title="Change email" onPress={changeEmail} disabled={!email.includes("@")} />
        <Btn alt title="Update my location" onPress={updateLocation} />
      </Box>

      <Section title="Discovery" />
      <Box>
        <Text style={{ color: C.ink, fontWeight: "700" }}>Maximum distance: {dist} km</Text>
        <Slider min={1} max={200} values={[dist]} onChange={(v: number[]) => setDist(v[0])} onEnd={(v: number[]) => save({ max_distance_km: v[0] })} />
        <ToggleRow label="Show people further away if I run out of profiles to see" value={distFlex}
          onChange={(v: boolean) => { setDistFlex(v); save({ distance_flex: v }); }} />
        <Text style={{ color: C.ink, fontWeight: "700", marginTop: 6 }}>Age range: {age[0]} – {age[1] >= 80 ? "80+" : age[1]}</Text>
        <Slider min={18} max={80} values={age} onChange={setAge} onEnd={(v: number[]) => save({ age_min: v[0], age_max: v[1] })} />
        <ToggleRow label="Show people slightly outside my preferred age range" value={ageFlex}
          onChange={(v: boolean) => { setAgeFlex(v); save({ age_flex: v }); }} />
      </Box>

      <Section title="Notifications" />
      <Box>
        <ToggleRow label="Email" value={notif.email} onChange={(v: boolean) => { const n = { ...notif, email: v }; setNotif(n); save({ notif_prefs: n }); }} />
        <ToggleRow label="Push notifications" value={notif.push} onChange={(v: boolean) => { const n = { ...notif, push: v }; setNotif(n); save({ notif_prefs: n }); }} />
        <ToggleRow label="SMS" sub="Coming later, once accounts use a phone number" value={false} disabled onChange={() => {}} />
        <Text style={{ color: C.mute, fontSize: 12 }}>Notifications aren’t sent yet during the beta. Your choices are saved for when they launch.</Text>
      </Box>

      <Section title="Safety" />
      <Box><LinkRow label="Blocked accounts" onPress={() => setView("blocked")} /></Box>

      <Section title="Contact us" />
      <Box>
        <LinkRow label="Help & Support" onPress={() => { setMsg(""); setView("help"); }} />
        <LinkRow label="Report a problem" onPress={() => { setMsg(""); setView("problem"); }} />
      </Box>

      <Section title="Privacy" />
      <Box>
        <LinkRow label="Privacy preferences" onPress={() => setView("privacyprefs")} />
        <LinkRow label="Privacy Policy" onPress={() => setView("doc:privacy")} />
        <LinkRow label="Cookie Policy" onPress={() => setView("doc:cookies")} />
      </Box>

      <Section title="Legal" />
      <Box>
        <LinkRow label="Terms of Service" onPress={() => setView("doc:terms")} />
        <LinkRow label="Licenses" onPress={() => setView("doc:licenses")} />
      </Box>

      <Btn title="Delete account" onPress={() => setDel(true)} style={{ marginTop: 32, backgroundColor: C.bad }} />

      <Modal visible={del} transparent animationType="fade" onRequestClose={() => setDel(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(10,6,3,0.72)", justifyContent: "center", padding: 28 }}>
          <View style={{ backgroundColor: C.surface, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 22, gap: 10 }}>
            <H>What would you like to do?</H>
            <Btn alt title="Reset swipe history" onPress={doReset} />
            <Text style={{ color: C.mute, fontSize: 12 }}>Brings back everyone you passed on. Keeps your profile, matches, chats and workouts.</Text>
            <Btn title="Delete account" onPress={doDelete} style={{ backgroundColor: C.bad }} />
            <Text style={{ color: C.mute, fontSize: 12 }}>Permanently deletes everything. You’ll be asked to confirm.</Text>
            <Btn alt title="Cancel" onPress={() => setDel(false)} />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
