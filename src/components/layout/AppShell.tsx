import React, { useState } from 'react';
import {
  Bell,
  FileCheck2,
  KeyRound,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import { ROLE_DEFINITIONS } from '../../config/roles';
import { useDmrs } from '../../context/DmrsContext';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const {
    currentUser,
    activeMenu,
    setActiveMenu,
    selectedManuscriptId,
    manuscripts,
    unreadCount,
    rbacNotice,
    clearRbacNotice,
    logout,
  } = useDmrs();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!currentUser) return null;

  const roleDef = ROLE_DEFINITIONS[currentUser.role];
  const selectedMs = selectedManuscriptId
    ? manuscripts.find((m) => m.id === selectedManuscriptId)
    : null;

  const handleNavClick = (menu: string) => {
    setActiveMenu(menu);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100">
      {/* Brand Wordmark */}
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <FileCheck2 className="w-4 h-4" />
          </div>
          <span className="font-display text-base font-semibold tracking-tight text-white truncate">
            DMRS Registry
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Role Identity Summary */}
      <div className="px-5 py-3.5 border-b border-slate-800">
        <div className="text-xs text-slate-400">Authorized Role</div>
        <div className="text-sm font-semibold text-white mt-0.5 truncate">{roleDef.label}</div>
        <div className="text-xs text-slate-400 truncate mt-0.5">{roleDef.departmentScope}</div>
      </div>

      {/* Role-Specific Navigation Menus */}
      <nav aria-label="Role navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400">
          {roleDef.shortLabel} Workspace
        </div>
        {roleDef.menus.map((menu) => {
          const isActive = activeMenu === menu && !selectedManuscriptId;
          const isNotifications = menu === 'Notifications';
          return (
            <button
              key={menu}
              type="button"
              onClick={() => handleNavClick(menu)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors text-left ${
                isActive
                  ? 'bg-blue-700 text-white font-medium'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="truncate">{menu}</span>
              {isNotifications && unreadCount > 0 && (
                <span className="font-mono text-xs tabular-nums text-amber-300 shrink-0">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}

        {/* Common Institutional Menus */}
        <div className="pt-4 mt-4 border-t border-slate-800 space-y-0.5">
          <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400">
            Account & Utilities
          </div>
          <button
            type="button"
            onClick={() => handleNavClick('Search')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left ${
              activeMenu === 'Search' && !selectedManuscriptId
                ? 'bg-blue-700 text-white font-medium'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Search className="w-4 h-4 shrink-0" />
            <span className="truncate">Search & Reports</span>
          </button>
          {!roleDef.menus.includes('Notifications') && (
            <button
              type="button"
              onClick={() => handleNavClick('Notifications')}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors text-left ${
                activeMenu === 'Notifications' && !selectedManuscriptId
                  ? 'bg-blue-700 text-white font-medium'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Bell className="w-4 h-4 shrink-0" />
                <span>Notifications</span>
              </span>
              {unreadCount > 0 && (
                <span className="font-mono text-xs tabular-nums text-amber-300 shrink-0">
                  {unreadCount}
                </span>
              )}
            </button>
          )}
          {!roleDef.menus.includes('Profile') && (
            <button
              type="button"
              onClick={() => handleNavClick('Profile')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left ${
                activeMenu === 'Profile' && !selectedManuscriptId
                  ? 'bg-blue-700 text-white font-medium'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              <span className="truncate">Profile</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handleNavClick('Change Password')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left ${
              activeMenu === 'Change Password' && !selectedManuscriptId
                ? 'bg-blue-700 text-white font-medium'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            <span className="truncate">Change Password</span>
          </button>
        </div>
      </nav>

      {/* Bottom Sign Out */}
      <div className="p-3 border-t border-slate-800">
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:block w-[260px] shrink-0 border-r border-slate-200 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[270px] max-w-[85vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on Left, User Info & 1 Primary Action on Right */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm text-slate-600 min-w-0"
            >
              <span className="font-medium text-slate-900 whitespace-nowrap shrink-0">DMRS</span>
              <span aria-hidden="true" className="text-slate-300">/</span>
              <span className="whitespace-nowrap truncate">{roleDef.label}</span>
              <span aria-hidden="true" className="text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {selectedMs ? selectedMs.referenceNumber : activeMenu}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden sm:block text-right text-xs">
              <div className="font-semibold text-slate-900 whitespace-nowrap">
                {currentUser.name}
              </div>
              <div className="text-slate-500 whitespace-nowrap">
                @{currentUser.username} · {roleDef.shortLabel}
              </div>
            </div>

            {currentUser.role === 'AUTHOR' ? (
              <button
                type="button"
                onClick={() => handleNavClick('New Manuscript')}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Manuscript</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={logout}
                className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Switch Role / Logout
              </button>
            )}
          </div>
        </header>

        {/* RBAC Access Denied Banner */}
        {rbacNotice && (
          <div className="mx-6 mt-5 p-4 rounded-lg border border-red-200 bg-red-50 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 text-sm text-red-900">
              <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Role-Based Access Control Alert</div>
                <p className="text-red-800 mt-0.5">{rbacNotice}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearRbacNotice}
              className="text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Viewport Container */}
        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
