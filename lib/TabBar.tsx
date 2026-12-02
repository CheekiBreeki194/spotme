import React from "react";
import { View, Text, Pressable } from "react-native";
import { C } from "./ui";

// Bottom bar: every tab has exactly the same width and height, labels stay on one line.
export default function TabBar({ tabs, tab, badges, bottom, onSelect }: any) {
  return (
    <View style={{ flexDirection: "row", backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.line, paddingBottom: bottom }}>
      {tabs.map(([k, label]: any) => {
        const on = tab === k;
        const b = badges?.[k] || 0;
        return (
          <Pressable key={k} onPress={() => onSelect(k)}
            style={{ flex: 1, flexBasis: 0, height: 56, alignItems: "center", justifyContent: "center" }}>
            {on && <View style={{ position: "absolute", top: 0, width: 28, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: C.gold }} />}
            <View style={{ width: "100%", alignItems: "center", paddingHorizontal: 2 }}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
                style={{ color: on ? C.gold : C.mute, fontWeight: "700", fontSize: 11, textAlign: "center" }}>{label}</Text>
              {b > 0 && (
                <Text style={{ position: "absolute", top: -10, right: 4, backgroundColor: C.gold, color: C.onGold, fontWeight: "800", fontSize: 10, paddingHorizontal: 5, borderRadius: 8, overflow: "hidden" }}>{b}</Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
