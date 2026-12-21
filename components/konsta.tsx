"use client";

/**
 * Konsta's layout pieces, for Server Components. Konsta reads React context,
 * so its components only render on the client; re-exported from a client
 * module they can be placed by a server page like any other client component.
 * Props must still be serializable — pass no functions or components (such as
 * a `linkComponent`) through these from the server.
 */
export { Block, BlockFooter, BlockHeader, List, ListItem } from "konsta/react";
