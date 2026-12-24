import { Icon } from "../icons/Icon";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight, textStyle } from "../styles/theme";
import "./ConsolePanel.css";

interface JumpToBottomProps {
  // Items that arrived while the user was reading above. With 0 only the arrow shows
  newCount: number;
  onTap: () => void;
}

export const JumpToBottom = ({ newCount, onTap }: JumpToBottomProps) => {
  const colors = useThemeColors();
  return (
    <view className={"cp-jumpToBottomRow"}>
      <view
        className={`cp-jumpToBottom ${newCount > 0 ? "cp-jumpToBottom--count s-row" : "cp-jumpToBottom--icon s-center"}`}
        style={{ backgroundColor: colors.bg.layerFloating }}
        bindtap={onTap}
      >
        {newCount > 0 && (
          <text
            className={"t3"}
            style={textStyle(colors.fg.neutralMuted, fontWeight.medium)}
          >
            {`${newCount} new`}
          </text>
        )}
        <Icon name="arrowDown" color={colors.fg.neutralMuted} size={14} />
      </view>
    </view>
  );
};
