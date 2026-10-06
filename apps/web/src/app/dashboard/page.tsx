"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getUserPrimaryRole } from "@campusmente/contracts";
import { useAuth } from "@/lib/auth-context";

export default function DashboardIndexPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.push("/login");
      } else {
        const role = getUserPrimaryRole(user);
        if (role === "ADMIN") {
          router.push("/dashboard/admin");
        } else if (role === "PSYCHOLOGIST") {
          router.push("/dashboard/psychologist");
        } else {
          router.push("/dashboard/student");
        }
      }
    }
  }, [user, isLoading, router]);

  return (
    <div
      className="flex-1 flex flex-col items-center justify-center p-8"
      role="status"
      aria-live="polite"
    >
      <span
        className="animate-spin inline-block w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full mb-3"
        aria-hidden="true"
      />
      <p className="text-sm font-medium text-slate-600">
        Redirigiendo a tu espacio institucional...
      </p>
    </div>
  );
}
