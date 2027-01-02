import { useContext, useEffect } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { SocketContext } from "../context/SocketContext";

/** The backend's `sync:event` payload (only the fields the web reads). */
export interface SyncEventPayload {
  resourceType: string;
  resourceId: string;
  operation: "CREATED" | "UPDATED" | "DELETED";
  data?: unknown;
}

/**
 * Refetches the given queries when a `sync:event` for one of the resource
 * types arrives (table, table_area, order, bill…), so a change made on a
 * phone shows here too.
 */
export const useInvalidateOnSyncEvents = (
  resourceTypes: string[],
  queryKeys: QueryKey[],
) => {
  const { socket } = useContext(SocketContext);
  const queryClient = useQueryClient();
  const typesKey = resourceTypes.join("|");
  const keysKey = JSON.stringify(queryKeys);

  useEffect(() => {
    if (!socket) return;
    const types = new Set(typesKey.split("|"));
    const keys = JSON.parse(keysKey) as QueryKey[];
    const handler = (event: SyncEventPayload) => {
      if (!types.has(event?.resourceType)) return;
      keys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
    };
    socket.on("sync:event", handler);
    return () => {
      socket.off("sync:event", handler);
    };
  }, [socket, queryClient, typesKey, keysKey]);
};
