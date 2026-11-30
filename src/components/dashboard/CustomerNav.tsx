"use client";

import { LayoutDashboard, CalendarRange, FileText, UserRound } from "lucide-react";
import { useEffect } from "react";
import { refreshMyBookings } from "../booking/BookingsList";
import type { ReactNode } from "react";
import { Shell } from "./Shell";
import { useT } from "../i18n/LanguageProvider";
import { useAuth } from "../auth/AuthProvider";

export function CustomerShell({ name, children }: { name?: string; children: ReactNode }) {
  const t = useT();
  const { user } = useAuth();
  const first = (name ?? user?.name ?? "").split(" ")[0];
  // Load the orders as soon as the dashboard opens, so Bookings and Invoices are ready before they're tapped.
  useEffect(() => { if (user?.uid) refreshMyBookings(user.uid).catch(() => {}); }, [user?.uid]);
  return (
    <Shell
      title={t("Hello, {name}", { name: first })}
      subtitle={t("Customer dashboard")}
      links={[
        { href: "/dashboard", label: t("Overview"), icon: <LayoutDashboard className="h-4 w-4" /> },
        { href: "/dashboard/bookings", label: t("Bookings"), icon: <CalendarRange className="h-4 w-4" /> },
        { href: "/dashboard/invoices", label: t("Invoices"), icon: <FileText className="h-4 w-4" /> },
        { href: "/dashboard/profile", label: t("Profile"), icon: <UserRound className="h-4 w-4" /> },
      ]}
    >
      {children}
    </Shell>
  );
}
