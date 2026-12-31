import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/cn.js";
import { btn, btnLg, btnSm, focusRing } from "@/lib/ui.js";

const SIZES = { sm: btnSm, md: btn, lg: btnLg };

/** Set `size` ("sm", "md" or "lg") instead of adding padding or text size in `className`. */
export default function Button({
  variant = "primary",
  size = "md",
  className = "",
  as: Component = "button",
  asChild = false,
  loading = false,
  disabled = false,
  children,
  ...props
}) {
  const Comp = asChild ? Slot : Component;
  // asChild hands rendering to a single child, so the spinner is only added for plain buttons.
  const showSpinner = loading && !asChild;
  return (
    <Comp
      className={cn(SIZES[size][variant], focusRing, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {showSpinner && (
        <span
          className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </Comp>
  );
}
