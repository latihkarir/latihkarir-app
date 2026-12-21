import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

export type ButtonVariant =
  | "primary"
  | "dark"
  | "secondary"
  | "ghost"
  | "soft"
  | "danger"
  | "glass";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-crimson text-white border border-transparent shadow-crimson hover:bg-crimson-bright active:scale-[0.98]",
  dark: "bg-obsidian text-cream border border-transparent hover:bg-obsidian-800 active:scale-[0.98]",
  secondary:
    "bg-surface text-ink border border-border hover:bg-canvas active:bg-mist active:scale-[0.98]",
  ghost:
    "bg-transparent text-ink-secondary border border-transparent hover:bg-canvas hover:text-ink",
  soft: "bg-crimson-soft text-crimson border border-crimson-border hover:bg-crimson-tint",
  danger: "bg-danger-soft text-danger border border-danger-border hover:bg-crimson-tint",
  glass:
    "bg-white/14 text-white border border-white/25 backdrop-blur-sm hover:bg-white/22 active:scale-[0.98]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-xs",
  md: "h-10 px-4.5 text-sm",
  lg: "h-11 px-5.5 text-sm",
};

export interface ButtonVariantsOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pill?: boolean;
  className?: string;
}

export function buttonVariants({
  variant = "primary",
  size = "md",
  pill = true,
  className,
}: ButtonVariantsOptions = {}): string {
  return cn(
    "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-spring cursor-pointer select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson disabled:pointer-events-none disabled:opacity-50",
    pill ? "rounded-full" : "rounded-[10px]",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pill?: boolean;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  pill = true,
  type = "button",
  disabled = false,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={buttonVariants({ variant, size, pill, className })}
      {...props}
    >
      {children}
    </button>
  );
}
