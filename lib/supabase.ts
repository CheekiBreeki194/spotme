import "react-native-url-polyfill/auto";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://htrylzdbqatylzrokheg.supabase.co";
const SUPABASE_KEY = "sb_publishable_j5wX7741VegnIBXYBHaUiw_3teWp9GE"; // publishable key: safe to ship in the app

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === "web",
  },
});
