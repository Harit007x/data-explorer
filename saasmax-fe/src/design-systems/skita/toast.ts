/**
 * Notifications, as this design system shows them: sonner.
 *
 * Shared code imports `toast` from `@ds/toast` rather than from a library,
 * because the toast's look and engine belong to the design system.
 * The API shared code may rely on is exactly what is used today:
 * `toast(message, options)`, `toast.success`, `toast.error`, `toast.info`.
 */
export { toast } from "sonner";
export { Toaster } from "./ui/sonner";
