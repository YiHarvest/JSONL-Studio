// A stand-in for the Tauri IPC bridge. Playwright runs `installFakeTauri`
// before the page scripts, so `isTauri()` reports a desktop build and every
// `invoke` reaches `window.__fakeTauri` instead of the Rust backend.
export interface FakeCall {
  cmd: string;
  args: Record<string, unknown>;
}
export interface FakeOptions {
  responses?: Record<string, unknown>;
}
declare global {
  interface Window {
    __fakeTauri: {
      calls: FakeCall[];
      responses: Record<string, unknown>;
      emit: (event: string, payload: unknown) => void;
    };
  }
}

export function installFakeTauri(options: FakeOptions) {
  const callbacks = new Map<number, (event: unknown) => void>();
  const listeners = new Map<
    number,
    { event: string; handler: (event: unknown) => void }
  >();
  const calls: FakeCall[] = [];
  const responses: Record<string, unknown> = { ...options.responses };
  let next = 1;
  Object.assign(window, {
    isTauri: true,
    __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener() {} },
    __TAURI_INTERNALS__: {
      metadata: {
        currentWindow: { label: "main" },
        currentWebview: { label: "main" },
      },
      transformCallback(callback: (event: unknown) => void) {
        const id = next++;
        callbacks.set(id, callback);
        return id;
      },
      // Like Rust, a command that is not configured rejects instead of
      // returning undefined, so a missing fake response fails the test.
      async invoke(cmd: string, args: Record<string, unknown>) {
        calls.push({ cmd, args });
        if (cmd === "plugin:event|listen") {
          const id = next++;
          listeners.set(id, {
            event: args.event as string,
            handler: callbacks.get(args.handler as number)!,
          });
          return id;
        }
        if (cmd === "plugin:event|unlisten") {
          listeners.delete(args.eventId as number);
          return null;
        }
        const response = responses[cmd];
        if (response === undefined)
          throw new Error(`No fake response for ${cmd}`);
        return typeof response === "function" ? response(args) : response;
      },
      convertFileSrc: (path: string) => path,
    },
    __fakeTauri: {
      calls,
      responses,
      emit(event: string, payload: unknown) {
        for (const listener of listeners.values())
          if (listener.event === event)
            listener.handler({ event, id: 1, payload });
      },
    },
  });
}
