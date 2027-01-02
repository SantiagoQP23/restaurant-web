import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { UsersService } from "@/modules/users/services/users.service";
import { toDayStrings, type DateRange } from "@/shared/lib/date-range";
import { ReportsService } from "../services/reports.service";

const STALE = 30_000;

const useRestaurantId = () => useAuthStore((state) => state.restaurant?.id);

export const reportKeys = {
  all: ["reports"] as const,
};

export const useDashboardStats = (range: DateRange, userId?: string) => {
  const restaurantId = useRestaurantId();
  return useQuery({
    queryKey: [...reportKeys.all, "dashboard", restaurantId, range, userId],
    queryFn: () => ReportsService.getDashboardStats({ ...range, userId }),
    enabled: !!restaurantId,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
};

export const useDailyReport = (range: DateRange, enabled = true) => {
  const restaurantId = useRestaurantId();
  const days = toDayStrings(range);
  return useQuery({
    queryKey: [...reportKeys.all, "daily", restaurantId, days],
    queryFn: () => ReportsService.getDailyReport(days),
    enabled: !!restaurantId && enabled,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
};

export const useBestSellingProducts = (
  range: DateRange,
  userId?: string,
  limit = 5,
  page = 0,
) => {
  const restaurantId = useRestaurantId();
  return useQuery({
    queryKey: [
      ...reportKeys.all,
      "bestProducts",
      restaurantId,
      range,
      userId,
      limit,
      page,
    ],
    queryFn: () =>
      ReportsService.getBestSellingProducts({
        ...range,
        userId,
        limit,
        offset: page * limit,
      }),
    enabled: !!restaurantId,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
};

export const useBestSellingCategories = (
  range: DateRange,
  userId?: string,
  limit = 5,
  page = 0,
) => {
  const restaurantId = useRestaurantId();
  return useQuery({
    queryKey: [
      ...reportKeys.all,
      "bestCategories",
      restaurantId,
      range,
      userId,
      limit,
      page,
    ],
    queryFn: () =>
      ReportsService.getBestSellingCategories({
        ...range,
        userId,
        limit,
        offset: page * limit,
      }),
    enabled: !!restaurantId,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
};

export const useSalesByProductionArea = (
  range: DateRange,
  userId?: string,
  enabled = true,
) => {
  const restaurantId = useRestaurantId();
  return useQuery({
    queryKey: [...reportKeys.all, "areas", restaurantId, range, userId],
    queryFn: () => ReportsService.getSalesByProductionArea({ ...range, userId }),
    enabled: !!restaurantId && enabled,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
};

export const usePaymentMethodReport = (range: DateRange) => {
  const restaurantId = useRestaurantId();
  const days = toDayStrings(range);
  return useQuery({
    queryKey: [...reportKeys.all, "paymentMethods", restaurantId, days],
    queryFn: () => ReportsService.getPaymentMethodReport(days),
    enabled: !!restaurantId,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
};

export const BILLS_PAGE_SIZE = 20;

export const useBillsList = (
  range: DateRange,
  filters: { ownerId?: string; status?: "paid" | "unpaid" | "all" },
  page: number,
) => {
  const restaurantId = useRestaurantId();
  const days = toDayStrings(range);
  return useQuery({
    queryKey: [
      ...reportKeys.all,
      "bills",
      restaurantId,
      days,
      filters,
      page,
    ],
    queryFn: () =>
      ReportsService.getBills({
        ...days,
        ...filters,
        limit: BILLS_PAGE_SIZE,
        offset: page * BILLS_PAGE_SIZE,
      }),
    enabled: !!restaurantId,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
};

/** Active staff of the restaurant, for "filter by person" pickers. */
export const useStaff = () => {
  const restaurantId = useRestaurantId();
  return useQuery({
    queryKey: ["users", "staff", restaurantId],
    queryFn: async () => {
      const { users } = await UsersService.getAll({ offset: 0, limit: 200 });
      return users
        .filter((user) => user.isActive)
        .map((user) => ({
          id: user.id,
          fullName:
            `${user.person?.firstName ?? ""} ${user.person?.lastName ?? ""}`.trim() ||
            user.username,
        }))
        .sort((a, b) => a.fullName.localeCompare(b.fullName));
    },
    enabled: !!restaurantId,
    staleTime: 5 * 60_000,
  });
};
