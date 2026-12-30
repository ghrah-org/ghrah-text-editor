// SPDX-License-Identifier: Apache-2.0
import { computed, createApp, defineComponent, h, onMounted, onUnmounted, ref, watch, type PropType } from "vue";
import type { ObserverHost, ObserverTextFiles } from "@ghrah/observer-web/host";
import { formatLabel } from "./text.ts";
import { useDocument } from "./document.ts";
import { styles } from "./style.ts";
import { t } from "./locale.ts";

/** 本地文本由本标签持有。用户点击时仅传递选区，组件不接收来源应用的宿主句柄。 */
const Editor = defineComponent({
  props: {
    received: Boolean,
    reportDirty: Function as PropType<(dirty: boolean) => void>,
    host: { type: Object as PropType<ObserverHost>, required: true },
  },
  setup(props, { expose }) {
    const input = ref<HTMLTextAreaElement>();
    const picker = ref<HTMLInputElement>();
    const { host } = props;
    if (!host.files) return () => h("p", { role: "status" }, t.filesUnavailable);
    const files = host.files;
    const { requestLeave, file, text, dirty, busy, copy, pending, execute, dispose } = useDocument(files);
    expose({ requestLeave });
    const format = computed(() => formatLabel(file.value?.raw ?? "", dirty.value));
    const selected = ref(false);
    const notice = ref("");
    const name = computed(() => file.value?.name || t.untitled);

    function preventLoss(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    watch(pending, changed => {
      if (changed) window.addEventListener("beforeunload", preventLoss);
      else window.removeEventListener("beforeunload", preventLoss);
    }, { flush: "sync" });
    if (props.received && props.reportDirty) watch(dirty, props.reportDirty, { immediate: true });
    watch([name, dirty], () => host.setTabLabel?.((dirty.value ? "• " : "") + name.value), { immediate: true });
    onUnmounted(() => {
      dispose();
      host.setTabLabel?.();
      window.removeEventListener("beforeunload", preventLoss);
    });

    async function run(action: "open" | "save" | "as", source?: File) {
      if (busy.value) return;
      const opening = action === "open";
      if (opening && !source) {
        if (dirty.value && !window.confirm(t.discardText)) return;
        if (!props.received && files.inputOnly) { picker.value?.click(); return; }
      }
      notice.value = opening ? t.reading : t.writing;
      try {
        if (!await execute(action, source)) {
          notice.value = !opening && copy.value ? t.downloading : "";
          return;
        }
        if (opening) {
          input.value?.setSelectionRange(0, 0);
          selected.value = false;
        }
        notice.value = opening ? "" : t.saved;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") notice.value = "";
        else if (error === "invalid") notice.value = t.fileInvalid;
        else if (error === "large") notice.value = props.received ? t.receivedLarge : t.fileLarge;
        else if (error === "expired" || (error instanceof DOMException && error.name === "NotAllowedError")) notice.value = t.saveFailed;
        else if (error === "changed") notice.value = t.fileChanged;
        else notice.value = opening ? t.openFailed : t.saveFailed;
      } finally {
        input.value?.focus();
      }
    }
    onMounted(() => {
      if (props.received) void run("open");
    });
    function shortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.isComposing) return;
      const key = event.key.toLowerCase();
      if (key !== "s" && key !== "o") return;
      event.preventDefault();
      if (props.received && key === "o") return;
      void run(key === "o" ? "open" : event.shiftKey ? "as" : "save");
    }
    function update() {
      const el = input.value;
      selected.value = !!el && el.selectionEnd > el.selectionStart;
    }
    watch(() => host.hosting, () => { notice.value = ""; update(); });
    return () => {
      const quote = host.quote;
      return h("div", { class: "obs-editor", onKeydown: shortcut }, [
        h("style", styles),
        h("div", [
          !props.received && files.inputOnly && h("input", { ref: picker, type: "file", hidden: true,
            onChange() {
              const file = picker.value?.files?.[0];
              if (file) { picker.value!.value = ""; void run("open", file); }
            } }),
          !props.received && h("button", { disabled: busy.value, onClick: () => run("open") }, t.openFile),
          h("button", { disabled: busy.value, onClick: () => run("save") }, copy.value ? t.download : t.save),
          !files.copyOnly && h("button", { disabled: busy.value, onClick: () => run("as") }, t.saveAs),
          h("strong", { title: name.value }, name.value),
          h("small", { class: "obs-editor-format" }, format.value),
          h("span", { role: "status" }, notice.value || (dirty.value ? t.modified : "")),
          quote && h("button", {
            disabled: busy.value || !selected.value,
            onClick() {
              const el = input.value;
              if (!el) return;
              const text = el.value.slice(el.selectionStart, el.selectionEnd);
              notice.value = quote(text) ? t.inserted : t.rejected;
            },
          }, t.quote),
        ]),
        h("textarea", { ref: input, "aria-label": t.text, placeholder: t.textHint,
          value: text.value, readonly: busy.value, spellcheck: false,
          onSelect: update, onInput: () => { text.value = input.value!.value; notice.value = ""; update(); },
          onKeyup: update, onPointerup: update }),
      ]);
    };
  },
});

export default Editor;

/** 在隔离宿主中挂载一次。只消费宿主提供的文档接口，不接收路径和权限材料。 */
export function mountReceived(
  root: HTMLElement, files: ObserverTextFiles, setTabLabel: (title?: string) => void,
  reportDirty?: (dirty: boolean) => void,
) {
  const app = createApp(Editor, { host: { files, setTabLabel } as ObserverHost, received: true, reportDirty });
  const instance = app.mount(root) as unknown as { requestLeave: () => string };
  return Object.assign(() => app.unmount(), { requestLeave: () => instance.requestLeave() });
}
