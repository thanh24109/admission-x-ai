"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Home,
  BotMessageSquare,
  Database,
  BookOpen,
  Users,
  Headphones,
  FlaskConical,
  BarChart3,
  Sliders,
  History,
  Check,
  RotateCcw,
  Save,
  Pencil,
  LucideIcon,
} from "lucide-react";
import {
  PermissionGroup,
  PermissionAction,
  RolePermissionsState,
} from "@/types/permission";
import { PERMISSION_GROUPS } from "@/data/roleMockData";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

interface PermissionMatrixProps {
  roleCode: string;
  roleName: string;
  isSystemRole?: boolean;
  initialPermissions: RolePermissionsState;
  onSave: (updatedPermissions: RolePermissionsState) => Promise<void>;
}

const groupIconMap: Record<string, LucideIcon> = {
  Home,
  BotMessageSquare,
  Database,
  BookOpen,
  Users,
  Headphones,
  FlaskConical,
  BarChart3,
  Sliders,
  History,
};

export function PermissionMatrix({
  roleCode,
  roleName,
  isSystemRole = false,
  initialPermissions,
  onSave,
}: PermissionMatrixProps) {
  const [searchQuery, setSearchQuery] = useState("");
  // By default, group "users" is expanded matching the reference screenshot!
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    users: true,
    rag: false,
    cms: false,
    rag_eval: false,
    ai_config: false,
  });

  const [isEditing, setIsEditing] = useState(false);
  const [currentPermissions, setCurrentPermissions] =
    useState<RolePermissionsState>(initialPermissions);
  const [isSaving, setIsSaving] = useState(false);

  // Sync state if role or initialPermissions change
  React.useEffect(() => {
    setCurrentPermissions(initialPermissions);
    setIsEditing(false);
  }, [roleCode, initialPermissions]);

  // Check if permissions have been modified
  const isDirty = useMemo(() => {
    const allKeys = Array.from(
      new Set([
        ...Object.keys(initialPermissions),
        ...Object.keys(currentPermissions),
      ])
    );
    return allKeys.some(
      (key) => !!initialPermissions[key] !== !!currentPermissions[key]
    );
  }, [initialPermissions, currentPermissions]);

  // Expand / collapse all groups
  const handleExpandAll = () => {
    const next: Record<string, boolean> = {};
    PERMISSION_GROUPS.forEach((g) => {
      if (g.children && g.children.length > 0) {
        next[g.id] = true;
      }
    });
    setExpandedGroups(next);
  };

  const handleCollapseAll = () => {
    setExpandedGroups({});
  };

  const toggleGroupExpand = (groupId: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  // Helper to check if a specific action key is granted
  const isGranted = (id: string, action: PermissionAction): boolean => {
    return !!currentPermissions[`${id}:${action}`];
  };

  // Determine parent group action state (checked, unchecked, or indeterminate)
  const getGroupActionState = (
    group: PermissionGroup,
    action: PermissionAction
  ): { checked: boolean; indeterminate: boolean } => {
    if (!group.children || group.children.length === 0) {
      return {
        checked: isGranted(group.id, action),
        indeterminate: false,
      };
    }

    const childStatuses = group.children.map((c) => isGranted(c.id, action));
    const allTrue = childStatuses.every(Boolean);
    const anyTrue = childStatuses.some(Boolean);

    if (allTrue) {
      return { checked: true, indeterminate: false };
    }
    if (anyTrue) {
      return { checked: false, indeterminate: true };
    }
    return {
      checked: isGranted(group.id, action),
      indeterminate: false,
    };
  };

  // Toggle permission for a single capability or group
  const handleToggle = (id: string, action: PermissionAction) => {
    if (!isEditing) return;

    setCurrentPermissions((prev) => {
      const key = `${id}:${action}`;
      const nextVal = !prev[key];
      const updated = { ...prev, [key]: nextVal };

      // If this is a group with children, cascade the value to all children
      const group = PERMISSION_GROUPS.find((g) => g.id === id);
      if (group?.children) {
        group.children.forEach((child) => {
          updated[`${child.id}:${action}`] = nextVal;
        });
      }

      return updated;
    });
  };

  // Toggle an entire row for a child capability (all 4 actions)
  const handleToggleChildRow = (childId: string) => {
    if (!isEditing) return;

    setCurrentPermissions((prev) => {
      const actions: PermissionAction[] = ["view", "create", "edit", "delete"];
      const allChecked = actions.every((a) => prev[`${childId}:${a}`]);
      const nextVal = !allChecked;

      const updated = { ...prev };
      actions.forEach((a) => {
        updated[`${childId}:${a}`] = nextVal;
      });
      return updated;
    });
  };

  // Toggle entire column across all groups (e.g. toggle all 'view')
  const handleToggleColumn = (action: PermissionAction) => {
    if (!isEditing) return;

    const allChecked = PERMISSION_GROUPS.every((g) => {
      const state = getGroupActionState(g, action);
      return state.checked;
    });
    const nextVal = !allChecked;

    setCurrentPermissions((prev) => {
      const updated = { ...prev };
      PERMISSION_GROUPS.forEach((group) => {
        updated[`${group.id}:${action}`] = nextVal;
        group.children?.forEach((child) => {
          updated[`${child.id}:${action}`] = nextVal;
        });
      });
      return updated;
    });
  };

  // Filter groups according to search
  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) return PERMISSION_GROUPS;

    const q = searchQuery.toLowerCase();
    return PERMISSION_GROUPS.filter((group) => {
      const groupMatches =
        group.name.toLowerCase().includes(q) ||
        group.code.toLowerCase().includes(q);
      const childMatches = group.children?.some(
        (c) =>
          c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
      );
      return groupMatches || childMatches;
    });
  }, [searchQuery]);

  // Handle Save
  const handleSaveClick = async () => {
    try {
      setIsSaving(true);
      await onSave(currentPermissions);
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Cancel
  const handleCancelClick = () => {
    setCurrentPermissions(initialPermissions);
    setIsEditing(false);
  };

  return (
    <div className="space-y-3 pt-3">
      {/* Sub-Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm kiếm chức năng..."
            className="pl-9 h-8 text-xs bg-slate-50/70 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 rounded-lg focus-visible:ring-1 focus-visible:ring-primary"
          />
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleExpandAll}
            className="h-8 px-2.5 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 gap-1 rounded-lg"
          >
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            <span>Mở rộng tất cả</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleCollapseAll}
            className="h-8 px-2.5 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 gap-1 rounded-lg"
          >
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            <span>Thu gọn tất cả</span>
          </Button>

          {!isEditing ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
              className="h-8 px-3 text-xs gap-1.5 font-medium border-blue-200 text-blue-600 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-400 dark:hover:bg-blue-950/50 rounded-lg"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Chỉnh sửa quyền</span>
            </Button>
          ) : (
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCancelClick}
                disabled={isSaving}
                className="h-8 px-3 text-xs text-slate-600 dark:text-slate-300 rounded-lg"
              >
                <RotateCcw className="w-3 h-3 mr-1" />
                <span>Hủy</span>
              </Button>
              <Button
                size="sm"
                onClick={handleSaveClick}
                disabled={isSaving || !isDirty}
                className="h-8 px-3 text-xs bg-[#0866D9] hover:bg-[#0756b8] text-white gap-1 rounded-lg shadow-xs"
              >
                {isSaving ? (
                  <span>Đang lưu...</span>
                ) : (
                  <>
                    <Save className="w-3 h-3" />
                    <span>Lưu thay đổi</span>
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Editing Mode notification alert if enabled */}
      {isEditing && (
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/60 text-xs text-blue-700 dark:text-blue-300">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <span>
              Đang trong chế độ chỉnh sửa quyền cho vai trò{" "}
              <strong>{roleName}</strong>. Hãy nhấn &quot;Lưu thay đổi&quot; để áp dụng.
            </span>
          </div>
          {isDirty && (
            <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
              Có thay đổi chưa lưu
            </span>
          )}
        </div>
      )}

      {/* Permission Matrix Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200/90 dark:border-slate-800">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 font-medium">
              <th className="py-2.5 px-3 min-w-[220px]">Chức năng / Quyền</th>
              <th className="py-2.5 px-2 text-center w-16">
                <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                  <Checkbox
                    checked={PERMISSION_GROUPS.every(
                      (g) => getGroupActionState(g, "view").checked
                    )}
                    indeterminate={
                      PERMISSION_GROUPS.some(
                        (g) =>
                          getGroupActionState(g, "view").checked ||
                          getGroupActionState(g, "view").indeterminate
                      ) &&
                      !PERMISSION_GROUPS.every(
                        (g) => getGroupActionState(g, "view").checked
                      )
                    }
                    disabled={!isEditing}
                    onChange={() => handleToggleColumn("view")}
                  />
                  <span>Xem</span>
                </label>
              </th>
              <th className="py-2.5 px-2 text-center w-16">
                <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                  <Checkbox
                    checked={PERMISSION_GROUPS.every(
                      (g) => getGroupActionState(g, "create").checked
                    )}
                    indeterminate={
                      PERMISSION_GROUPS.some(
                        (g) =>
                          getGroupActionState(g, "create").checked ||
                          getGroupActionState(g, "create").indeterminate
                      ) &&
                      !PERMISSION_GROUPS.every(
                        (g) => getGroupActionState(g, "create").checked
                      )
                    }
                    disabled={!isEditing}
                    onChange={() => handleToggleColumn("create")}
                  />
                  <span>Tạo</span>
                </label>
              </th>
              <th className="py-2.5 px-2 text-center w-16">
                <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                  <Checkbox
                    checked={PERMISSION_GROUPS.every(
                      (g) => getGroupActionState(g, "edit").checked
                    )}
                    indeterminate={
                      PERMISSION_GROUPS.some(
                        (g) =>
                          getGroupActionState(g, "edit").checked ||
                          getGroupActionState(g, "edit").indeterminate
                      ) &&
                      !PERMISSION_GROUPS.every(
                        (g) => getGroupActionState(g, "edit").checked
                      )
                    }
                    disabled={!isEditing}
                    onChange={() => handleToggleColumn("edit")}
                  />
                  <span>Sửa</span>
                </label>
              </th>
              <th className="py-2.5 px-2 text-center w-16">
                <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                  <Checkbox
                    checked={PERMISSION_GROUPS.every(
                      (g) => getGroupActionState(g, "delete").checked
                    )}
                    indeterminate={
                      PERMISSION_GROUPS.some(
                        (g) =>
                          getGroupActionState(g, "delete").checked ||
                          getGroupActionState(g, "delete").indeterminate
                      ) &&
                      !PERMISSION_GROUPS.every(
                        (g) => getGroupActionState(g, "delete").checked
                      )
                    }
                    disabled={!isEditing}
                    onChange={() => handleToggleColumn("delete")}
                  />
                  <span>Xóa</span>
                </label>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {filteredGroups.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-12 text-center text-slate-400 dark:text-slate-500"
                >
                  Không tìm thấy chức năng phù hợp
                </td>
              </tr>
            ) : (
              filteredGroups.map((group) => {
                const isExpanded = !!expandedGroups[group.id];
                const hasChildren =
                  group.children && group.children.length > 0;
                const IconComp = groupIconMap[group.iconName] || Home;

                // Action states for the parent
                const viewState = getGroupActionState(group, "view");
                const createState = getGroupActionState(group, "create");
                const editState = getGroupActionState(group, "edit");
                const deleteState = getGroupActionState(group, "delete");

                return (
                  <React.Fragment key={group.id}>
                    {/* Parent Group Row */}
                    <tr
                      className={cn(
                        "group transition-colors",
                        isExpanded
                          ? "bg-slate-50/50 dark:bg-slate-900/40"
                          : "hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                      )}
                    >
                      {/* Group Name & Chevron */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          {hasChildren ? (
                            <button
                              onClick={() => toggleGroupExpand(group.id)}
                              className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors rounded"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                          ) : (
                            <span className="w-4 h-4 inline-block text-slate-300 dark:text-slate-700 text-center">
                              ›
                            </span>
                          )}

                          <IconComp className="w-4 h-4 text-slate-500 dark:text-slate-400 stroke-[1.8]" />

                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {group.name}
                          </span>
                        </div>
                      </td>

                      {/* View */}
                      <td className="py-2.5 px-2 text-center">
                        <Checkbox
                          checked={viewState.checked}
                          indeterminate={viewState.indeterminate}
                          disabled={!isEditing}
                          onChange={() => handleToggle(group.id, "view")}
                        />
                      </td>

                      {/* Create */}
                      <td className="py-2.5 px-2 text-center">
                        <Checkbox
                          checked={createState.checked}
                          indeterminate={createState.indeterminate}
                          disabled={!isEditing}
                          onChange={() => handleToggle(group.id, "create")}
                        />
                      </td>

                      {/* Edit */}
                      <td className="py-2.5 px-2 text-center">
                        <Checkbox
                          checked={editState.checked}
                          indeterminate={editState.indeterminate}
                          disabled={!isEditing}
                          onChange={() => handleToggle(group.id, "edit")}
                        />
                      </td>

                      {/* Delete */}
                      <td className="py-2.5 px-2 text-center">
                        <Checkbox
                          checked={deleteState.checked}
                          indeterminate={deleteState.indeterminate}
                          disabled={!isEditing}
                          onChange={() => handleToggle(group.id, "delete")}
                        />
                      </td>
                    </tr>

                    {/* Child Rows when expanded */}
                    {hasChildren &&
                      isExpanded &&
                      group.children?.map((child) => {
                        const childView = isGranted(child.id, "view");
                        const childCreate = isGranted(child.id, "create");
                        const childEdit = isGranted(child.id, "edit");
                        const childDelete = isGranted(child.id, "delete");
                        const allChildActions =
                          childView && childCreate && childEdit && childDelete;

                        return (
                          <tr
                            key={child.id}
                            className="bg-slate-50/30 dark:bg-slate-950/20 hover:bg-slate-50/80 dark:hover:bg-slate-900/60 transition-colors"
                          >
                            {/* Child Title with selector checkbox */}
                            <td className="py-2 px-3 pl-8">
                              <div className="flex items-center gap-2">
                                <Checkbox
                                  checked={allChildActions}
                                  indeterminate={
                                    (childView ||
                                      childCreate ||
                                      childEdit ||
                                      childDelete) &&
                                    !allChildActions
                                  }
                                  disabled={!isEditing}
                                  onChange={() => handleToggleChildRow(child.id)}
                                />
                                <span className="text-slate-600 dark:text-slate-300">
                                  {child.name}
                                </span>
                              </div>
                            </td>

                            {/* View */}
                            <td className="py-2 px-2 text-center">
                              <Checkbox
                                checked={childView}
                                disabled={!isEditing}
                                onChange={() => handleToggle(child.id, "view")}
                              />
                            </td>

                            {/* Create */}
                            <td className="py-2 px-2 text-center">
                              <Checkbox
                                checked={childCreate}
                                disabled={!isEditing}
                                onChange={() => handleToggle(child.id, "create")}
                              />
                            </td>

                            {/* Edit */}
                            <td className="py-2 px-2 text-center">
                              <Checkbox
                                checked={childEdit}
                                disabled={!isEditing}
                                onChange={() => handleToggle(child.id, "edit")}
                              />
                            </td>

                            {/* Delete */}
                            <td className="py-2 px-2 text-center">
                              <Checkbox
                                checked={childDelete}
                                disabled={!isEditing}
                                onChange={() => handleToggle(child.id, "delete")}
                              />
                            </td>
                          </tr>
                        );
                      })}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
