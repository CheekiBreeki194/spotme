import AsyncStorage from "@react-native-async-storage/async-storage";
import { C, THEMES, rebuildUi } from "./ui";
import { rebuildDeck } from "../screens/Deck";

const KEY = "spotme_theme";

function apply(name: string) {
  Object.assign(C, THEMES[name], { key: name });
  rebuildUi();
  rebuildDeck();
}
export async function loadTheme() {
  try {
    const n = await AsyncStorage.getItem(KEY);
    if (n && THEMES[n]) apply(n);
  } catch {}
}
export async function setTheme(name: string) {
  apply(name);
  try { await AsyncStorage.setItem(KEY, name); } catch {}
}
