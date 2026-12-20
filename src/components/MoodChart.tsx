import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { type Entry, formatDate } from "@/lib/journal";

export function MoodChart({ entries }: { entries: Entry[] }) {
  if (!entries.length) return <div className="empty">No mood data yet</div>;
  const data = entries.map((e) => ({ id: e.id, day: formatDate(e.date), mood: e.mood }));
  return (
    <div className="chart" role="img" aria-label="Mood scores over recent journal entries">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: -34 }}>
          <CartesianGrid vertical={false} stroke="#e6edf5" strokeDasharray="4 5" />
          <XAxis dataKey="day" tickLine={false} axisLine={false} />
          <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tickLine={false} axisLine={false} />
          <Tooltip />
          <Area
            dataKey="mood"
            name="Mood"
            type="linear"
            stroke="#4d82bd"
            strokeWidth={2.8}
            fill="#e5effb"
            fillOpacity={1}
            dot={{ r: 4.5, fill: "#fff", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
