import { Route } from "#/routes/ui-new.tsx";

export type NewUiSearch = {
  branch?: number;
};

const DEFAULT_BRANCH_ID = 1;

export function useNewUiBranch() {
  const { branch } = Route.useSearch();
  const navigate = Route.useNavigate();

  const activeBranchId = branch ?? DEFAULT_BRANCH_ID;

  const setActiveBranchId = (id: number) => {
    navigate({
      search: { branch: id },
    });
  };

  return {
    activeBranchId,
    setActiveBranchId,
    hasExplicitBranchParam: branch !== undefined,
  };
}
