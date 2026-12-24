import type { ReactNode } from "@lynx-js/react";
import {
  type InitialPosition,
  useFloatingButtonDrag,
} from "../hooks/useFloatingButtonDrag";
import { Icon } from "../icons/Icon";
import { useThemeColors } from "../styles/ThemeContext";
import { duration } from "../styles/theme";
import "./FloatingButton.css";

interface FloatingButtonProps {
  bindtap: () => void;
  children: ReactNode;
  initialPosition?: InitialPosition;
}

const SHINE_STYLES = {
  idle: {
    transform: "scale(0)",
    opacity: 0,
  },
  dragging: {
    transform: "scale(1)",
    opacity: 1,
    transition: "transform 300ms cubic-bezier(0.4, 0, 0.2, 1)",
  },
  releasing: {
    transform: "scale(1)",
    opacity: 0,
    transition: "opacity 300ms cubic-bezier(0.4, 0, 0.2, 1)",
  },
} as const;

export const FloatingButton = ({
  bindtap,
  children,
  initialPosition,
}: FloatingButtonProps) => {
  const colors = useThemeColors();
  // Inverted against the screen so it stands out in either theme:
  // white on black in light theme, the opposite in dark
  const fill = colors.fg.neutral;
  const content = colors.bg.layerDefault;
  const {
    phase,
    positionStyle,
    dragHandlers,
    dragOverlayHandlers,
    stopDragHandlers,
  } = useFloatingButtonDrag({ onTap: bindtap, initialPosition });

  const handleReload = () => {
    try {
      lynx.reload({}, () => {
        console.log("reloaded!");
      });
    } catch (e) {
      console.error("[LynxConsole] reload failed:", e);
    }
  };

  const isDragging = phase === "dragging";

  return (
    <>
      {/* 드래그 중 커서가 버튼 밖으로 나가도 mousemove/mouseup을 계속 받기 위한 오버레이예요 */}
      {dragOverlayHandlers && (
        <view className={"fb-dragOverlay"} {...dragOverlayHandlers} />
      )}
      <view
        className={"fb-wrapper s-row"}
        style={{
          ...positionStyle,
          transform: isDragging ? "scale(1.05)" : "scale(1)",
          transition: `transform ${duration.d4} cubic-bezier(0.4, 0, 0.2, 1)`,
        }}
        {...dragHandlers}
      >
        <view className={"fb-capsule s-row"} style={{ backgroundColor: fill }}>
          <view className={"fb-button"}>{children}</view>
          <view
            className={"fb-divider"}
            style={{ backgroundColor: `${content}80` }}
          />
          <view
            className={"fb-reloadButton s-center"}
            {...stopDragHandlers}
            bindtap={handleReload}
          >
            <Icon name="reload" color={content} size={16} />
          </view>
          <view
            className={"fb-shineOverlay"}
            user-interaction-enabled={false}
            style={SHINE_STYLES[phase]}
          />
        </view>
      </view>
    </>
  );
};
