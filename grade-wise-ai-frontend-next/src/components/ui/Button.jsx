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
  return (
    <Comp
      className={cn(buttonVariants({ variant }), className)}
      disabled={disabled || loading}
      {...props}
    >
      {children}
    </Comp>
  );
}
