import React, { useCallback, useEffect, useState } from "react";
import { View, Text, Pressable, ActivityIndicator, StatusBar } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "./lib/supabase";
import { C } from "./lib/ui";
import { loadTheme } from "./lib/theme";
import Auth from "./screens/Auth";
import Onboarding from "./screens/Onboarding";
import Deck from "./screens/Deck";
import AddedYou from "./screens/AddedYou";
import WorkoutsHub from "./screens/WorkoutsHub";
import PRs from "./screens/PRs";
import Settings from "./screens/Settings";
import { BuddyList, Chat } from "./screens/Buddies";

export default function App() {
  return <SafeAreaProvider><Root /></SafeAreaProvider>;
}

function Root() {
  const insets = useSafeAreaInsets();
  const [themeReady, setThemeReady] = useState(false);
  const [themeVer, setThemeVer] = useState(0);
  const [session, setSession] = useState<any>(undefined);
  const [profile, setProfile] = useState<any>(undefined); // undefined = loading, null = needs onboarding
  const [tab, setTab] = useState("deck");
  const [chat, setChat] = useState<any>(null);
  const [likes, setLikes] = useState(0);
  const [pending, setPending] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => { loadTheme().then(() => setThemeReady(true)); }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) { setSettingsOpen(false); setTab("deck"); setChat(null); }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const loadProfile = useCallback(async () => {
    if (!session) { setProfile(undefined); return; }
    const { data } = await supabase.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
    setProfile(data ?? null);
  }, [session]);
  useEffect(() => { loadProfile(); }, [loadProfile]);

  const refreshLikes = useCallback(async () => {
    if (!session || !profile) return;
    const { data } = await supabase.rpc("count_likes_me");
    if (typeof data === "number") setLikes(data);
    const { count } = await supabase.from("my_workouts").select("id", { count: "exact", head: true })
      .eq("status", "proposed").neq("proposer_id", session.user.id).gt("starts_at", new Date().toISOString());
    setPending(count || 0);
  }, [session, profile]);
  useEffect(() => {
    refreshLikes();
    const t = setInterval(refreshLikes, 30000);
    return () => clearInterval(t);
  }, [refreshLikes, tab]);

  const openChatByMatch = async (matchId: string) => {
    const { data } = await supabase.from("my_buddies").select("*").eq("match_id", matchId).maybeSingle();
    if (data) { setChat(data); setSettingsOpen(false); setTab("buddies"); }
  };

  if (!themeReady) return <View style={{ flex: 1, backgroundColor: "#2A170C" }} />;

  let body: any;
  if (session === undefined || (session && profile === undefined)) body = <ActivityIndicator color={C.onGold} style={{ marginTop: 120 }} />;
  else if (!session) body = <Auth />;
  else if (profile === null) body = <Onboarding session={session} profile={null} onDone={loadProfile} />;
  else if (settingsOpen) body = <Settings session={session} profile={profile} onBack={() => setSettingsOpen(false)} onChanged={loadProfile} onTheme={() => setThemeVer((v) => v + 1)} />;
  else if (tab === "deck") body = <Deck onMatch={openChatByMatch} profile={profile} />;
  else if (tab === "workouts") body = <WorkoutsHub me={session.user.id} onOpenChat={openChatByMatch} onChanged={refreshLikes} />;
  else if (tab === "prs") body = <PRs />;
  else if (tab === "likes") body = <AddedYou onMatch={openChatByMatch} onChanged={refreshLikes} profile={profile} />;
  else if (tab === "buddies") body = chat
    ? <Chat buddy={chat} me={session.user.id} onBack={() => setChat(null)} onGone={() => setChat(null)} />
    : <BuddyList onOpen={setChat} />;
  else body = <Onboarding session={session} profile={profile} onDone={() => { loadProfile(); setTab("deck"); }} onSettings={() => setSettingsOpen(true)} />;

  const tabs = [["deck", "Discover"], ["likes", "Added you"], ["buddies", "Buddies"], ["workouts", "Workouts"], ["prs", "PRs"], ["me", "Profile"]];

  return (
    <View key={themeVer} style={{ flex: 1, backgroundColor: C.bg, alignItems: "center" }}>
      <View style={{ flex: 1, width: "100%", maxWidth: 480, backgroundColor: C.bg }}>
        <StatusBar barStyle="dark-content" />
        <LinearGradient colors={[C.g1, C.g2, C.g3, C.bg]} locations={[0, 0.2, 0.55, 1]}
          style={{ position: "absolute", top: 0, left: 0, right: 0, height: 480 }} />
        <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 22 }}>
          <Text style={{ fontSize: 28, fontWeight: "900", color: C.onGold }}>
            Spot<Text style={{ color: C.g3 }}>Me</Text>
          </Text>
        </View>
        <View style={{ flex: 1 }}>{body}</View>
        {profile && (
          <View style={{ flexDirection: "row", backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.line, paddingBottom: insets.bottom }}>
            {tabs.map(([k, label]) => (
              <Pressable key={k} style={{ flex: 1, paddingVertical: 14, alignItems: "center" }}
                onPress={() => { setSettingsOpen(false); setTab(k); if (k !== "buddies") setChat(null); }}>
                <View>
                  <Text style={{ color: tab === k && !settingsOpen ? C.gold : C.mute, fontWeight: "700", fontSize: 13 }}>{label}</Text>
                  {(k === "likes" ? likes : k === "workouts" ? pending : 0) > 0 && (
                    <Text style={{ position: "absolute", top: -9, right: -14, backgroundColor: C.gold, color: C.onGold, fontWeight: "800", fontSize: 10, paddingHorizontal: 5, borderRadius: 8, overflow: "hidden" }}>
                      {k === "likes" ? likes : pending}
                    </Text>
                  )}
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}
