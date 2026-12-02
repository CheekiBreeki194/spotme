import React, { useEffect, useState } from "react";
import { ScrollView, View, Text, Image, Pressable, Modal } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { supabase } from "../lib/supabase";
import { Alert } from "../lib/alert";
import GymSearch from "../lib/GymSearch";
import { Btn, Chip, H, Input, Label, C, GOALS, SLOTS, LEVELS, LOOKING } from "../lib/ui";

const isoToDmy = (iso: string) => (iso ? iso.split("-").reverse().join("-") : "");

function dmyToIso(t: string): string | null {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(t);
  if (!m) return null;
  const d = +m[1], mo = +m[2], y = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (y < 1900 || dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}
function ageOf(iso: string) {
  const b = new Date(iso), n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}

// A small "type and add" list, e.g. favorite songs (max 5).
function TagInput({ items, max, onChange, placeholder }: any) {
  const [t, setT] = useState("");
  const add = () => {
    const v = t.trim();
    if (!v || items.length >= max || items.includes(v)) return;
    onChange([...items, v.slice(0, 60)]);
    setT("");
  };
  return (
    <View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {items.map((x: string) => <Chip key={x} label={`${x}  ✕`} on onPress={() => onChange(items.filter((y: string) => y !== x))} />)}
      </View>
      {items.length < max && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Input value={t} onChangeText={setT} placeholder={placeholder} autoCapitalize="words" style={{ flex: 1 }} onSubmitEditing={add} returnKeyType="done" />
          <Btn alt title="Add" onPress={add} style={{ paddingHorizontal: 16 }} />
        </View>
      )}
      <Text style={{ color: C.mute, fontSize: 12, marginTop: 4 }}>{items.length}/{max}</Text>
    </View>
  );
}

