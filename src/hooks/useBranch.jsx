import React, { createContext, useEffect, useState, useCallback, useContext } from 'react';
import { listBranches } from '../queries/branches.js';

export const ALL_BRANCHES = '__all__';
const BranchCtx = createContext({
  branchId: null,
  branches: [],
  selected: ALL_BRANCHES,
  setSelected: () => {},
  locked: false
});

export function BranchProvider({ profile, children }) {
  const [branches, setBranches] = useState([]);

  // Only a global admin can switch between branches.
  // Any manager/cashier is permanently scoped to profile.branch_id.
  const isGlobalAdmin = profile?.role === 'admin';
  const locked = !isGlobalAdmin;
  const assignedBranchId = locked ? (profile?.branch_id || null) : null;

  const load = useCallback(async () => {
    if (!profile) {
      setBranches([]);
      return;
    }

    // IMPORTANT: never request the complete branch list for a non-admin.
    // Query the assigned branch by ID directly.
    if (locked) {
      if (!assignedBranchId) {
        setBranches([]);
        return;
      }
      const data = await listBranches({ onlyActive: true, branchId: assignedBranchId });
      setBranches(data);
      return;
    }

    const data = await listBranches({ onlyActive: true });
    setBranches(data);
  }, [profile, locked, assignedBranchId]);

  useEffect(() => {
    load();
  }, [load]);

  const selected = isGlobalAdmin
    ? (localStorage.getItem('pos-admin-dashboard-branch') || ALL_BRANCHES)
    : assignedBranchId;

  const branchId = isGlobalAdmin
    ? (selected === ALL_BRANCHES ? null : selected)
    : assignedBranchId;

  function setSelected(id) {
    // Non-admin users can never change their branch.
    if (locked) return;
    localStorage.setItem('pos-admin-dashboard-branch', id);
  }

  return (
    <BranchCtx.Provider
      value={{
        branchId,
        branches,
        selected,
        setSelected,
        reloadBranches: load,
        locked
      }}
    >
      {children}
    </BranchCtx.Provider>
  );
}

export function useBranch() {
  return useContext(BranchCtx);
}
