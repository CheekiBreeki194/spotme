import React, { useCallback, useEffect, useState } from "react";
import { View, Text, Pressable, Modal, ScrollView, ActivityIndicator, useWindowDimensions } from "react-native";
import { Alert } from "../lib/alert";
import { supabase } from "../lib/supabase";
import { Btn, H, C, SW } from "../lib/ui";
import { CardBody, Photo, MatchModal } from "./Deck";
import SafetyMenu from "../lib/SafetyMenu";

const TILE = (SW - 40 - 12) / 2;

export default function AddedYou({ onMatch, onChanged, profile }: any) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [sel, setSel] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [matched, setMatched] = useState<any>(null);
  const [safety, setSafety] = useState(false);
  const { height: wh } = useWindowDimensions();

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_likes_me");
    if (error) Alert.alert("Couldn’t load", error.message);
    setRows(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const decide = async (dir: "like" | "pass") => {
    if (!sel || busy) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("swipe", { p_target: sel.id, p_direction: dir });
    setBusy(false);
    if (error) return Alert.alert("Something went wrong", error.message);
    const who = sel;
    setSel(null);
    setRows((r) => (r || []).filter((x) => x.id !== who.id));
    onChanged();
    if (data) setMatched({ id: data, card: who });
  };

  if (!rows) return <ActivityIndicator color={C.gold} style={{ marginTop: 80 }} />;
  if (!rows.length) return (
    <View style={{ alignItems: "center", marginTop: 80, padding: 20 }}>
      <H>Nobody yet</H>
      <Text style={{ color: C.mute, textAlign: "center", marginTop: 8 }}>When someone adds you, they show up here so you can like them back.</Text>
    </View>
  );

  const cardW = SW - 24, cardH = Math.min(wh * 0.62, 620);
  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <H style={{ marginBottom: 12 }}>Added you</H>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {rows.map((p) => (
            <Pressable key={p.id} onPress={() => setSel(p)} style={{ width: TILE, height: TILE * 1.3, borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: C.line }}>
              <Photo uri={p.photos?.[0]} w={TILE} h={TILE * 1.3} letter={p.display_name[0]} />
              <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 10, backgroundColor: "rgba(20,10,4,0.7)" }}>
                <Text style={{ color: "#fff", fontWeight: "800", fontSize: 16 }}>{p.display_name}, {p.age}</Text>
                <Text style={{ color: C.gold, fontSize: 12 }}>{p.fit}% fit</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <SafetyMenu visible={safety && !!sel} person={sel} me={profile?.id} context="profile" onClose={() => setSafety(false)}
        onDone={(kind: string) => {
          const who = sel;
          setSafety(false); setSel(null);
          setRows((r) => (r || []).filter((x) => x.id !== who.id));
          if (kind === "report") supabase.rpc("swipe", { p_target: who.id, p_direction: "pass" });
          onChanged();
        }} />
      <MatchModal matched={matched} me={profile} onClose={() => setMatched(null)} onPlan={() => { const id = matched.id; setMatched(null); onMatch(id); }} />
      <Modal visible={!!sel} animationType="slide" onRequestClose={() => setSel(null)}>
        <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: 40, alignItems: "center" }}>
          {sel && (
            <View style={{ width: cardW, height: cardH, borderRadius: 24, overflow: "hidden", borderWidth: 1, borderColor: C.line }}>
              <CardBody card={sel} w={cardW} h={cardH} pi={0} />
            </View>
          )}
          <View style={{ flexDirection: "row", gap: 12, padding: 20, width: "100%" }}>
            <Btn alt title="Pass" style={{ flex: 1 }} disabled={busy} onPress={() => decide("pass")} />
            <Btn title="Lift back" style={{ flex: 1 }} disabled={busy} onPress={() => decide("like")} />
          </View>
          <Btn alt title="Report or block" style={{ width: "90%", marginBottom: 10 }} onPress={() => setSafety(true)} />
          <Btn alt title="Close" style={{ width: "90%" }} onPress={() => setSel(null)} />
        </View>
      </Modal>
    </>
  );
}
