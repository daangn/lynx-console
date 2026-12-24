import "./Fog.css";

interface FogProps {
  side: "left" | "right";
  /** Hex color of the background behind the clipped content */
  color: string;
  width: number;
}

/** Fades out the edge of a scroll area where content is clipped */
export const Fog = ({ side, color, width }: FogProps) => (
  <view
    className={"console-fog"}
    user-interaction-enabled={false}
    style={{
      [side]: "0px",
      width: `${width}px`,
      backgroundImage: `linear-gradient(to ${side === "left" ? "right" : "left"}, ${color}, ${color}00)`,
    }}
  />
);
