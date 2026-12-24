import { Icon, type IconName } from "../icons/Icon";
import { useThemeColors } from "../styles/ThemeContext";
import { getButtonShadow } from "./FloatingToolbar";
import "./ConsolePanel.css";

interface ToolbarButtonProps {
  icon: IconName;
  onTap: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  shadowSpread?: number;
}

/** Round icon button in a FloatingToolbar */
export const ToolbarButton = ({
  icon,
  onTap,
  active = false,
  disabled = false,
  className = "",
  shadowSpread,
}: ToolbarButtonProps) => {
  const colors = useThemeColors();
  const iconColor = disabled ? colors.fg.disabled : colors.fg.neutralMuted;
  return (
    <view
      className={`cp-toolbarButton s-center ${className}`}
      style={{
        backgroundColor: active ? colors.fg.neutral : colors.bg.neutralWeak,
        boxShadow: getButtonShadow(colors.bg.layerFloating, shadowSpread),
      }}
      bindtap={onTap}
    >
      <Icon
        name={icon}
        color={active ? colors.bg.layerFloating : iconColor}
        size={16}
      />
    </view>
  );
};
