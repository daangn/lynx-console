import { createContext, useContext } from "@lynx-js/react";

// Lynx has no clipboard API, so copying goes through the host app's `onCopy`.
// Undefined means the host didn't pass one, and copy buttons stay hidden
export type CopyHandler = (text: string) => void;

export const CopyContext = createContext<CopyHandler | undefined>(undefined);

export const useCopy = (): CopyHandler | undefined => useContext(CopyContext);
