"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

// Repo has no next-themes / ThemeProvider; default to light to match the
// stock neutral shadcn theme. Swap `theme` to a context value if a theme
// provider is later added. Colors are driven by repo CSS vars (globals.css).
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      style={
        {
          "--normal-bg": "hsl(var(--popover))",
          "--normal-text": "hsl(var(--popover-foreground))",
          "--normal-border": "hsl(var(--border))",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
