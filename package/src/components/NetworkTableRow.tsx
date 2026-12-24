import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import { HighlightText } from "./HighlightText";
import "./NetworkPanel.css";

interface NetworkTableRowProps {
  name: string;
  value: string;
  searchQuery?: string;
  activeNameOccurrence?: number;
  activeValueOccurrence?: number;
}

export const NetworkTableRow = ({
  name,
  value,
  searchQuery = "",
  activeNameOccurrence = -1,
  activeValueOccurrence = -1,
}: NetworkTableRowProps) => {
  const colors = useThemeColors();
  return (
    <view className={"np-tableRow"}>
      <HighlightText
        text={name}
        query={searchQuery}
        activeOccurrence={activeNameOccurrence}
        className={"np-tableKey t3"}
        style={{
          fontWeight: fontWeight.regular,
          color: colors.fg.neutralSubtle,
        }}
      />
      <HighlightText
        text={value}
        query={searchQuery}
        activeOccurrence={activeValueOccurrence}
        className={"np-tableValue t3"}
        style={{ fontWeight: fontWeight.regular, color: colors.fg.neutral }}
      />
    </view>
  );
};
