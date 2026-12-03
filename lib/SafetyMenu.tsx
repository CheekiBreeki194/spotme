import React, { useEffect, useState } from "react";
import { Modal, View, Pressable } from "react-native";
import { supabase } from "./supabase";
import { Alert } from "./alert";
import { Btn, H, C } from "./ui";

const REASONS: [string, string][] = [
  ["harassment", "Harassment or threats"], ["inappropriate", "Nudity or inappropriate content"],
  ["fake", "Fake profile or scam"], ["spam", "Spam or advertising"], ["underage", "Looks under 18"], ["other", "Something else"],
];

// Report or block someone from their profile card.
export default function SafetyMenu({ visible, person, me, context, onClose, onDone }: any) {
  const [mode, setMode] = useState<"main" | "report">("main");
  useEffect(() => { if (visible) setMode("main"); }, [visible]);
  if (!person) return null;

  const report = async (reason: string) => {
    const { error } = await supabase.from("reports").insert({ reporter_id: me, reported_id: person.id, reason, context });
    if (error) return Alert.alert("Couldn’t send report", error.message);
    Alert.alert("Report sent", "Thanks. We review every report, and you won’t see this person again.");
    onDone("report");
  };
  const block = () =>
    Alert.alert(`Block ${person.display_name}?`, "You’ll never see each other again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Block", style: "destructive", onPress: async () => {
        const { error } = await supabase.rpc("block_user", { p_target: person.id });
        if (error) return Alert.alert("Couldn’t block", error.message);
        onDone("block");
      } },
    ]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(10,6,3,0.7)", justifyContent: "flex-end", alignItems: "center" }} onPress={onClose}>
        <Pressable style={{ width: "100%", maxWidth: 480, backgroundColor: C.surface, padding: 20, paddingBottom: 32, borderTopLeftRadius: 22, borderTopRightRadius: 22, gap: 10 }}>
          {mode === "main" ? (
            <>
              <H style={{ fontSize: 20 }}>{person.display_name}</H>
              <Btn alt title="Report" onPress={() => setMode("report")} />
              <Btn alt title="Block" onPress={block} style={{ borderColor: C.bad }} textStyle={{ color: C.bad }} />
              <Btn alt title="Cancel" onPress={onClose} />
            </>
          ) : (
            <>
              <H style={{ fontSize: 20 }}>What’s wrong?</H>
              {REASONS.map(([k, label]) => <Btn key={k} alt title={label} onPress={() => report(k)} />)}
              <Btn alt title="Cancel" onPress={onClose} />
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
