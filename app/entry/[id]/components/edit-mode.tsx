"use client";

import { createContext, useContext, useState } from "react";
import { Link } from "konsta/react";

/**
 * The entry page's edit mode, the iOS way: the page reads as plain values
 * until Edit is tapped in the navbar, and the editing controls show only then.
 *
 * Done only leaves the mode. Every change saves as it is made (progress to the
 * library, for Sync to send on; sources, tags and collections as before), so
 * there is nothing left for Done to commit and no Cancel to offer.
 */
const EditModeContext = createContext<{
  editing: boolean;
  setEditing: (editing: boolean) => void;
}>({ editing: false, setEditing: () => {} });

export function EditModeProvider({
  children,
  initial = false,
}: {
  children: React.ReactNode;
  /** For tests that start in edit mode. */
  initial?: boolean;
}) {
  const [editing, setEditing] = useState(initial);
  return (
    <EditModeContext.Provider value={{ editing, setEditing }}>
      {children}
    </EditModeContext.Provider>
  );
}

export function useEditMode() {
  return useContext(EditModeContext);
}

/** The navbar's Edit / Done. Done is bold, as iOS sets it. */
export function EditDoneButton() {
  const { editing, setEditing } = useEditMode();
  return (
    // Konsta's Link takes the navbar's styling from the bar it sits in.
    <Link
      component="button"
      type="button"
      aria-pressed={editing}
      onClick={() => setEditing(!editing)}
      className={editing ? "font-semibold" : undefined}
    >
      {editing ? "Done" : "Edit"}
    </Link>
  );
}

/** Renders its children only in edit mode. */
export function EditOnly({ children }: { children: React.ReactNode }) {
  return useEditMode().editing ? children : null;
}
