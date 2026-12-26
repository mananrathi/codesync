// All runtime bytes arrive from the parent. Never fall back to a network fetch.
self.onmessage = async ({ data: { code, input, files } }) => {
  const send = self.postMessage.bind(self);
  const write = (value) => {
    if (output.length < 16000) output += value.slice(0, 16000) + "\n";
  };
  let output = "";
  try {
    self.fetch = async (url) => {
      const key = String(url).split("/").pop();
      if (!Object.hasOwn(files, key)) throw Error("Network disabled");
      return new Response(files[key], {
        headers: {
          "Content-Type": key.endsWith(".wasm")
            ? "application/wasm"
            : "application/octet-stream",
        },
      });
    };
    const lines = input ? input.split("\n") : [];
    const py = await loadPyodide({
      indexURL: "https://offline.invalid/",
      jsglobals: Object.create(null),
      stdin: () => lines.shift(),
      stdout: write,
      stderr: write,
    });
    send({ phase: "running" });
    py.runPython(code);
    py.runPython("import sys; sys.stdout.flush(); sys.stderr.flush()");
    send({ phase: "done", text: output.slice(0, 16000) });
  } catch (e) {
    send({ phase: "error", text: (output + String(e)).slice(-16000) });
  }
};
