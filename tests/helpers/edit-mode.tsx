import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";

import {
  EditDoneButton,
  EditModeProvider,
} from "@/app/entry/[id]/components/edit-mode";

/**
 * Renders an entry-page section the way the page does: inside edit mode, with
 * the navbar's Edit/Done beside it, so a test enters edit mode by pressing
 * Edit. `editing` starts the page already in edit mode.
 */
export function renderOnEntryPage(
  ui: ReactElement,
  { editing = false, ...options }: RenderOptions & { editing?: boolean } = {},
) {
  function Page({ children }: { children: ReactNode }) {
    return (
      <EditModeProvider initial={editing}>
        <EditDoneButton />
        {children}
      </EditModeProvider>
    );
  }
  return render(ui, { wrapper: Page, ...options });
}
