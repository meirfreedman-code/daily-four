import { Pressable, View } from "react-native";
import { Link } from "expo-router";
import { REGION_LABEL } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { Story } from "@/lib/types";
import { T } from "./ui";

export function StoryCard({ story }: { story: Story }) {
  const { c } = useTheme();
  const outlets = new Set(story.sources.map((s) => s.name)).size;
  return (
    <Link href={{ pathname: "/story/[id]", params: { id: story.id } }} asChild>
      <Pressable
        testID={`story-${story.rank}`}
        accessibilityRole="link"
        style={({ pressed }) => ({ paddingVertical: 18, borderTopWidth: story.rank === 1 ? 0 : 1, borderColor: c.rule, opacity: pressed ? 0.7 : 1 })}
      >
        <View style={{ flexDirection: "row", gap: 10, alignItems: "baseline" }}>
          <T font="headline" size={30} color={c.accent}>{story.rank}</T>
          <View style={{ flex: 1 }}>
            <T size={13} font="bodySemi" color={c.muted}>
              {story.tag} · {REGION_LABEL[story.region] ?? story.region}
            </T>
            <T font="headline" size={22} style={{ marginTop: 2 }}>{story.headline}</T>
            <T size={16} color={c.muted} style={{ marginTop: 6 }} lines={3}>{story.summary}</T>
            <T size={13} color={c.muted} style={{ marginTop: 6 }}>
              {story.singleSource ? "⚠︎ מקור יחיד" : `${outlets} מקורות`}
            </T>
          </View>
        </View>
      </Pressable>
    </Link>
  );
}
