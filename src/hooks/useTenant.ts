"use client";

import { useSession } from "next-auth/react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

type TenantInfo = {
  tenantId: string;
  tenantName: string;
  role: string | null;
};

/**
 * Resolves tenantId for the current route slug.
 * First checks JWT memberships, then falls back to API lookup for admins.
 */
export function useTenant() {
  const { data: session } = useSession();
  const params = useParams();
  const slug = (params?.slug as string) || "";
  const user = session?.user as any;

  const [tenantInfo, setTenantInfo] = useState<TenantInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    // Try JWT memberships first
    const membership = user.memberships?.find((m: any) => m.tenantSlug === slug);
    if (membership) {
      setTenantInfo({
        tenantId: membership.tenantId,
        tenantName: membership.tenantName,
        role: membership.role,
      });
      setLoading(false);
      return;
    }

    // For admins, fall back to API lookup
    if (user.isAdmin) {
      fetch(`/api/tenants/by-slug?slug=${encodeURIComponent(slug)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) {
            setTenantInfo({
              tenantId: data.id,
              tenantName: data.name,
              role: null, // admin has no specific role
            });
          }
        })
        .finally(() => setLoading(false));
      return;
    }

    setLoading(false);
  }, [user, slug]);

  return {
    tenantId: tenantInfo?.tenantId || null,
    tenantName: tenantInfo?.tenantName || slug,
    role: tenantInfo?.role,
    isAdmin: user?.isAdmin || false,
    isOwner: user?.isAdmin || tenantInfo?.role === "owner",
    loading,
    user,
    slug,
  };
}
