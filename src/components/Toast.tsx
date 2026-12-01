import { AlertIcon, CheckIcon } from "./Icons";

export interface ToastMsg {
  id: number;
  text: string;
  tone: "success" | "error";
}

/** Always-mounted polite status region; the toast pill renders inside it (Juno §13, Lumen §5). */
export function Toast({ toast }: { toast: ToastMsg | null }) {
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 sm:bottom-6">
      {toast && (
        <div
          key={toast.id}
          className={`glass-raised animate-toast-in inline-flex max-w-full items-center gap-2 rounded-pill px-4 py-2.5 text-body font-medium ${
            toast.tone === "error" ? "text-danger" : "text-ink"
          }`}
        >
          {toast.tone === "error" ? (
            <AlertIcon className="size-4 shrink-0" />
          ) : (
            <CheckIcon className="size-4 shrink-0 text-success" />
          )}
          {toast.text}
        </div>
      )}
    </div>
  );
}
