import React, { useEffect, useRef, useState } from "react";
import { View, Text, Image, Animated, PanResponder, Modal, ActivityIndicator, StyleSheet, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { supabase } from "../lib/supabase";
import { Alert } from "../lib/alert";
import { getPosition, locationHelp } from "../lib/location";
import { Btn, H, Input, C, SW } from "../lib/ui";
import SafetyMenu from "../lib/SafetyMenu";

const MARGIN = 12;

export function Photo({ uri, w, h, letter }: any) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  return (
    <View style={{ width: w, height: h, backgroundColor: "#7A3E1D", alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: Math.min(w, h) * 0.6, fontWeight: "900", color: "rgba(255,255,255,0.25)" }}>{letter}</Text>
      {!!uri && !failed && (
        <Image source={{ uri }} style={{ position: "absolute", top: 0, left: 0, width: w, height: h }}
          resizeMode="cover" onError={() => setFailed(true)} />
      )}
    </View>
  );
}

export function CardBody({ card, w, h, pi }: any) {
  const photos: string[] = card.photos || [];
  const tags = [...card.goals, ...(card.looking_for || []), ...card.slots].slice(0, 6);
  return (
    <View style={{ width: w, height: h }}>
      <Photo uri={photos[pi]} w={w} h={h} letter={card.display_name[0]} />
      {photos.length > 1 && (
        <View style={st.bars}>
          {photos.map((_, i) => <View key={i} style={[st.bar, { opacity: i === pi ? 1 : 0.35 }]} />)}
        </View>
      )}
      <Text style={[st.fit, photos.length > 1 && { top: 28 }]}>{card.fit}% fit</Text>
      <LinearGradient colors={["transparent", "rgba(20,10,4,0.95)"]} style={st.shade} pointerEvents="none">
        <Text style={{ color: "#fff", fontSize: 32, fontWeight: "800" }}>{card.display_name}, {card.age}</Text>
        <Text style={{ color: "#fff", opacity: 0.9, marginBottom: 6 }}>{card.distance_km != null ? card.distance_km + " km away · " : ""}{card.level}</Text>
        {!!card.gym_name && <Text style={{ color: C.gold, fontWeight: "700", marginBottom: 4 }}>{card.gym_name}</Text>}
        {!!card.bio && <Text style={{ color: "#fff", opacity: 0.85, marginBottom: 6 }} numberOfLines={2}>{card.bio}</Text>}
        {!!card.fav_artists?.length && <Text style={{ color: "#fff", opacity: 0.85, marginBottom: 8 }} numberOfLines={1}>♪ {card.fav_artists.join(", ")}</Text>}
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {tags.map((t: string) => <Text key={t} style={st.tag}>{t}</Text>)}
        </View>
      </LinearGradient>
    </View>
  );
}

function Card({ card, onDecide, w, h }: any) {
  const pan = useRef(new Animated.ValueXY()).current;
  const ref = useRef<any>(null);
  const [pi, setPi] = useState(0);
  const decideRef = useRef(onDecide);
  decideRef.current = onDecide;
  const n = card.photos?.length || 0;
  const rot = pan.x.interpolate({ inputRange: [-200, 0, 200], outputRange: ["-12deg", "0deg", "12deg"] });
  const likeO = pan.x.interpolate({ inputRange: [0, 100], outputRange: [0, 1], extrapolate: "clamp" });
  const passO = pan.x.interpolate({ inputRange: [-100, 0], outputRange: [1, 0], extrapolate: "clamp" });

  const back = () => Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
  const resp = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderTerminate: back,
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) {
          // tap: left third = previous photo, otherwise next photo
          if (n > 1) ref.current?.measureInWindow?.((x: number, _y: number, cw: number) =>
            setPi((i) => (g.x0 < x + cw / 3 ? Math.max(0, i - 1) : Math.min(n - 1, i + 1))));
          return;
        }
        if (Math.abs(g.dx) > 110) {
          const dir = g.dx > 0 ? 1 : -1;
          Animated.timing(pan, { toValue: { x: dir * 500, y: g.dy }, duration: 180, useNativeDriver: false })
            .start(() => decideRef.current(card, dir > 0 ? "like" : "pass"));
        } else back();
      },
    })
  ).current;

  return (
    <Animated.View ref={ref} {...resp.panHandlers}
      style={[st.card, { width: w, height: h }, { transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate: rot }] }]}>
      <CardBody card={card} w={w} h={h} pi={pi} />
      <Animated.Text style={[st.stamp, { left: 18, color: C.ok, borderColor: C.ok, opacity: likeO }]}>LIFT</Animated.Text>
      <Animated.Text style={[st.stamp, { right: 18, color: C.bad, borderColor: C.bad, opacity: passO }]}>PASS</Animated.Text>
    </Animated.View>
  );
}

