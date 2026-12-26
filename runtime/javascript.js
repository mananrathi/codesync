import variant from "@jitl/quickjs-singlefile-browser-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";
self.onmessage = async ({ data: { code, input } }) => {
  let output = "";
  try {
    const js = await newQuickJSWASMModuleFromVariant(variant);
    const vm = js.newContext();
    vm.runtime.setMemoryLimit(32 * 1024 * 1024);
    const log = vm.newFunction("print", (...args) => {
      if (output.length >= 16000) return;
      output +=
        args
          .map((arg) => {
            const val = vm.dump(arg);
            return typeof val === "object" ? JSON.stringify(val) : String(val);
          })
          .join(" ")
          .slice(0, 16000) + "\n";
    });
    vm.setProp(vm.global, "print", log);
    log.dispose();
    const lines = input ? input.split("\n") : [];
    const read = vm.newFunction("readline", () =>
      lines.length ? vm.newString(lines.shift()) : vm.null,
    );
    vm.setProp(vm.global, "readline", read);
    read.dispose();
    vm.unwrapResult(
      vm.evalCode(
        "globalThis.console={log:print,info:print,warn:print,error:print};globalThis.prompt=readline",
      ),
    ).dispose();
    postMessage({ phase: "running" });
    vm.unwrapResult(vm.evalCode(code, "main.js")).dispose();
    vm.unwrapResult(vm.runtime.executePendingJobs());
    postMessage({ phase: "done", text: output.slice(0, 16000) });
  } catch (e) {
    postMessage({ phase: "error", text: (output + String(e)).slice(-16000) });
  }
};
