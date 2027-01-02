/**
 * Shared Billing Contracts (zero server/DB imports).
 * Keep this file identical in Oryktek-Billing-API and Oryktek-Billing-Admin during Phase 1–2.
 * In Phase 3–4, extract directly into the private `@oryktek/billing-contracts` GitHub Package.
 */

export type AdminRole = 'super_admin' | 'billing_manager' | 'support_readonly';

export type BillingInterval = 'none' | 'monthly' | 'yearly';

export type PlanType = 'base' | 'addon';

export type FeatureValueType = 'boolean' | 'integer';

export type FeatureMergeMode = 'or' | 'max' | 'sum';

export type SubscriptionSource =
  | 'google_play'
  | 'web_gateway'
  | 'coupon_comp'
  | 'free_tier';

export type SubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'grace_period'
  | 'on_hold'
  | 'canceled'
  | 'expired'
  | 'refunded'
  | 'paused';

export type PaymentChannel = 'google_play' | 'web_gateway' | 'coupon_comp';

export type PaymentProvider =
  | 'google_play'
  | 'razorpay'
  | 'cashfree'
  | 'stripe'
  | 'internal_coupon';

export type PaymentStatus =
  | 'pending'
  | 'succeeded'
  | 'failed'
  | 'refunded'
  | 'partially_refunded';

export type CouponDiscountType =
  | 'fixed'
  | 'percent'
  | 'free_duration'
  | 'free_lifetime';

export type CouponAppliesToCycle = 'initial_only' | 'recurring_only' | 'both';

export type CouponAudienceType = 'single_user' | 'first_n' | 'unlimited';

export type CouponOrigin =
  | 'admin_manual'
  | 'launch_promo'
  | 'referral_reward'
  | 'bonus_campaign';

export type CouponRedemptionStatus = 'reserved' | 'redeemed' | 'released';

export type ReferralAttributionStatus =
  | 'signed_up'
  | 'converted'
  | 'disqualified';

export type BonusConditionType = 'top_n_in_period' | 'min_referrals_in_period';

export type BonusPeriodType = 'monthly' | 'quarterly' | 'custom';