export default function Onboarding({ session, profile, onDone, onSettings }: any) {
  const uid = session.user.id;
  const locked = !!profile?.birth_date;
  const [name, setName] = useState(profile?.display_name ?? "");
  const [dob, setDob] = useState(isoToDmy(profile?.birth_date ?? ""));
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [level, setLevel] = useState(profile?.level ?? "Intermediate");
  const [goals, setGoals] = useState<string[]>(profile?.goals ?? []);
  const [looking, setLooking] = useState<string[]>(profile?.looking_for ?? []);
  const [slots, setSlots] = useState<string[]>(profile?.slots ?? []);
  const [photos, setPhotos] = useState<string[]>(profile?.photos ?? []);
  const [songs, setSongs] = useState<string[]>(profile?.fav_songs ?? []);
  const [artists, setArtists] = useState<string[]>(profile?.fav_artists ?? []);
  const [playlist, setPlaylist] = useState(profile?.playlist_url ?? "");
  const [service, setService] = useState<string>(profile?.music_service ?? "");
  const [musicUrl, setMusicUrl] = useState(profile?.music_profile_url ?? "");
  const [gym, setGym] = useState<any>(null);
  const [pos, setPos] = useState<any>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile?.home_gym_id)
      supabase.from("gyms").select("id,name").eq("id", profile.home_gym_id).maybeSingle().then(({ data }) => data && setGym(data));
    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.granted) {
          const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          setPos({ lat: p.coords.latitude, lng: p.coords.longitude });
        }
      } catch {}
    })();
  }, []);

  const toggle = (arr: string[], set: any, v: string) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const onDob = (t: string) => {
    const d = t.replace(/\D/g, "").slice(0, 8);
    let out = [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join("-");
    if (t.length >= dob.length && (d.length === 2 || d.length === 4)) out += "-";
    setDob(out);
  };

  const addPhoto = async () => {
    const room = 3 - photos.length;
    if (room <= 0) return;
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"], quality: 0.7, base64: true,
      allowsMultipleSelection: true, selectionLimit: room,
    });
    if (r.canceled) return;
    setBusy(true);
    const urls: string[] = [];
    let i = 0;
    for (const a of r.assets.slice(0, room)) {
      try {
        let buf: ArrayBuffer;
        const b64 = a.base64 ?? (a.uri.startsWith("data:") ? a.uri.split(",")[1] : null);
        if (b64) {
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
          buf = bytes.buffer;
        } else {
          buf = await (await fetch(a.uri)).arrayBuffer();
        }
        const path = `${uid}/${Date.now()}-${i++}.jpg`;
        const { error } = await supabase.storage.from("profile-photos").upload(path, buf, { contentType: "image/jpeg" });
        if (error) throw error;
        urls.push(supabase.storage.from("profile-photos").getPublicUrl(path).data.publicUrl);
      } catch (e: any) {
        Alert.alert("Couldn’t upload one photo", e.message);
      }
    }
    setPhotos((p) => [...p, ...urls].slice(0, 3));
    setBusy(false);
  };

  const removePhoto = () =>
    Alert.alert("Remove this photo?", "It will be removed from your profile when you save.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => { setPhotos(photos.filter((x) => x !== viewing)); setViewing(null); } },
    ]);

  const save = async () => {
    if (!name.trim()) return Alert.alert("Add your first name");
    let iso = profile?.birth_date as string;
    if (!locked) {
      const parsed = dmyToIso(dob);
      if (!parsed) return Alert.alert("Birth date", "Enter a real date as DD-MM-YYYY.");
      if (ageOf(parsed) < 18) return Alert.alert("Sorry", "You must be 18 or older to use SpotMe.");
      iso = parsed;
    }
    if (!goals.length || !slots.length) return Alert.alert("Pick at least one goal and one training time");
    for (const u of [playlist, musicUrl]) if (u.trim() && !/^https?:\/\//i.test(u.trim())) return Alert.alert("Links must start with https://");
    setBusy(true);
    const { error } = await supabase.from("profiles").upsert({
      id: uid, display_name: name.trim(), birth_date: iso, bio: bio.trim(), level,
      goals, looking_for: looking, slots, photos, home_gym_id: gym?.id ?? null,
      fav_songs: songs, fav_artists: artists, playlist_url: playlist.trim() || null,
      music_service: service || null, music_profile_url: musicUrl.trim() || null,
    });
    if (error) { setBusy(false); return Alert.alert("Couldn’t save", error.message); }
    try {
      let p = pos;
      if (!p) {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.granted) {
          const c = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          p = { lat: c.coords.latitude, lng: c.coords.longitude };
        }
      }
      if (p) await supabase.rpc("set_my_location", { p_lat: p.lat, p_lng: p.lng });
      else Alert.alert("Location is off", "SpotMe needs your area to show people nearby. Allow location access for this app or site.");
    } catch (e: any) {
      Alert.alert("Couldn’t read your location", e.message);
    }
    setBusy(false);
    onDone();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <H>{profile ? "Your profile" : "Set up your profile"}</H>
        {profile && onSettings && <Chip label="Settings" onPress={onSettings} />}
      </View>

      <Label>First name</Label>
      <Input value={name} onChangeText={setName} autoCapitalize="words" />

      <Label>Birth date</Label>
      <Input value={dob} onChangeText={onDob} placeholder="DD-MM-YYYY" keyboardType="number-pad" maxLength={10}
        editable={!locked} style={locked ? { opacity: 0.6 } : undefined} />
      <Text style={{ color: C.mute, fontSize: 12, marginTop: 6 }}>
        {locked
          ? "Your birth date is locked and can’t be changed."
          : "Enter it carefully: once saved, your birth date can’t be changed. It’s never shown to other people, only your age is. You must be 18 or older."}
      </Text>

      <Label>About you</Label>
      <Input value={bio} onChangeText={setBio} multiline maxLength={300} placeholder="Tell people a bit about yourself." autoCapitalize="sentences" style={{ minHeight: 80 }} />

      <Label>Photos (up to 3)</Label>
      <View style={{ flexDirection: "row" }}>
        {photos.map((u) => (
          <Pressable key={u} onPress={() => setViewing(u)}>
            <Image source={{ uri: u }} style={{ width: 90, height: 112, borderRadius: 12, marginRight: 8 }} />
          </Pressable>
        ))}
        {photos.length < 3 && (
          <Pressable onPress={addPhoto} style={{ width: 90, height: 112, borderRadius: 12, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: C.gold, fontWeight: "800", fontSize: 28 }}>+</Text>
          </Pressable>
        )}
      </View>
      <Text style={{ color: C.mute, marginTop: 6, fontSize: 12 }}>Tap + to pick several photos at once.{photos.length > 0 ? " Tap a photo to view or remove it." : ""}</Text>

      <Label>Experience</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {LEVELS.map((l) => <Chip key={l} label={l} on={level === l} onPress={() => setLevel(l)} />)}
      </View>

      <Label>What do you train for?</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {GOALS.map((g) => <Chip key={g} label={g} on={goals.includes(g)} onPress={() => toggle(goals, setGoals, g)} />)}
      </View>

      <Label>What are you looking for?</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {LOOKING.map((g) => <Chip key={g} label={g} on={looking.includes(g)} onPress={() => toggle(looking, setLooking, g)} />)}
      </View>

      <Label>When can you train?</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {SLOTS.map((g) => <Chip key={g} label={g} on={slots.includes(g)} onPress={() => toggle(slots, setSlots, g)} />)}
      </View>

      <Label>Home gym</Label>
      <GymSearch selected={gym} onSelect={setGym} bias={pos} />

      <Label>Favorite songs (max 5)</Label>
      <TagInput items={songs} max={5} onChange={setSongs} placeholder="Song title" />
      <Label>Favorite artists (max 3)</Label>
      <TagInput items={artists} max={3} onChange={setArtists} placeholder="Artist" />
      <Label>Playlist link (Spotify or YouTube Music)</Label>
      <Input value={playlist} onChangeText={setPlaylist} placeholder="https://" keyboardType="url" />
      <Label>Music account</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {["Spotify", "YouTube Music"].map((m) => <Chip key={m} label={m} on={service === m} onPress={() => setService(service === m ? "" : m)} />)}
      </View>
      {!!service && <Input value={musicUrl} onChangeText={setMusicUrl} placeholder={`Link to your ${service} profile`} keyboardType="url" />}
      <Text style={{ color: C.mute, fontSize: 12, marginTop: 4 }}>For now you paste a link to your profile. One-tap account linking comes later.</Text>

      <Btn title={profile ? "Save changes" : "Start finding buddies"} onPress={save} disabled={busy} style={{ marginTop: 24 }} />
      {profile && <Btn alt title="Sign out" onPress={() => supabase.auth.signOut()} style={{ marginTop: 10 }} />}

      <Modal visible={!!viewing} animationType="fade" onRequestClose={() => setViewing(null)}>
        <View style={{ flex: 1, backgroundColor: "#000", justifyContent: "center" }}>
          {viewing && <Image source={{ uri: viewing }} style={{ width: "100%", height: "75%" }} resizeMode="contain" />}
          <View style={{ flexDirection: "row", gap: 12, padding: 20, position: "absolute", bottom: 20, left: 0, right: 0 }}>
            <Btn alt title="Close" style={{ flex: 1 }} onPress={() => setViewing(null)} />
            <Btn title="Remove photo" style={{ flex: 1, backgroundColor: C.bad }} onPress={removePhoto} />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
