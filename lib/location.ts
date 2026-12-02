import * as Location from "expo-location";

export type Pos = { lat: number; lng: number };

// Gets a rough position (good enough for 25 km matching) without ever hanging forever.
export async function getPosition(timeoutMs = 10000): Promise<Pos> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new Error("denied");
  try {
    const last = await Location.getLastKnownPositionAsync();
    if (last) return { lat: last.coords.latitude, lng: last.coords.longitude };
  } catch {}
  const pos: any = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
    new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), timeoutMs)),
  ]);
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

export function locationHelp(e: any) {
  return e?.message === "denied"
    ? "Location is blocked for SpotMe. Open your phone’s Settings > Apps > SpotMe > Permissions > Location and choose Allow, then try again."
    : "Couldn’t get a location fix. Turn Location on in your phone’s quick settings, go near a window or outside, and try again.";
}
