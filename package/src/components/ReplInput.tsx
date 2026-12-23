import { useRef, useState } from "@lynx-js/react";
import type { BaseEvent, InputInputEvent, NodesRef } from "@lynx-js/types";
import { Icon } from "../icons/Icon";
import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight, isDarkColors } from "../styles/theme";
import {
  REPL_ECHO_FORMAT,
  REPL_ECHO_PROMPT_STYLE,
} from "../utils/consoleStyle";
import "./ConsolePanel.css";

const runCode = (code: string) => {
  // Log the code first so it is clear which code a result belongs to.
  // Pass it through %s so a % in the code is not read as a format specifier
  console.log(REPL_ECHO_FORMAT, REPL_ECHO_PROMPT_STYLE, "", code);
  try {
    // biome-ignore lint: intentional REPL tool
    const result = eval(code);
    if (result instanceof Promise) {
      result.then((r) => console.log(r)).catch((e) => console.error(e));
    } else {
      console.log(result);
    }
  } catch (e) {
    console.error(e);
  }
};

/** 어떤 탭을 보고 있든 항상 맨 아래에 붙는 코드 실행 줄이에요 */
export const ReplInput = () => {
  const colors = useThemeColors();
  const [code, setCode] = useState("");
  const inputRef = useRef<NodesRef>(null);

  const hasCode = code.trim().length > 0;

  const handleRun = () => {
    const trimmed = code.trim();
    if (!trimmed) return;

    setCode("");
    inputRef.current
      ?.invoke({ method: "setValue", params: { value: "" } })
      .exec();
    runCode(trimmed);
  };

  return (
    <view
      className={"cp-replInputRow"}
      style={{ backgroundColor: colors.palette.gray100 }}
    >
      <Icon
        name="chevronRight"
        color={hasCode ? colors.fg.neutral : colors.fg.placeholder}
        size={18}
      />
      <input
        ref={inputRef}
        className={
          isDarkColors(colors)
            ? "cp-replInput cp-replInput--dark t4"
            : "cp-replInput t4"
        }
        style={{
          fontWeight: fontWeight.regular,
          color: colors.fg.neutral,
          caretColor: colors.palette.green600,
        }}
        placeholder="Run JavaScript"
        bindinput={(e: BaseEvent<"bindinput", InputInputEvent>) =>
          setCode(e.detail.value)
        }
        bindconfirm={handleRun}
      />
      {/* Show the run button only when there is input */}
      {hasCode && (
        <view
          className={"cp-replRunButton"}
          style={{ backgroundColor: colors.bg.layerFloating }}
          bindtap={handleRun}
        >
          <Icon name="enter" color={colors.fg.neutral} size={16} />
        </view>
      )}
    </view>
  );
};
