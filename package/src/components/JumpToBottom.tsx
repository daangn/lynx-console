import { Icon } from "../icons/Icon";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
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
        className={newCount > 0 ? "cp-jumpToBottom" : "cp-jumpToBottom--icon"}
        style={{ backgroundColor: colors.bg.layerFloating }}
        bindtap={onTap}
      >
        {newCount > 0 && (
          <text
            className={"cp-jumpToBottomText t3"}
            style={{
              fontWeight: fontWeight.medium,
              color: colors.fg.neutralMuted,
            }}
          >
            {`${newCount} new`}
          </text>
        )}
        <Icon name="arrowDown" color={colors.fg.neutralMuted} size={14} />
      </view>
    </view>
  );
};
