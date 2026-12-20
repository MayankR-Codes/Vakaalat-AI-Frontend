import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const buttonVariants = cva(
  "btn inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:pointer-events-none disabled:opacity-55 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "primary",
        outline: "outline-btn",
        ghost: "ghost",
        link: "text-btn",
      },
      size: { default: "regular", sm: "compact", icon: "icon-btn" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
export function Button({
  variant,
  size,
  className,
  asChild = false,
  type,
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Tag = asChild ? Slot : "button";
  return (
    <Tag
      data-slot="button"
      type={asChild ? undefined : (type ?? "button")}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
