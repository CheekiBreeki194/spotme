import React, { useRef, useState } from "react";
import { View, PanResponder } from "react-native";
import { C } from "./ui";

// One thumb (values=[x]) or two thumbs (values=[min,max]).
export default function Slider({ min, max, values, onChange, onEnd }: any) {
  const [w, setW] = useState(0);
  const wRef = useRef(0); wRef.current = w;
  const vals = useRef<number[]>(values); vals.current = values;
  const cb = useRef<any>({}); cb.current = { onChange, onEnd };
  const start = useRef(0);

  const mk = (i: number) => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { start.current = vals.current[i]; },
    onPanResponderMove: (_, g) => {
      if (!wRef.current) return;
      let v = Math.round(start.current + (g.dx / wRef.current) * (max - min));
      const lo = i === 1 ? vals.current[0] : min;
      const hi = i === 0 && vals.current.length > 1 ? vals.current[1] : max;
      v = Math.max(lo, Math.min(hi, v));
      const nv = [...vals.current]; nv[i] = v;
      cb.current.onChange(nv);
    },
    onPanResponderRelease: () => cb.current.onEnd?.(vals.current),
    onPanResponderTerminate: () => cb.current.onEnd?.(vals.current),
  });
  const resp = useRef<any>(null);
  if (!resp.current) resp.current = [mk(0), mk(1)];

  const pos = (v: number) => (w ? ((v - min) / (max - min)) * w : 0);
  const a = values.length > 1 ? pos(values[0]) : 0;
  const b = pos(values[values.length - 1]);

  return (
    <View style={{ height: 44, justifyContent: "center", marginHorizontal: 16 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: C.line }} />
      <View style={{ position: "absolute", left: a, width: Math.max(0, b - a), height: 4, borderRadius: 2, backgroundColor: C.gold }} />
      {values.map((v: number, i: number) => (
        <View key={i} {...resp.current[i].panHandlers}
          style={{ position: "absolute", top: 6, left: pos(v) - 16, width: 32, height: 32, borderRadius: 16, backgroundColor: C.gold, borderWidth: 3, borderColor: C.bg }} />
      ))}
    </View>
  );
}
