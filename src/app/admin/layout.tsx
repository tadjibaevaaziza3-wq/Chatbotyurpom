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
          <Link href="/admin/usage" className="hover:underline">
            Usage
          </Link>
          <Link href="/admin/settings" className="hover:underline">
            Settings
          </Link>
          <div className="mt-4 mb-1 text-xs uppercase text-neutral-400">CRM</div>
          <Link href="/admin/crm" className="hover:underline">
            Dashboard
          </Link>
          <Link href="/admin/crm/contacts" className="hover:underline">
            Contacts
          </Link>
          <Link href="/admin/crm/companies" className="hover:underline">
            Companies
          </Link>
          <Link href="/admin/crm/deals" className="hover:underline">
            Deals
          </Link>
          <Link href="/admin/crm/pipelines" className="hover:underline">
            Pipelines
          </Link>
          <Link href="/admin/crm/tasks" className="hover:underline">
            Tasks
          </Link>
          <Link href="/admin/crm/activities" className="hover:underline">
            Activities
          </Link>
          <Link href="/admin/crm/workspaces" className="hover:underline">
            Workspaces
          </Link>
          <Link href="/admin/crm/api-keys" className="hover:underline">
            API Keys
          </Link>
          <Link href="/admin/crm/api-docs" className="hover:underline">
            API Docs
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
