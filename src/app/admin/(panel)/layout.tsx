import Link from "next/link";
import { Suspense } from "react";
import { BackupStatus } from "@/components/admin/backup-status";
import { SkipOwnViews } from "@/components/admin/own-views";
import { AdminTabs } from "@/components/admin/tabs";
import { HapticTap } from "@/components/haptic-tap";
import { ArrowUpRight } from "@/components/icons";
import { logout } from "@/lib/admin/auth-actions";
import { contentTypeKeys, contentTypes } from "@/lib/admin/config";
import { backupStatus } from "@/lib/backup";
import { requireAdmin } from "@/lib/session";
import s from "@/components/admin/admin.module.css";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const tabs = [
    ...contentTypeKeys.map((key) => ({ href: `/admin/${key}`, label: contentTypes[key].label })),
    { href: "/admin/stats", label: "Stats" },
  ];
  return (
    <div className={s.shell}>
      <SkipOwnViews />
      <header className={s.bar}>
        <div className={`${s.page} ${s.barInner}`}>
          <span className={s.brand}>Admin</span>
          <div className={s.barActions}>
            <Suspense>
              <Backup />
            </Suspense>
            <Link href="/admin/trash" className={s.barLink}>
              Trash
            </Link>
            <Link href="/" className={s.barLink}>
              View site <ArrowUpRight />
            </Link>
            <form action={logout}>
              <button type="submit" className={s.barLink}>
                Sign out
                <HapticTap />
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className={s.page}>
        <Suspense fallback={<div className={s.tabsPlaceholder} />}>
          <AdminTabs tabs={tabs} />
        </Suspense>
        {children}
      </div>
    </div>
  );
}

async function Backup() {
  await requireAdmin();
  return <BackupStatus initial={await backupStatus()} />;
}
