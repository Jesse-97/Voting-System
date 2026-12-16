import { useEffect, useRef, useState } from "react";
import { api } from "./api.js";

// One shared Ably connection, created lazily. Resolves to null when realtime isn't configured,
// in which case callers fall back to polling.
let clientPromise = null;

// Ably's browser SDK is loaded from Ably's CDN on first use instead of being bundled.
const ABLY_SDK = "https://cdn.ably.com/lib/ably.min-2.js";
let sdkPromise = null;
function loadSdk() {
  if (window.Ably) return Promise.resolve(window.Ably);
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = ABLY_SDK;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.onload = () => (window.Ably ? resolve(window.Ably) : reject(new Error("Ably SDK missing")));
      script.onerror = () => {
        sdkPromise = null;
        reject(new Error("Couldn't load Ably SDK"));
      };
      document.head.appendChild(script);
    });
  }
  return sdkPromise;
}

export function getRealtime() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const first = await api("/realtime/token");
      if (first.enabled === false) return null;
      const Ably = await loadSdk();
      let initial = first;
      return new Ably.Realtime({
        authCallback: async (_params, callback) => {
          try {
            const token = initial || (await api("/realtime/token"));
            initial = null;
            callback(null, token);
          } catch (error) {
            callback(error.message || "Realtime auth failed", null);
          }
        },
        closeOnUnload: true,
      });
    })().catch(() => null);
  }
  return clientPromise;
}

// Call on login/logout: the token's identity and permissions depend on who is signed in.
export async function resetRealtime() {
  const pending = clientPromise;
  clientPromise = null;
  const client = await pending;
  client?.close();
}

// Subscribes to a poll's channel. Returns "connecting" | "live" | "offline".
export function usePollChannel(pollId, handlers) {
  const [status, setStatus] = useState("connecting");
  const [channel, setChannel] = useState(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};

    getRealtime().then((client) => {
      if (cancelled) return;
      if (!client) {
        setStatus("offline");
        return;
      }
      const ch = client.channels.get(`poll:${pollId}`);
      const listener = (msg) => handlersRef.current?.[msg.name]?.(msg.data);
      const onState = (change) =>
        setStatus(change.current === "connected" ? "live" : change.current === "connecting" ? "connecting" : "offline");
      client.connection.on(onState);
      setStatus(client.connection.state === "connected" ? "live" : "connecting");
      ch.subscribe(listener).catch(() => setStatus("offline"));
      setChannel(ch);
      cleanup = () => {
        ch.unsubscribe(listener);
        client.connection.off(onState);
      };
    });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [pollId]);

  return { status, channel };
}

// Who's in the discussion and who's typing. Only logged-in users can enter presence.
export function usePresence(channel, enabled) {
  const [members, setMembers] = useState([]);

  useEffect(() => {
    if (!channel || !enabled) return undefined;
    let active = true;
    const refresh = () =>
      channel.presence
        .get()
        .then((list) => active && setMembers(list.map((m) => ({ name: m.clientId, typing: Boolean(m.data?.typing) }))))
        .catch(() => {});
    channel.presence.subscribe(refresh);
    channel.presence
      .enter({ typing: false })
      .then(refresh)
      .catch(() => {});
    return () => {
      active = false;
      channel.presence.unsubscribe(refresh);
      channel.presence.leave().catch(() => {});
    };
  }, [channel, enabled]);

  const setTyping = useRef(null);
  setTyping.current = (typing) => {
    if (channel && enabled) channel.presence.update({ typing }).catch(() => {});
  };

  return { members, setTyping: (t) => setTyping.current(t) };
}
