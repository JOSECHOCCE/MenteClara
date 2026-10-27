import React, { type ReactNode } from "react";

type AuthSectionProps = {
  children: ReactNode;
  label: string;
};

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <main className="flex h-dvh w-full overflow-hidden bg-[#FAFAF7] text-[#172B2A] selection:bg-teal-100 selection:text-teal-900">
      {children}
    </main>
  );
}

export function AuthPanel({ children, label }: AuthSectionProps) {
  return (
    <section
      aria-label={label}
      className="z-10 flex h-full w-full flex-col justify-between overflow-y-auto border-r border-[#DCE4DF] bg-[#FAFAF7] px-10 py-8 lg:w-[32%] lg:min-w-[390px] lg:max-w-[480px] lg:shrink-0"
    >
      {children}
    </section>
  );
}

export function AuthHero({
  children,
  label,
  background = "bg-[#172B2A]",
}: AuthSectionProps & {
  background?: "bg-[#172B2A]" | "bg-[#134E4A]";
}) {
  return (
    <section
      aria-label={label}
      className={`relative hidden h-full min-w-0 flex-1 select-none overflow-hidden lg:block ${background}`}
    >
      {children}
    </section>
  );
}
