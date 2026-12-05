import { View } from "react-native";
import { parseMarkdown, type Inline } from "@/lib/markdown";
import { fonts, useTheme } from "@/lib/theme";
import { T } from "./ui";

function Spans({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) => (
        <T key={i} font={p.bold ? "bodyBold" : "body"} size={17}>
          {p.text}
        </T>
      ))}
    </>
  );
}

export function Markdown({ text }: { text: string }) {
  const { c } = useTheme();
  return (
    <View>
      {parseMarkdown(text).map((b, i) =>
        b.kind === "h" ? (
          <T key={i} font="headline" size={b.level <= 2 ? 21 : 18} style={{ marginTop: 18, marginBottom: 4 }}>
            {b.text.map((x) => x.text).join("")}
          </T>
        ) : b.kind === "li" ? (
          <View key={i} style={{ flexDirection: "row", gap: 8, marginVertical: 3 }}>
            <T color={c.accent}>•</T>
            <View style={{ flex: 1 }}>
              <T selectable>
                <Spans parts={b.text} />
              </T>
            </View>
          </View>
        ) : (
          <T key={i} selectable style={{ marginVertical: 6, fontFamily: fonts.body }}>
            <Spans parts={b.text} />
          </T>
        ),
      )}
    </View>
  );
}
