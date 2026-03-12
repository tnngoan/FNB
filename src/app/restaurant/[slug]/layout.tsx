"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  ShoppingCart, BarChart3, Users, LogOut, Building2, ChefHat
} from "lucide-react";
import { useTenant } from "@/hooks/useTenant";

export default function RestaurantLayout({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const { slug, tenantName, role, isAdmin, user } = useTenant();

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-lg">Loading...</div>
      </div>
    );
  }

  const navItems = [
    { href: `/restaurant/${slug}/orders`, label: "Orders", icon: ShoppingCart, roles: ["owner", "manager", "staff"] },
    { href: `/restaurant/${slug}/reports`, label: "Reports", icon: BarChart3, roles: ["owner", "manager"] },
    { href: `/restaurant/${slug}/staff`, label: "Staff", icon: Users, roles: ["owner", "manager"] },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <ChefHat className="h-6 w-6 text-blue-600" />
            <h1 className="text-xl font-bold">{tenantName || slug}</h1>
            {role && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full capitalize">{role}</span>}
          </div>
          <div className="flex items-center gap-2">
            <nav className="flex items-center gap-1 mr-4">
              {navItems
                .filter((item) => isAdmin || (role && item.roles.includes(role)))
                .map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Button
                      key={item.href}
                      variant={isActive ? "default" : "ghost"}
                      size="sm"
                      onClick={() => router.push(item.href)}
                    >
                      <item.icon className="h-4 w-4 mr-1" />
                      {item.label}
                    </Button>
                  );
                })}
            </nav>
            {isAdmin && (
              <Button variant="outline" size="sm" onClick={() => router.push("/admin/dashboard")}>
                <Building2 className="h-4 w-4 mr-1" /> Admin
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => signOut({ callbackUrl: "/login" })}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>
    </div>
  );
}
