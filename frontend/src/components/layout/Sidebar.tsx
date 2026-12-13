"use client";

import { LogOut, PanelLeftClose, PanelLeftOpen, Settings as SettingsIcon, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Avatar } from "@/components/ui/Avatar";
import { LogoMark } from "@/components/brand/LogoMark";
import { useAuth, canViewSettings } from "@/components/auth/AuthProvider";
import { mainNav, type NavItem } from "@/components/layout/navigation";
import { cn } from "@/lib/cn";
import { titleCase } from "@/lib/format";

export function visibleNav(user: ReturnType<typeof useAuth>["user"]): NavItem[] {
  if (!user) return [];
  return mainNav.filter((item) => {
    if (item.settings) return canViewSettings(user);
    if (!item.group) return true;
    const flags = user.permissions[item.group];
    return Boolean(flags?.view || flags?.view_all);
  });
}

function NavLink({
  item,
  active,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        active ? "bg-accent text-white" : "text-white/80 hover:bg-white/10 hover:text-white",
        collapsed && "justify-center px-0",
      )}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      {!collapsed && (
        <>
          <span className="truncate">{item.label}</span>
          {item.soon && (
            <span
              className={cn(
                "ml-auto rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                active ? "bg-white/20 text-white" : "bg-white/10 text-white/70",
              )}
            >
              Soon
            </span>
          )}
        </>
      )}
      {collapsed && item.soon && (
        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
      )}
    </Link>
  );
}

export function SidebarContent({
  collapsed,
  onNavigate,
  onToggleCollapse,
  onCloseMobile,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  onToggleCollapse?: () => void;
  onCloseMobile?: () => void;
}) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const navItems = visibleNav(user);

  return (
    <div className="flex h-full flex-col bg-primary text-white">
      <div className={cn("flex min-h-16 items-center gap-2.5 border-b border-white/10 px-4", collapsed && "justify-center px-2")}>
        <LogoMark className="h-9 w-9" variant="light" />
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-base font-bold leading-tight">Sunset ERP</p>
            <p className="truncate text-[11px] text-white/60">Sunset Group</p>
          </div>
        )}
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 py-3" aria-label="Main menu">
        {navItems.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`))}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        ))}
      </nav>

      <div className="border-t border-white/10 p-2">
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className={cn(
              "mb-1 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              collapsed && "justify-center px-0",
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
            {!collapsed && <span>Collapse menu</span>}
          </button>
        )}
        {!collapsed ? (
          <div className="rounded-lg bg-white/5 p-2.5">
            <div className="flex items-center gap-2.5">
              <Avatar name={user?.name} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
                <p className="truncate text-[11px] text-white/60">{user?.role_name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="mt-2 inline-flex min-h-9 w-full items-center gap-2 rounded-md px-2 text-xs font-medium text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void logout()}
            className="flex min-h-11 w-full items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
        {!collapsed && <p className="mt-2 px-2 text-[10px] uppercase tracking-wider text-white/40">Single company · v0.1</p>}
      </div>
    </div>
  );
}

export function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-ink/50" aria-hidden="true" onClick={onClose} />
      <div className="safe-bottom absolute inset-y-0 left-0 w-[290px] max-w-[85%] shadow-pop">
        <SidebarContent collapsed={false} onNavigate={onClose} onCloseMobile={onClose} />
      </div>
    </div>
  );
}

export function SettingsLink({ children }: { children?: ReactNode }) {
  return (
    <Link
      href="/settings"
      className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted hover:bg-neutralsoft hover:text-ink"
    >
      <SettingsIcon className="h-4 w-4" aria-hidden="true" />
      {children ?? titleCase("settings")}
    </Link>
  );
}
