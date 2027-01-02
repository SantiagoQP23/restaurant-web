import { useContext, useEffect } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { SocketContext } from "../context/SocketContext";

/**
 * Refetches the given queries when any of the socket events arrives (decision
 * 7 of plans/completar-web.md). Removes only its own handler, so other
 * listeners of the same event keep working.
 */
export const useInvalidateOnSocketEvents = (
  events: string[],
  queryKeys: QueryKey[],
) => {
  const { socket } = useContext(SocketContext);
  const queryClient = useQueryClient();
  const eventsKey = events.join("|");
  const keysKey = JSON.stringify(queryKeys);

  useEffect(() => {
    if (!socket) return;
    const handler = () => {
      queryKeys.forEach((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      );
    };
    events.forEach((event) => socket.on(event, handler));
    return () => {
      events.forEach((event) => socket.off(event, handler));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, queryClient, eventsKey, keysKey]);
};
