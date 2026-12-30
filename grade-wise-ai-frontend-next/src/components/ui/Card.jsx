import { cn } from "@/lib/cn.js";
import { card, cardGlow, cardHeader, cardInteractive } from "@/lib/ui.js";

function Card({ children, className = "", hover = false, glow = false, ...props }) {
  return (
    <div
      className={cn(
        "@container",
        card,
        hover && cardInteractive,
        glow && cardGlow,
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

function CardHeader({ children, className = "", ...props }) {
  return (
    <div className={cn(cardHeader, className)} {...props}>
      {children}
    </div>
  );
}

function CardTitle({ children, className = "", ...props }) {
  return (
    <h3
      className={cn("text-lg font-bold text-foreground text-balance leading-tight", className)}
      {...props}
    >
      {children}
    </h3>
  );
}

function CardDescription({ children, className = "", ...props }) {
  return (
    <p
      className={cn("text-sm text-muted-foreground text-pretty leading-relaxed", className)}
      {...props}
    >
      {children}
    </p>
  );
}

function CardContent({ children, className = "", ...props }) {
  return (
    <div className={cn("p-4 sm:p-6", className)} {...props}>
      {children}
    </div>
  );
}

function CardFooter({ children, className = "", ...props }) {
  return (
    <div
      className={cn("flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 border-t border-border/60", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };
