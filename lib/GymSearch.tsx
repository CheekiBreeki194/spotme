import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { supabase } from "./supabase";
import { Input, C } from "./ui";

// Free gym search: OpenStreetMap data through the Photon geocoder. No API key needed.
const PHOTON = "https://photon.komoot.io/api/";
const TAGS = ["leisure:fitness_centre", "leisure:sports_centre"];

async function searchGyms(q: string, bias: any) {
  const base = `${PHOTON}?q=${encodeURIComponent(q)}&limit=6&lang=en${bias ? `&lat=${bias.lat}&lon=${bias.lng}` : ""}`;
  const results = await Promise.all(
    TAGS.map((t) => fetch(`${base}&osm_tag=${encodeURIComponent(t)}`).then((r) => r.json()))
  );
  const seen = new Map<string, any>();
  for (const r of results) {
    for (const f of r.features || []) {
      const p = f.properties || {};
      if (!p.name || !f.geometry?.coordinates) continue;
      const key = `osm:${p.osm_type}${p.osm_id}`;
      if (seen.has(key)) continue;
      seen.set(key, {
        key,
        main: p.name,
        sub: [p.street, p.city || p.locality || p.county, p.country].filter(Boolean).join(", "),
        lat: f.geometry.coordinates[1],
        lng: f.geometry.coordinates[0],
      });
    }
  }
  return Array.from(seen.values()).slice(0, 8);
}

export default function GymSearch({ selected, onSelect, bias, placeholder }: any) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const seq = useRef(0);

  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) { setRes([]); setNote(""); return; }
    const my = ++seq.current;
    const t = setTimeout(async () => {
      setBusy(true); setNote("");
      try {
        const out = await searchGyms(text, bias);
        if (my === seq.current) { setRes(out); if (!out.length) setNote("No gyms found. Try another spelling or part of the name."); }
      } catch (e: any) {
        if (my === seq.current) setNote("Gym search isn’t reachable right now. Try again in a moment.");
      }
      if (my === seq.current) setBusy(false);
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const pick = async (r: any) => {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("upsert_gym", {
        p_place_id: r.key, p_name: r.main, p_address: r.sub, p_lat: r.lat, p_lng: r.lng,
      });
      if (error) throw error;
      onSelect({ id: data, name: r.main });
      setQ(""); setRes([]); setNote("");
    } catch (e: any) {
      setNote("Couldn’t select that gym: " + e.message);
    }
    setBusy(false);
  };

  return (
    <View>
      {selected && (
        <View style={{ alignSelf: "flex-start", backgroundColor: C.gold, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, marginBottom: 8 }}>
          <Text style={{ color: C.onGold, fontWeight: "700" }}>{selected.name}</Text>
        </View>
      )}
      <Input value={q} onChangeText={setQ} placeholder={placeholder || "Search for your gym"} autoCapitalize="words" />
      {busy && <ActivityIndicator color={C.gold} style={{ marginTop: 8 }} />}
      {!!note && <Text style={{ color: C.mute, marginTop: 8 }}>{note}</Text>}
      {res.length > 0 && (
        <View style={{ marginTop: 8, borderWidth: 1, borderColor: C.line, borderRadius: 12, overflow: "hidden" }}>
          {res.map((r, i) => (
            <Pressable key={r.key} onPress={() => pick(r)}
              style={{ padding: 12, backgroundColor: C.bg, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <Text style={{ color: C.ink, fontWeight: "700" }}>{r.main}</Text>
              {!!r.sub && <Text style={{ color: C.mute, fontSize: 13 }}>{r.sub}</Text>}
            </Pressable>
          ))}
        </View>
      )}
      <Text style={{ color: C.mute, fontSize: 11, marginTop: 6 }}>Gym data © OpenStreetMap contributors</Text>
    </View>
  );
}
