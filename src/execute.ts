// A fresh opaque-origin document and disposable worker for each explicit Run.
const shell = `<!doctype html><meta http-equiv="Content-Security-Policy"
content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:; worker-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<script>
addEventListener('message',function start(event){
 if(event.source!==parent||!event.ports[0])return;
 removeEventListener('message',start);
 const port=event.ports[0];
 try{
 const worker=new Worker(URL.createObjectURL(new Blob([event.data.source],{type:'text/javascript'})));
 port.onmessage=()=>worker.terminate();
 worker.onerror=e=>port.postMessage({phase:'error',text:e.message||'Runtime blocked by browser'});
 worker.onmessage=e=>{
 const msg=e.data;
 if(msg?.phase==='running')port.postMessage({phase:'running'});
 else if((msg?.phase==='done'||msg?.phase==='error')&&typeof msg.text==='string'){
 worker.terminate();port.postMessage({phase:msg.phase,text:msg.text.slice(0,16000)});
 }
 };
 worker.postMessage(event.data.request);
 }catch(e){port.postMessage({phase:'error',text:String(e)})}
});
</script>`;
export type Result = {
  phase: "loading" | "running" | "done" | "error" | "stopped";
  text: string;
  elapsed: number;
};
export function execute(
  language: "python" | "javascript",
  code: string,
  input: string,
  update: (result: Result) => void,
) {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.setAttribute("sandbox", "allow-scripts");
  frame.referrerPolicy = "no-referrer";
  const channel = new MessageChannel();
  const abort = new AbortController();
  let ended = false,
    started = 0,
    elapsed = 0;
  const finish = (phase: Result["phase"], text: string) => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    abort.abort();
    channel.port1.postMessage("stop");
    channel.port1.close();
    frame.remove();
    if (started) elapsed = Math.round(performance.now() - started);
    update({ phase, text, elapsed });
  };
  let timer = window.setTimeout(
    () => finish("error", "Runtime could not start within 45 seconds."),
    45000,
  );
  channel.port1.onmessage = ({ data }) => {
    if (ended) return;
    if (data.phase === "running" && !started) {
      started = performance.now();
      clearTimeout(timer);
      timer = window.setTimeout(
        () => finish("error", "Stopped after 5 seconds."),
        5000,
      );
      update({ phase: "running", text: "Running…", elapsed: 0 });
    } else if (
      ["done", "error"].includes(data.phase) &&
      typeof data.text === "string"
    ) {
      finish(
        data.phase,
        data.text +
          (data.text.length >= 16000
            ? "\n[Output limited to 16,000 characters]"
            : ""),
      );
    }
  };
  update({
    phase: "loading",
    text:
      "Starting " +
      (language === "python" ? "Python" : "JavaScript") +
      " locally…",
    elapsed: 0,
  });
  async function load() {
    const files: Record<string, ArrayBuffer> = {};
    const resources =
      language === "python"
        ? ["pyodide.asm.wasm", "pyodide-lock.json", "python_stdlib.zip"]
        : [];
    await Promise.all(
      [...resources, language + ".js"].map(async (path) => {
        const response = await fetch(
          import.meta.env.BASE_URL + "engines/" + path,
          { signal: abort.signal },
        );
        if (
          !response.ok ||
          response.headers.get("content-type")?.includes("text/html")
        )
          throw Error("Missing runtime. Restart with npm run dev.");
        files[path] = await response.arrayBuffer();
      }),
    );
    if (ended) return;
    const source = new TextDecoder().decode(files[language + ".js"]);
    delete files[language + ".js"];
    frame.onload = () => {
      if (!ended)
        frame.contentWindow?.postMessage(
          { source, request: { files, code, input } },
          "*",
          [channel.port2, ...Object.values(files)],
        );
    };
    frame.srcdoc = shell;
    document.body.appendChild(frame);
  }
  load().catch((e) => finish("error", String(e)));
  return () => finish("stopped", "Stopped by you.");
}
