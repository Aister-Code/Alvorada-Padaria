import { cva } from "class-variance-authority";

export const contextualControlClassName =
  "bg-[#e8eddf] text-[#414829] shadow-none hover:bg-[#e2e8d5] active:brightness-95 dark:bg-[var(--control-contextual)] dark:text-[var(--control-contextual-foreground)] dark:hover:bg-[var(--catalog-control-border)]";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 dark:disabled:bg-[var(--catalog-control-surface)] dark:disabled:text-muted-foreground dark:disabled:opacity-100",
        destructive:
          "bg-destructive text-white shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/60",
        outline:
          "border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80",
        contextual: contextualControlClassName,
        contextualSelected:
          "bg-[#505735] text-[#fffaf4] font-semibold shadow-none hover:bg-[#454d2c] hover:text-[#fffaf4] active:brightness-95 dark:bg-[#667849] dark:text-[#fffaf4] dark:hover:bg-[#5d6d42]",
        orderPrimary:
          "min-h-11 rounded-lg bg-[#a33820] text-[#fffaf4] shadow-none hover:bg-[#a33820]/90 disabled:bg-[#f7d7cc] disabled:text-[#79473c] disabled:opacity-100 dark:bg-[#ffb395] dark:text-[#2b170f] dark:hover:bg-[#ffb395]/90 dark:disabled:bg-[#573d33] dark:disabled:text-[#e7b3a5]",
        orderSecondary:
          "min-h-11 rounded-lg bg-[#e9edde] text-[#26281f] shadow-none hover:bg-[#e9edde]/90 dark:bg-[#414831] dark:text-[#f6f3e9] dark:hover:bg-[#414831]/90",
        orderOutline:
          "min-h-11 rounded-lg border border-[#d7d8cd] bg-transparent text-inherit shadow-none hover:bg-[#e9edde] dark:border-[#555a4a] dark:hover:bg-[#414831]",
        contextualInset:
          "relative isolate bg-transparent text-[#414829] shadow-none before:pointer-events-none before:absolute before:inset-1 before:-z-10 before:rounded-xl before:bg-[#e8eddf] before:content-[''] hover:before:bg-[#e2e8d5] active:brightness-95 dark:text-[var(--control-contextual-foreground)] dark:before:bg-[var(--control-contextual)] dark:hover:before:bg-[var(--catalog-control-border)]",
        ghost:
          "hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);