export interface AdminUserDTO {
  id: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AppDTO {
  id: string;
  appKey: string;
  name: string;
  androidPackageName: string | null;
  isActive: boolean;
  launchPromoCouponId: string | null;
  referralsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppApiKeyDTO {
  id: string;
  appId: string;
  keyId: string;
  label: string;
  isActive: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface FeatureDTO {
  id: string;
  appId: string;
  key: string;
  valueType: FeatureValueType;
  mergeMode: FeatureMergeMode;
  description: string;
}

export interface PlanCategoryDTO {
  id: string;
  appId: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string | null;
  sortOrder: number;
  isVisible: boolean;
  isActive: boolean;
}

export interface PlanPriceDTO {
  id: string;
  planId: string;
  currency: string;
  amountMinor: number;
  gatewayPlanRef: Record<string, string> | null;
  isActive: boolean;
}

export interface PlanFeatureValueDTO {
  featureId: string;
  key: string;
  valueType: FeatureValueType;
  boolValue: boolean | null;
  intValue: number | null;
}

export interface PlanDTO {
  id: string;
  appId: string;
  categoryId: string;
  categorySlug?: string;
  categoryName?: string;
  code: string;
  name: string;
  planType: PlanType;
  billingInterval: BillingInterval;
  intervalCount: number;
  googlePlayProductId: string | null;
  googlePlayBasePlanId: string | null;
  isFreeTier: boolean;
  isVisible: boolean;
  isActive: boolean;
  eligibleBasePlanIds: string[] | null;
  prices: PlanPriceDTO[];
  features: PlanFeatureValueDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface CouponDTO {
  id: string;
  code: string;
  name: string;
  description: string;
  discountType: CouponDiscountType;
  discountValueMinor: number | null;
  discountPercent: number | null;
  currency: string | null;
  freeDurationDays: number | null;
  appliesToCycle: CouponAppliesToCycle;
  maxRecurringCycles: number | null;
  appId: string | null;
  eligibleCategoryIds: string[] | null;
  eligiblePlanIds: string[] | null;
  eligibleIntervals: BillingInterval[] | null;
  audienceType: CouponAudienceType;
  assignedCustomerId: string | null;
  assignedCustomerEmail?: string | null;
  maxRedemptions: number | null;
  redemptionsCount: number;
  maxRedemptionsPerCustomer: number;
  googlePlayOfferId: string | null;
  isAutoApply: boolean;
  isPublic: boolean;
  requiresPaymentMethod: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  origin: CouponOrigin;
  createdAt: string;
  updatedAt: string;
}

export interface CouponRedemptionDTO {
  id: string;
  couponId: string;
  customerId: string;
  customerEmail?: string;
  appId: string;
  subscriptionId: string | null;
  paymentTransactionId: string | null;
  billingCycleNumber: number;
  discountAppliedMinor: number;
  currency: string;
  status: CouponRedemptionStatus;
  createdAt: string;
}

export interface CustomerDTO {
  id: string;
  email: string;
  emailNormalized: string;
  displayName: string | null;
  countryCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveAddonDetailDTO {
  planId: string;
  planCode: string;
  planName: string;
  billingInterval: BillingInterval;
  currency: string;
  amountMinor: number;
  currentPeriodEnd: string | null;
}

export interface RenewalCartDTO {
  currency: string;
  basePlan: {
    planId: string;
    planCode: string;
    planName: string;
    billingInterval: BillingInterval;
    amountMinor: number;
  };
  addons: Array<{
    planId: string;
    planCode: string;
    planName: string;
    billingInterval: BillingInterval;
    amountMinor: number;
  }>;
  appliedCoupon: {
    code: string;
    name: string;
    discountType: CouponDiscountType;
    freeDurationDays: number | null;
    requiresPaymentMethod: boolean;
  } | null;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  nextPeriodEnd: string | null;
}

export interface EntitlementSummaryDTO {
  appKey: string;
  customerId: string;
  email: string;
  categorySlug: string;
  categoryName: string;
  planCode: string;
  planName: string;
  source: SubscriptionSource | 'override';
  status: SubscriptionStatus;
  isLaunchPromo: boolean;
  isLifetime: boolean;
  currentPeriodEnd: string | null;
  daysRemaining: number | null;
  inGracePeriod: boolean;
  gracePeriodEnd: string | null;
  needsResubscribe: boolean;
  autoRenew: boolean;
  lastExpiredPlanName: string | null;
  scheduledPlanCode: string | null;
  scheduledPlanName: string | null;
  scheduledStartAt: string | null;
  activeAddons: string[];
  activeAddonDetails?: ActiveAddonDetailDTO[];
  availableAddonsCount?: number;
  canRenew?: boolean;
  paymentInProgress?: boolean;
  paymentInProgressUntil?: string | null;
  paymentInProgressPlanName?: string | null;
  features: Record<string, boolean | number>;
}

export interface EntitlementOverrideDTO {
  id: string;
  customerId: string;
  appId: string;
  grantedPlanId: string;
  grantedPlanCode?: string;
  grantedPlanName?: string;
  couponId: string | null;
  reason: string;
  isLifetime: boolean;
  startsAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  grantedByAdminId: string | null;
  createdAt: string;
}

export interface ReferralRuleDTO {
  id: string;
  appId: string;
  isEnabled: boolean;
  rewardAppId: string;
  rewardDiscountType: Exclude<CouponDiscountType, 'free_lifetime'>;
  rewardValueMinor: number | null;
  rewardPercent: number | null;
  rewardFreeDays: number | null;
  rewardAppliesToCycle: CouponAppliesToCycle;
  rewardExpiryDays: number | null;
  rewardEligiblePlanIds: string[] | null;
  minQualifyingAmountMinor: number;
  updatedAt: string;
}

export interface AuditLogDTO {
  id: string;
  actorType: 'admin' | 'app_api' | 'webhook' | 'system';
  actorId: string;
  appId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface OverviewStatsDTO {
  totalApps: number;
  totalCustomers: number;
  activePaidSubscriptions: number;
  activePromoSubscriptions: number;
  activeOverrides: number;
  totalCoupons: number;
  totalRedemptions: number;
  recentAuditLogs: AuditLogDTO[];
}

export interface CouponValidationResultDTO {
  valid: boolean;
  reason?: string;
  coupon?: {
    id: string;
    code: string;
    name: string;
    discountType: CouponDiscountType;
    appliesToCycle: CouponAppliesToCycle;
    requiresPaymentMethod: boolean;
    googlePlayOfferId: string | null;
    freeDurationDays: number | null;
  };
  pricing?: {
    currency: string;
    subtotalMinor: number;
    discountMinor: number;
    totalMinor: number;
  };
}
