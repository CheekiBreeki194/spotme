import React, { useState } from "react";
import { View } from "react-native";
import { Chip } from "../lib/ui";
import Planned from "./Planned";
import Tracker from "./Tracker";

// "Workouts" tab: planned sessions with buddies, plus your own workout tracker.
export default function WorkoutsHub({ me, onOpenChat, onChanged }: any) {
  const [seg, setSeg] = useState<"planned" | "tracker">("planned");
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", paddingHorizontal: 20, marginBottom: 4 }}>
        <Chip label="Planned with buddies" on={seg === "planned"} onPress={() => setSeg("planned")} />
        <Chip label="Tracker" on={seg === "tracker"} onPress={() => setSeg("tracker")} />
      </View>
      {seg === "planned" ? <Planned me={me} onOpenChat={onOpenChat} onChanged={onChanged} /> : <Tracker me={me} />}
    </View>
  );
}
