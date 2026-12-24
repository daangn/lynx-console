import { useEffect, useRef, useState } from "@lynx-js/react";
import { useCopy } from "../hooks/CopyContext";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight, textStyle } from "../styles/theme";
import "./NetworkPanel.css";

const CONFIRM_MS = 2000;

interface CopyButtonProps {
  label: string;
  getText: () => string;
}

/** Hands text to the host app's `onCopy`. Renders nothing when the host passed none */
export const CopyButton = ({ label, getText }: CopyButtonProps) => {
  const colors = useThemeColors();
  const copy = useCopy();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      if (timerRef.current !== undefined) clearTimeout(timerRef.current);
    },
    [],
  );

  if (!copy) return null;

  return (
    <view
      className={"np-logButton s-row"}
      style={{ backgroundColor: colors.bg.neutralWeak }}
      catchtap={() => {
        try {
          copy(getText());
        } catch (error) {
          console.error("[LynxConsole] onCopy failed:", error);
          return;
        }
        setCopied(true);
        if (timerRef.current !== undefined) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setCopied(false), CONFIRM_MS);
      }}
    >
      <text
        className={"t1"}
        style={textStyle(
          copied ? colors.palette.green600 : colors.fg.neutralMuted,
          fontWeight.medium,
        )}
      >
        {copied ? "Copied" : label}
      </text>
    </view>
  );
};
