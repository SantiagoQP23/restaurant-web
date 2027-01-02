import restaurantApi from "@/app/api/restaurant-api";
import type { PaymentMethodCategory } from "@/shared/models/payment-method.model";

// Response shapes copied from the app (core/orders/dto, core/transactions/dto).

export interface DashboardStats {
  startDate: string;
  endDate: string;
  ordersQuantity: number;
  salesQuantity: number;
  totalSales: number;
  totalAmount: number;
  totalIncome: number;
  /** Orders only, without direct sales. */
  ordersAmount?: number;
  averageOrderAmount?: number;
}

export interface WaiterStats {
  userId: string;
  username: string;
  fullName: string;
  roleName: string;
  totalOrders: number;
  totalAmount: number;
  totalIncome: number;
  totalBills: number;
  averageOrderAmount?: number;
}

export interface DailyReport {
  summary: {
    date: string;
    totalIncome: number;
    totalOrders: number;
    totalBills: number;
    totalWaiters: number;
    totalAmount: number;
    averageOrderAmount?: number;
  };
  waiterStats: WaiterStats[];
}

export interface BestSellingProduct {
  productId: string;
  productName: string;
  productPrice: number;
  categoryName: string;
  productOptionId: number | null;
  productOptionName: string | null;
  totalSold: number;
}

export interface BestSellingCategory {
  categoryId: string;
  categoryName: string;
  totalSold: number | string;
  totalAmountSold: number;
}

export interface ProductionAreaSales {
  productionAreaId: number | null;
  productionAreaName: string | null;
  totalSold: number;
  totalAmountSold: number;
}

export interface PaymentMethodReportItem {
  paymentMethodId: number;
  paymentMethodName: string;
  paymentMethodType: PaymentMethodCategory | string;
  totalIncome: number;
  totalExpense: number;
  net: number;
  totalGross?: number;
  totalCommission?: number;
  transactionCount: number;
  percentageOfIncome: number;
  percentageOfExpense: number;
  incomeByAccount: { accountId: number; accountName: string; totalIncome: number }[];
}

export interface AccountReportItem {
  accountId: number;
  accountName: string;
  totalIncome: number;
  /** Income still waiting for a proof or an approval. */
  pendingCount: number;
}

export interface PaymentMethodReport {
  report: PaymentMethodReportItem[];
  accounts?: AccountReportItem[];
  summary: {
    totalIncome: number;
    totalExpense: number;
    net: number;
    totalGross?: number;
    totalCommission?: number;
    totalTransactions: number;
  };
}

export enum BillStatus {
  OPEN = "open",
  PARTIALLY_PAID = "partially_paid",
  PAID = "paid",
}

export enum BillSource {
  DIRECT = "direct",
  ORDER = "order",
}

export interface BillListItem {
  id: number;
  num: number;
  label?: string | null;
  total: number;
  subtotal: number;
  discount: number;
  status: BillStatus;
  source?: BillSource;
  createdAt: string;
  owner?: { id: string; username: string; person?: { firstName: string; lastName: string } };
  order?: { id: string; num: number; table?: { name: string } | null } | null;
}

export interface BillList {
  bills: BillListItem[];
  count: number;
  totalSales: number;
  totalPaid: number;
  totalUnpaid: number;
  countPaid: number;
  countUnpaid: number;
}

export interface RangeFilters {
  startDate: string;
  endDate: string;
  userId?: string;
}

export class ReportsService {
  static async getDashboardStats(filters: RangeFilters) {
    const { data } = await restaurantApi.get<DashboardStats>(
      "/dashboard/daily-summary",
      { params: filters },
    );
    return data;
  }

  /** Per-person totals; the backend scopes it to the caller for non-admins. */
  static async getDailyReport(filters: RangeFilters) {
    const { data } = await restaurantApi.get<DailyReport>(
      "/orders/daily-report",
      { params: { mode: "summary", includeOrderDetails: false, ...filters } },
    );
    return data;
  }

  static async getBestSellingProducts(
    filters: RangeFilters & { limit?: number; offset?: number },
  ) {
    const { data } = await restaurantApi.get<{
      products: BestSellingProduct[];
      count: number;
    }>("/orders/best-selling-products", {
      params: { ...filters, period: "custom" },
    });
    return data;
  }

  static async getBestSellingCategories(
    filters: RangeFilters & { limit?: number; offset?: number },
  ) {
    const { data } = await restaurantApi.get<{
      categories: BestSellingCategory[];
      count: number;
    }>("/orders/best-selling-categories", {
      params: { ...filters, period: "custom" },
    });
    return data;
  }

  static async getSalesByProductionArea(filters: RangeFilters) {
    const { data } = await restaurantApi.get<{
      areas: ProductionAreaSales[];
      totalAmountSold: number;
    }>("/orders/sales-by-production-area", {
      params: { ...filters, period: "custom" },
    });
    return data;
  }

  /** Income per payment method and per account (day strings). */
  static async getPaymentMethodReport(filters: {
    startDate: string;
    endDate: string;
  }) {
    const { data } = await restaurantApi.get<PaymentMethodReport>(
      "/transactions/reports/by-payment-method",
      { params: filters },
    );
    return data;
  }

  static async getBills(filters: {
    startDate: string;
    endDate: string;
    ownerId?: string;
    status?: "paid" | "unpaid" | "all";
    limit: number;
    offset: number;
  }) {
    const { data } = await restaurantApi.get<BillList>("/bills/list", {
      params: filters,
    });
    return data;
  }
}
