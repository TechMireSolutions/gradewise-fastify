import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/cn.js";
import { btn, focusRing } from "@/lib/ui.js";

export const buttonVariants = cva(focusRing, {
  variants: {
    variant: {
      primary: btn.primary,
      secondary: btn.secondary,
      google: btn.google,
      success: btn.success,
      danger: btn.danger,
    },
  },
  defaultVariants: {
    variant: "primary",
  },
});

export default function Button({
  variant = "primary",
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
      className={cn(buttonVariants({ variant }), className)}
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
