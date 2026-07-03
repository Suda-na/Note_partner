import { labelsApi } from "api/labelsApi";
import { UpdateLabelType } from "labeltypes";
import { MenuItemType } from "sidebartypes";
import { menuList } from "utility/miscsUtils";

export type UseTransformedMenuListResult = {
  menuList: MenuItemType[];
  userLabels: UpdateLabelType[] | undefined;
  isLabelsLoading: boolean;
};

const useTransformedMenuList = (): UseTransformedMenuListResult => {
  const {
    data: userLabels,
    isLoading: isLabelsLoading,
  } = labelsApi.endpoints.getAllLabels.useQueryState(undefined);

  return {
    menuList,
    userLabels,
    isLabelsLoading,
  };
};

export default useTransformedMenuList;
