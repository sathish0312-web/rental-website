import { getServerSession } from "next-auth";
import { redirect } from "@/i18n/navigation";
import { AdminWorkspace } from "@/components/admin-workspace";
import { authOptions } from "@/lib/auth";

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: "/admin/login?callbackUrl=%2Fadmin%2Fdashboard",
      locale,
    });
    return null;
  }
  if (session.user.role !== "ADMIN") {
    redirect({ href: "/", locale });
    return null;
  }

  return (
    <AdminWorkspace adminName={session.user.name ?? "Admin"}>
      {children}
    </AdminWorkspace>
  );
}
