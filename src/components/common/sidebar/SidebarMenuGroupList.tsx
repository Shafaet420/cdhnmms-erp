import React from 'react';
import { preloadPortalView } from '../../../utils/portalPreloader';
import { Language } from '../../../types';
import { SidebarMenuGroup, SidebarMenuItem } from './sidebarMainGroups';

interface SidebarMenuGroupListProps {
  filteredGroups: SidebarMenuGroup[];
  collapsed: boolean;
  currentLanguage: Language;
  brandColor: string;
  isItemActive: (item: SidebarMenuItem) => boolean;
  onItemClick: (item: SidebarMenuItem) => void;
}

export const SidebarMenuGroupList: React.FC<SidebarMenuGroupListProps> = ({
  filteredGroups,
  collapsed,
  currentLanguage,
  brandColor,
  isItemActive,
  onItemClick,
}) => {
  return (
    <div className="flex-1 overflow-y-auto px-2 py-2 space-y-3 custom-scrollbar">
      {filteredGroups.map((group) => {
        return (
          <div key={group.groupKey} className="space-y-1">
            {!collapsed && (
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-2.5 pt-2 pb-0.5 select-none">
                {currentLanguage === 'en' ? group.groupEn : group.groupBn}
              </div>
            )}

            {/* Direct Flat Menu Items - No Submenus or Nested Accordions */}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item);
                const label = currentLanguage === 'en' ? item.labelEn : item.labelBn;
                const targetViewKey = item.targetView || item.id;

                return (
                  <button
                    key={item.id}
                    onMouseEnter={() => void preloadPortalView(targetViewKey)}
                    onTouchStart={() => void preloadPortalView(targetViewKey)}
                    onClick={() => onItemClick(item)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all group cursor-pointer ${
                      active
                        ? 'text-white shadow-xs shadow-black/10'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                    style={active ? { backgroundColor: brandColor } : {}}
                    title={collapsed ? label : undefined}
                  >
                    <div className="flex items-center space-x-2.5 rtl:space-x-reverse min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-transform group-hover:scale-110 ${
                          active
                            ? 'text-white'
                            : 'text-slate-500 dark:text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400'
                        }`}
                      />
                      {!collapsed && <span className="truncate leading-relaxed">{label}</span>}
                    </div>

                    {!collapsed && item.badge !== null && item.badge !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                          item.badgeColor ||
                          (active
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400')
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