// Fallback when GPS is blocked: search for your town (free OpenStreetMap search) and use that.
function CityFinder({ onPick }: any) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<any[]>([]);
  const [note, setNote] = useState("");
  const go = async () => {
    if (q.trim().length < 2) return;
    setNote("Searching…"); setRes([]);
    try {
      const j = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q.trim())}&limit=6&lang=en`).then((r) => r.json());
      const out = (j.features || []).filter((f: any) => f.properties?.name && f.geometry?.coordinates).map((f: any) => ({
        key: `${f.properties.osm_type}${f.properties.osm_id}`, name: f.properties.name,
        sub: [f.properties.state, f.properties.country].filter(Boolean).join(", "),
        lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0],
      }));
      setRes(out); setNote(out.length ? "" : "No place found. Try another spelling.");
    } catch { setNote("Search isn’t reachable right now. Try again in a moment."); }
  };
  return (
    <View style={{ width: "100%", marginTop: 8 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Input value={q} onChangeText={setQ} placeholder="Your town or city" autoCapitalize="words" style={{ flex: 1 }} onSubmitEditing={go} returnKeyType="search" />
        <Btn alt title="Search" onPress={go} style={{ paddingHorizontal: 16 }} />
      </View>
      {!!note && <Text style={{ color: C.mute, marginTop: 8 }}>{note}</Text>}
      {res.map((r) => (
        <Pressable key={r.key} onPress={() => onPick(r.lat, r.lng)} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <Text style={{ color: C.ink, fontWeight: "700" }}>{r.name}</Text>
          {!!r.sub && <Text style={{ color: C.mute, fontSize: 13 }}>{r.sub}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

export function MatchModal({ matched, me, onPlan, onClose }: any) {
  const other = matched?.card;
  const size = 132;
  const circle = (p: any) => (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", borderWidth: 4, borderColor: C.onGold }}>
      <Photo uri={p?.photos?.[0]} w={size - 8} h={size - 8} letter={(p?.display_name || "?")[0]} />
    </View>
  );
  return (
    <Modal visible={!!matched} animationType="fade" transparent onRequestClose={onClose}>
      <View style={st.matchBg}>
        <View style={{ flexDirection: "row", marginBottom: 30 }}>
          {circle(me)}
          <View style={{ marginLeft: -18 }}>{circle(other)}</View>
        </View>
        <Text style={{ color: C.onGold, fontSize: 44, fontWeight: "900", textAlign: "center" }}>You’re spotting each other</Text>
        <Text style={{ color: C.onGold, marginVertical: 16 }}>You and {other?.display_name} both want a gym buddy.</Text>
        <Btn title="Plan a workout" style={{ backgroundColor: C.onGold, width: 260 }} textStyle={{ color: C.gold }} onPress={onPlan} />
        <Btn alt title="Keep swiping" style={{ width: 260, marginTop: 10, backgroundColor: "transparent", borderColor: C.onGold }} textStyle={{ color: "#000" }} onPress={onClose} />
      </View>
    </Modal>
  );
}

function LocationPrompt({ onDone }: any) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const p = await getPosition(15000);
      const { error } = await supabase.rpc("set_my_location", { p_lat: p.lat, p_lng: p.lng });
      if (error) throw error;
      onDone();
    } catch (e: any) { Alert.alert("Couldn’t set your location", e?.code ? e.message : locationHelp(e)); }
    setBusy(false);
  };
  return (
    <View style={{ margin: 20, padding: 22, backgroundColor: C.surface, borderRadius: 24, borderWidth: 1, borderColor: C.line, gap: 10 }}>
      <H>Turn on your location</H>
      <Text style={{ color: C.mute, lineHeight: 21 }}>
        SpotMe shows you people near you, and shows you to them. Your location isn’t set yet, so nobody can see you and you can’t see anyone. Only a rounded distance is ever shown to others.
      </Text>
      <Btn title={busy ? "Finding you…" : "Allow location"} onPress={go} disabled={busy} />
    </View>
  );
}

export default function Deck({ onMatch, profile, onProfileChanged }: any) {
  const hasLoc = !!profile?.location;
  const [locBusy, setLocBusy] = useState(false);
  const [safetyFor, setSafetyFor] = useState<any>(null);
  const base: number = profile?.max_distance_km ?? 25;
  const distFlex: boolean = profile?.distance_flex ?? true;
  const ageFlex: boolean = profile?.age_flex ?? true;
  const [cards, setCards] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [matched, setMatched] = useState<any>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [ask, setAsk] = useState<any>(null);
  const rangeRef = useRef<{ km: number; pad: number } | null>(null); // null = your saved settings
  const declined = useRef(false);
  const swiped = useRef(new Set<string>());
  const cardsRef = useRef<any[]>([]);
  cardsRef.current = cards;
  const activeKm = () => rangeRef.current?.km ?? base;
  const fetchDeck = (km: number, pad: number) => supabase.rpc("get_deck", { p_limit: 20, p_max_km: km, p_age_pad: pad });

  // Offer to widen: closest person left + 10 km (if allowed in Settings), and/or a slightly wider age range.
  const offerWiden = async () => {
    if (!distFlex && !ageFlex) return false;
    const pad = ageFlex ? 3 : 0;
    const { data } = await supabase.rpc("nearest_candidate_km", { p_age_pad: pad, p_limit_km: distFlex ? null : base });
    if (typeof data !== "number") return false;
    const newKm = distFlex ? Math.max(base, Math.ceil(data) + 10) : base;
    setAsk({ from: activeKm(), nearest: data, newKm, pad });
    return true;
  };

  const load = async () => {
    setLoading(true);
    const { data, error } = await fetchDeck(activeKm(), rangeRef.current?.pad ?? 0);
    setErr(error ? error.message : "");
    const list = (data || []).filter((c: any) => !swiped.current.has(c.id));
    setCards(list);
    setLoading(false);
    if (!list.length && !error && !declined.current) offerWiden();
  };
  useEffect(() => { if (hasLoc) load(); else setLoading(false); }, [hasLoc]);

  // No saved location yet: use it silently if the phone already allowed it.
  useEffect(() => {
    if (hasLoc) return;
    Location.getForegroundPermissionsAsync().then((p) => { if (p.granted) grabGps(); }).catch(() => {});
  }, []);

  const saveLoc = async (lat: number, lng: number) => {
    const { error } = await supabase.rpc("set_my_location", { p_lat: lat, p_lng: lng });
    if (error) return Alert.alert("Couldn’t save your location", error.message);
    onProfileChanged?.();
  };
  const grabGps = async () => {
    setLocBusy(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) Alert.alert("Location is blocked", "Allow location for this app or site in your phone settings, or search for your town below.");
      else {
        const c: any = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise((_, rej) => setTimeout(() => rej(new Error("Took too long. Try searching for your town instead.")), 15000)),
        ]);
        await saveLoc(c.coords.latitude, c.coords.longitude);
      }
    } catch (e: any) { Alert.alert("Couldn’t read your location", e.message); }
    setLocBusy(false);
  };

  // Stack used up: fetch more, and if nobody is left in range, offer to widen.
  useEffect(() => { if (!loading && cards.length === 0 && !err) load(); }, [cards.length]);

  // New people inside your saved settings get priority over a widened search.
  useEffect(() => {
    const t = setInterval(async () => {
      const { data, error } = await fetchDeck(base, 0);
      if (error || !data) return;
      const fresh = data.filter((c: any) => !swiped.current.has(c.id));
      const cur = cardsRef.current;
      const ids = new Set(cur.map((c) => c.id));
      if (!fresh.some((c: any) => !ids.has(c.id))) return;
      declined.current = false;
      setAsk(null);
      if (rangeRef.current) {
        rangeRef.current = null; // back to your saved settings
        const head = cur[0];
        setCards(head ? [head, ...fresh.filter((c: any) => c.id !== head.id)] : fresh);
      } else {
        setCards([...cur, ...fresh.filter((c: any) => !ids.has(c.id))]);
      }
    }, 20000);
    return () => clearInterval(t);
  }, [base]);

  const widen = () => {
    rangeRef.current = { km: ask.newKm, pad: ask.pad };
    setAsk(null);
    declined.current = false;
    load();
  };
  const notNow = () => { declined.current = true; setAsk(null); };

  const afterSafety = (kind: string) => {
    const c = safetyFor;
    setSafetyFor(null);
    if (!c) return;
    swiped.current.add(c.id);
    setCards((cs) => cs.filter((x) => x.id !== c.id));
    if (kind === "report") supabase.rpc("swipe", { p_target: c.id, p_direction: "pass" });
  };

  const decide = async (card: any, dir: "like" | "pass") => {
    swiped.current.add(card.id);
    setCards((c) => c.filter((x) => x.id !== card.id));
    const { data, error } = await supabase.rpc("swipe", { p_target: card.id, p_direction: dir });
    if (error) Alert.alert("Swipe failed", error.message);
    else if (data) setMatched({ id: data, card });
  };

  if (profile && !profile.location) return <LocationPrompt onDone={() => onProfileChanged?.()} />;
  if (!hasLoc) return (
    <View style={{ flex: 1, padding: 24, alignItems: "center" }}>
      <H style={{ marginTop: 40 }}>Where are you?</H>
      <Text style={{ color: C.mute, textAlign: "center", marginVertical: 12 }}>
        SpotMe needs your area to show people nearby, and so they can see you. Others only ever see a rounded distance, never your exact spot.
      </Text>
      <Btn title="Use my location" onPress={grabGps} disabled={locBusy} style={{ width: "100%" }} />
      <Text style={{ color: C.mute, marginTop: 18 }}>or</Text>
      <CityFinder onPick={saveLoc} />
    </View>
  );
  if (loading) return <ActivityIndicator color={C.gold} style={{ marginTop: 80 }} />;
  const [top, next] = cards;
  const w = box.width - MARGIN * 2;
  const h = box.height - 8;
  const parts = ask ? [ask.newKm > ask.from && `further away (up to ${ask.newKm} km)`, ask.pad > 0 && `slightly outside your age range (±${ask.pad} years)`].filter(Boolean) : [];

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setBox(e.nativeEvent.layout)}>
      {top && box.height > 0 ? (
        <>
          {next && (
            <View style={[st.card, { width: w, height: h, transform: [{ scale: 0.95 }, { translateY: 10 }], opacity: 0.7 }]}>
              <CardBody card={next} w={w} h={h} pi={0} />
            </View>
          )}
          <Card key={top.id} card={top} onDecide={decide} w={w} h={h} />
          <Pressable style={st.more} onPress={() => setSafetyFor(top)} hitSlop={8}>
            <Text style={{ color: "#fff", fontWeight: "900", letterSpacing: 1 }}>•••</Text>
          </Pressable>
          <View style={st.btns} pointerEvents="box-none">
            <Pressable style={[st.round, { borderColor: C.bad }]} onPress={() => decide(top, "pass")}>
              <Text style={{ color: C.bad, fontSize: 28, fontWeight: "900" }}>✕</Text>
            </Pressable>
            <Pressable style={[st.round, st.go]} onPress={() => decide(top, "like")}>
              <Text style={{ color: C.onGold, fontSize: 30 }}>♥</Text>
            </Pressable>
          </View>
        </>
      ) : !top ? (
        <View style={{ alignItems: "center", marginTop: 80, padding: 20 }}>
          <H>{err ? "Couldn’t load people" : "You’re all caught up"}</H>
          <Text style={{ color: C.mute, textAlign: "center", marginVertical: 10 }}>
            {err || `Nobody new within ${activeKm()} km right now. New people show up here as they join.`}
          </Text>
          <Btn title="Refresh" onPress={() => { declined.current = false; load(); }} />
          {!err && (distFlex || ageFlex) && (
            <Btn alt title="Show more people" style={{ marginTop: 10 }} onPress={async () => {
              declined.current = false;
              if (!(await offerWiden())) Alert.alert("Nobody else yet", "There’s no one else on SpotMe to show you right now.");
            }} />
          )}
        </View>
      ) : null}

      <Modal visible={!!ask} transparent animationType="fade" onRequestClose={notNow}>
        <View style={st.scrim}>
          <View style={st.dialog}>
            <Text style={st.dTitle}>You’ve seen everyone nearby</Text>
            <Text style={st.dBody}>
              Nobody new is left within {ask?.from} km. The closest person is about {Math.round(ask?.nearest ?? 0)} km away.
            </Text>
            <Text style={st.dBody}>
              Show people {parts.join(" and ")} for now? Your saved settings stay the same, and we’ll switch back as soon as someone new shows up inside them.
            </Text>
            <Btn title="Show more people" onPress={widen} style={{ marginTop: 6 }} />
            <Btn alt title="Not now" onPress={notNow} style={{ marginTop: 10 }} />
          </View>
        </View>
      </Modal>

      <SafetyMenu visible={!!safetyFor} person={safetyFor} me={profile?.id} context="profile" onClose={() => setSafetyFor(null)} onDone={afterSafety} />
      <MatchModal matched={matched} me={profile} onClose={() => setMatched(null)} onPlan={() => { const id = matched.id; setMatched(null); onMatch(id); }} />
    </View>
  );
}

const makeSt = () => StyleSheet.create({
  card: { position: "absolute", top: 0, left: MARGIN, backgroundColor: C.surface, borderRadius: 24, overflow: "hidden", borderWidth: 1, borderColor: C.line },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 16, paddingTop: 90, paddingBottom: 112 },
  bars: { position: "absolute", top: 10, left: 12, right: 12, flexDirection: "row", gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: "#fff" },
  fit: { position: "absolute", top: 16, left: 14, backgroundColor: C.gold, color: C.onGold, fontWeight: "800", paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
  tag: { color: "#fff", borderWidth: 1, borderColor: "rgba(255,255,255,0.45)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, marginRight: 6, marginBottom: 6, fontSize: 12 },
  stamp: { position: "absolute", top: 50, fontSize: 30, fontWeight: "900", borderWidth: 4, paddingHorizontal: 10, borderRadius: 10, backgroundColor: "rgba(20,10,4,0.6)" },
  more: { position: "absolute", top: 22, right: MARGIN + 12, width: 48, height: 32, borderRadius: 16, backgroundColor: "rgba(20,10,4,0.55)", alignItems: "center", justifyContent: "center" },
  btns: { position: "absolute", bottom: 20, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 28 },
  round: { width: 72, height: 72, borderRadius: 36, backgroundColor: "rgba(20,12,6,0.92)", borderWidth: 2, borderColor: C.line, alignItems: "center", justifyContent: "center", elevation: 8 },
  go: { backgroundColor: C.gold, borderColor: C.gold, shadowColor: C.gold, shadowOpacity: 0.7, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } },
  scrim: { flex: 1, backgroundColor: "rgba(10,6,3,0.72)", justifyContent: "center", padding: 28 },
  dialog: { backgroundColor: C.surface, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 22, shadowColor: C.gold, shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 0 }, elevation: 12 },
  dTitle: { color: C.ink, fontSize: 24, fontWeight: "800", marginBottom: 10 },
  dBody: { color: C.mute, fontSize: 15, lineHeight: 21, marginBottom: 10 },
  matchBg: { flex: 1, backgroundColor: C.gold, alignItems: "center", justifyContent: "center", padding: 30 },
});
let st = makeSt();
export const rebuildDeck = () => { st = makeSt(); };
