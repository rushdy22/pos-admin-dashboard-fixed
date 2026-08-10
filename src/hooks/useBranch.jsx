import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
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
  const [allBranches, setAllBranches] = useState([]);

  // Only a real admin can switch between branches.
  // Manager/Cashier are ALWAYS pinned to the branch saved on their profile.
  const isAdmin = profile?.role === 'admin';
  const locked = !isAdmin;
  const assignedBranchId = !isAdmin ? (profile?.branch_id || null) : null;

  const load = useCallback(async () => {
    const data = await listBranches({ onlyActive: true });

    // Non-admin users must never receive/use another branch in the UI.
    if (!isAdmin && assignedBranchId) {
      setAllBranches(data.filter((b) => b.id === assignedBranchId));
    } else {
      setAllBranches(data);
    }
  }, [isAdmin, assignedBranchId]);

  useEffect(() => {
    load();
  }, [load]);

  // For Manager/Cashier, derive the selected branch DIRECTLY from the profile.
  // This prevents stale localStorage/state from ever switching their branch.
  const selected = isAdmin
    ? (localStorage.getItem('pos-admin-dashboard-branch') || ALL_BRANCHES)
    : (assignedBranchId || ALL_BRANCHES);

  const branchId = isAdmin
    ? (selected === ALL_BRANCHES ? null : selected)
    : assignedBranchId;

  function setSelected(id) {
    if (!isAdmin) return;
    localStorage.setItem('pos-admin-dashboard-branch', id);
  }

  return (
    <BranchCtx.Provider
      value={{
        branchId,
        selected,
        branches: allBranches,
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
