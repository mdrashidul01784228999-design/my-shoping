/** যেকোনো জায়গা থেকে (React ছাড়াও) টোস্ট বার্তা দেখানো: toast.success("..."), toast.error("...", "বিস্তারিত") */
export type ToastKind = "success" | "error" | "info";
export type ToastData = { kind: ToastKind; title: string; detail?: string; ms?: number };

const emit = (d: ToastData) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastData>("ms-toast", { detail: d }));
};

export const toast = {
  success: (title: string, detail?: string) => emit({ kind: "success", title, detail }),
  error: (title: string, detail?: string) => emit({ kind: "error", title, detail }),
  info: (title: string, detail?: string) => emit({ kind: "info", title, detail }),
};
