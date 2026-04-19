import Link from "next/link";
import { auth } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  return (
    <div className="min-h-screen grid grid-cols-[240px_1fr]">
      <aside className="border-r bg-neutral-50 p-4 space-y-2">
        <div className="font-semibold mb-4">Social Agent</div>
        <nav className="flex flex-col gap-1 text-sm">
          <Link href="/admin" className="hover:underline">
            Overview
          </Link>
          <Link href="/admin/users" className="hover:underline">
            Users
          </Link>
          <Link href="/admin/posts" className="hover:underline">
            Posts
          </Link>
          <Link href="/admin/courses" className="hover:underline">
            Courses
          </Link>
          <Link href="/admin/leads" className="hover:underline">
            Leads
          </Link>
          <Link href="/admin/usage" className="hover:underline">
            Usage
          </Link>
          <Link href="/admin/settings" className="hover:underline">
            Settings
          </Link>
        </nav>
        <div className="pt-6 text-xs text-neutral-500">
          {session?.user?.email ?? "Signed out"}
        </div>
      </aside>
      <main className="p-6">{children}</main>
    </div>
  );
}
