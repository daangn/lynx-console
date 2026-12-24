import type { ReactNode } from "@lynx-js/react";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight, textStyle } from "../styles/theme";
import "./NetworkPanel.css";

interface SectionTitleProps {
  title: string;
  /** Shown at the right end */
  action?: ReactNode;
}

export const SectionTitle = ({ title, action }: SectionTitleProps) => {
  const colors = useThemeColors();
  return (
    <view className={"np-detailSectionHeader s-row"}>
      <text
        className={"s-grow t3"}
        style={textStyle(colors.fg.neutral, fontWeight.bold)}
      >
        {title}
      </text>
      {action}
    </view>
  );
};

interface DataBoxProps {
  className?: string;
  children: ReactNode;
}

export const DataBox = ({ className = "", children }: DataBoxProps) => {
  const colors = useThemeColors();
  return (
    <view
      className={`np-dataBox ${className}`}
      style={{ backgroundColor: colors.palette.gray100 }}
    >
      {children}
    </view>
  );
};

/** A title with a box of content, shared by the Network and Perf details */
export const Section = ({
  children,
  className,
  ...title
}: SectionTitleProps & DataBoxProps) => (
  <view>
    <SectionTitle {...title} />
    <DataBox {...(className && { className })}>{children}</DataBox>
  </view>
);
