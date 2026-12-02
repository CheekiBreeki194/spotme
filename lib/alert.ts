import { Alert as RNAlert, Platform } from "react-native";

type B = { text?: string; style?: "cancel" | "default" | "destructive"; onPress?: () => void };

// Works on phones (native dialogs) and on the web (browser dialogs).
export const Alert = {
  alert(title: string, message?: string, buttons?: B[]) {
    if (Platform.OS !== "web") return RNAlert.alert(title, message, buttons as any);
    const text = message ? `${title}\n\n${message}` : title;
    const list = buttons || [];
    const real = list.filter((b) => b.style !== "cancel");
    if (list.length > 1) {
      if (window.confirm(text)) (real[real.length - 1] || real[0])?.onPress?.();
    } else {
      window.alert(text);
      list[0]?.onPress?.();
    }
  },
};
