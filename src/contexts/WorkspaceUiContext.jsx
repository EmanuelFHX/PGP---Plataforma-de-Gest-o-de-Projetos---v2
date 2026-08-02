import { createContext, useContext, useEffect, useMemo, useState } from "react";

const WorkspaceUiContext = createContext(null);

export function WorkspaceUiProvider({ children, scope }) {
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setSearchQuery("");
  }, [scope]);

  const value = useMemo(
    () => ({
      searchQuery,
      setSearchQuery,
    }),
    [searchQuery],
  );

  return <WorkspaceUiContext.Provider value={value}>{children}</WorkspaceUiContext.Provider>;
}

export function useWorkspaceUi() {
  const context = useContext(WorkspaceUiContext);

  if (!context) {
    throw new Error("useWorkspaceUi deve ser usado dentro de WorkspaceUiProvider.");
  }

  return context;
}
