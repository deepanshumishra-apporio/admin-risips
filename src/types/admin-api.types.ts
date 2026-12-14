// The admin API's response shapes. Mirrors backend/src/types/staff.types.ts and
// admin-investor.types.ts; keep the two in step when either changes.

// --- staff & sessions -------------------------------------------------------

export type Permission =
  | 'dashboard.read'
  | 'investors.read'
  | 'reports.read'
  | 'transactions.read'
  | 'sips.manage'
  | 'support.manage'
  | 'compliance.manage'
  | 'announcements.manage'
  | 'portfolios.manage'
  | 'meetings.manage'
  | 'hufs.manage'
  | 'staff.manage'
  | 'roles.manage';

export type MfaState = 'SETUP_REQUIRED' | 'VERIFY_REQUIRED' | 'VERIFIED';

export type StaffSession = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: string;
  mfa: MfaState;
};

export type StaffSessionState = {
  expiresAt: string;
  mfa: MfaState;
  mustChangePassword: boolean;
  /** Only when the authenticator was just set up: the ten one-time recovery codes, shown this once. */
  recoveryCodes?: string[];
};

export type MfaSetup = {
  secret: string;
  otpauthUri: string;
};

export type StaffMe = {
  id: string;
  email: string;
  fullName: string;
  roles: { key: string; name: string }[];
  permissions: Permission[];
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  /** Two-factor sign-in: asked for on this server, set up, and recovery codes still unused. */
  mfa: { serverOn: boolean; required: boolean; enrolled: boolean; recoveryCodesLeft: number };
};

// --- investors ------------------------------------------------------------------

export const KycStatuses = ['NOT_STARTED', 'PAN_CHECK_FAILED', 'IN_PROGRESS', 'FAILED', 'EXPIRED', 'COMPLETED'] as const;
export type KycStatus = (typeof KycStatuses)[number];

export const JourneyStages = [
  'SIGNED_UP',
  'KYC',
  'KYC_COMPLETED',
  'PROFILE',
  'ACCOUNT_SETUP',
  'READY_TO_INVEST',
  'INVESTED',
] as const;
export type JourneyStage = (typeof JourneyStages)[number];

export type KycNextStep = 'PROVIDE_DETAILS' | 'FETCH_PROOF' | 'UPLOAD_SIGNATURE' | 'ESIGN' | 'WAITING_ON_PROVIDER';

/** A HUF is its own investor (its own PAN, bank and folios), added from the karta's login and run by the karta. */
export const AccountTypes = ['INDIVIDUAL', 'HUF'] as const;
export type AccountType = (typeof AccountTypes)[number];

export type CountByKey<K extends string = string> = { key: K; label: string; count: number };

export type DashboardSummary = {
  generatedAt: string;
  /** When investor counts were last brought up to date; null until the first projection run. */
  dataAsOf: string | null;
  signups: { total: number; today: number; last7Days: number; last30Days: number };
  usersByStatus: CountByKey[];
  kyc: {
    byStatus: CountByKey<KycStatus>[];
    completed: number;
    completedVia: { kra: number; kycForm: number };
    inProgressByStep: CountByKey<KycNextStep>[];
  };
  journey: { byStage: CountByKey<JourneyStage>[] };
  /** Absent from an API that predates HUFs. */
  accountTypes?: CountByKey<AccountType>[];
  funnel: CountByKey[];
  funnelByAccountType?: Record<AccountType, CountByKey[]>;
  attention: {
    kycStalled: number;
    kycFailedOrExpired: number;
    panCheckFailed: number;
    accountNotReady: number;
  };
  investments: {
    investedInvestors: number;
    successfulPurchases: number;
    purchasedAmount: string;
    currentValue: string;
    activeSips: number;
    activeSipMonthlyAmount: string;
    mandatesByStatus: CountByKey[];
  };
  /** The dashboard's overview blocks. Absent from an older API. */
  overview?: DashboardOverview;
};

export type AssetClassKey = 'EQUITY' | 'HYBRID' | 'DEBT' | 'OTHER';

export type DashboardOverview = {
  business: { aum: string; activeSips: number; activeInvestors: number };
  investors: {
    total: number;
    newThisMonth: number;
    newLast30Days: number;
    pendingKyc: number;
    kycRejections: number;
    /** HUF accounts in the app plus HUFs onboarded on NSE from this admin. */
    families: number;
    elssInvestors: number;
    /** Active: holds units or has a running SIP. */
    active: number;
    inactive: number;
  };
  /** Null when this staff member can't see support tickets. Escalated: urgent, or past its SLA. */
  support: { open: number; escalated: number } | null;
  assetClasses: { key: AssetClassKey; label: string; value: string; share: number }[];
  /** The last 6 months, oldest first ('YYYY-MM'). */
  sipMonths: { month: string; started: number; running: number; sipAmount: string; lumpsumAmount: string }[];
  /** The last 12 months: net invested at each past month's end, market value for this month. */
  aumMonths: { month: string; value: string; basis: 'NET_INVESTED' | 'MARKET_VALUE' }[];
  queues: { failedSipDebits: number; kycPending: number; flaggedTransactions: number | null };
  recentInvestors: {
    id: string;
    name: string | null;
    pan: string | null;
    folio: string | null;
    aum: string;
    status: 'ACTIVE' | 'INACTIVE' | 'DELETION_REQUESTED';
    signedUpAt: string | null;
  }[];
  /** When holdings were last valued (the AUM and asset split); null before the first run. */
  valuedAt: string | null;
};

export type SignupBucket = 'day' | 'week' | 'month';

export type SignupSeries = {
  bucket: SignupBucket;
  from: string;
  to: string;
  points: { date: string; signups: number; kycCompleted: number }[];
};

export type InvestorListItem = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string;
  /** Absent from an API that predates HUFs: an individual. */
  accountType?: AccountType;
  status: string;
  pan: string | null;
  stage: JourneyStage;
  kycStatus: KycStatus;
  kycCompletedVia: 'KRA' | 'KYC_FORM' | null;
  kycNextStep: KycNextStep | null;
  investedAmount: string;
  currentValue: string;
  activeSips: number;
  sipMonthlyAmount: string;
  nextSipDate: string | null;
  signedUpAt: string;
  lastLoginAt: string | null;
  lastActivityAt: string;
};

export type InvestorList = {
  items: InvestorListItem[];
  total: number;
  nextCursor: string | null;
};

/** KYC: blocked in KYC. SETUP: KYC done but the account is not ready to transact. */
export const InvestorAttentions = ['KYC', 'SETUP'] as const;
export type InvestorAttention = (typeof InvestorAttentions)[number];

export type InvestorOverview = {
  total: number;
  byStage: Record<JourneyStage, number>;
  byAccountType?: Record<AccountType, number>;
  kycPending: number;
  kycStalled: number;
  attention: Record<InvestorAttention, number>;
  /** Null when it could not be counted (an older API, without the dashboard permission). */
  activeSips: number | null;
  sipDueIn7Days: number;
  /**
   * Counted by the admin from list totals, because the API predates the
   * overview. Its list cannot filter by "needs attention" either, so those
   * links go to the whole stage instead.
   */
  countedFromList?: boolean;
};

export type NudgeResult = {
  sent: number;
  skippedInvested: number;
  skippedOptedOut: number;
  skippedRecent: number;
};

export const InvestorJoinedOptions = ['month', '30d'] as const;
export type InvestorJoined = (typeof InvestorJoinedOptions)[number];

export type InvestorListQuery = {
  search?: string;
  stage?: JourneyStage[];
  kycStatus?: KycStatus[];
  accountType?: AccountType[];
  kycStalled?: boolean;
  /** True: holds units or has a running SIP (the dashboard's "Active investors"); false: everyone else. */
  active?: boolean;
  /** Holds an ELSS (tax saver) fund at the last valuation. */
  elss?: boolean;
  /** Signed up this calendar month, or in the last 30 days (the dashboard's "New investors"). */
  joined?: InvestorJoined;
  sipDueDays?: number;
  attention?: InvestorAttention;
  cursor?: string;
  limit?: number;
};

type Check = { status: string | null; code: string | null };

export type InvestorDetail = {
  summary: InvestorListItem;
  user: { emailVerifiedAt: string | null; phoneVerifiedAt: string | null; createdAt: string };
  kyc: {
    panCheck: {
      at: string;
      readinessStatus: string | null;
      readinessCode: string | null;
      readinessReason: string | null;
      pan: Check;
      name: Check;
      dateOfBirth: Check;
    } | null;
    forms: {
      id: string;
      type: string;
      status: string;
      reason: string | null;
      nextStep: KycNextStep | null;
      proofStatus: string | null;
      esignStatus: string | null;
      signatureProvided: boolean;
      outstandingFields: string[];
      createdAt: string;
      submittedAt: string | null;
      failedAt: string | null;
      expiresAt: string | null;
    }[];
  };
  profile: {
    id: string;
    name: string | null;
    dateOfBirth: string | null;
    gender: string | null;
    occupation: string | null;
    taxStatus: string | null;
    incomeSlab: string | null;
    addresses: { city: string | null; state: string | null; postalCode: string; country: string }[];
  } | null;
  bankAccounts: {
    id: string;
    bankName: string | null;
    accountNumber: string;
    ifscCode: string;
    type: string;
    isPayout: boolean;
    verificationStatus: string | null;
    verificationConfidence: string | null;
    verifiedAt: string | null;
  }[];
  nomination: {
    /** A HUF can't nominate. */
    notApplicable?: boolean;
    optedOut: boolean;
    nominees: { name: string; relationship: string; allocationPercentage: string }[];
  };
  mandates: { id: string; type: string; status: string; limit: string; approvedAt: string | null; createdAt: string }[];
  /** HUF only. */
  huf?: HufDetails | null;
  /** The investor's registration on NSE Invest, when the app backend sends it. */
  nse?: NseRegistration | null;
  investments: InvestorInvestments;
  timeline: { at: string; event: string }[];
};

export type HufDetails = {
  formedOn: string | null;
  natureOfBusiness: string | null;
  /** The karta's own investor record. */
  karta: { id: string; name: string | null; pan: string | null } | null;
  coparceners: { name: string; relationship: string; dateOfBirth: string | null }[];
};

export type FatcaRegistrarStatus = { status: 'NOT_SENT' | 'PENDING' | 'ACCEPTED' | 'REJECTED'; remark: string | null };

export type NseRegistration = {
  clientCode: string | null;
  registeredAt: string | null;
  /** NSE's own bank check: PENDING, then ACTIVE (or a rejection). */
  bankStatus: string | null;
  bankRemark: string | null;
  fatca: { cams: FatcaRegistrarStatus; kfin: FatcaRegistrarStatus } | null;
  /** Null when unknown: NSE's authorisation report returns nothing for HUFs. */
  authorised: boolean | null;
};

// --- staff management ----------------------------------------------------------

export type StaffStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';

export type Role = {
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: Permission[];
  staffCount: number;
};

export type PermissionInfo = {
  key: Permission;
  description: string;
};

export type StaffListItem = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  status: StaffStatus;
  roles: { key: string; name: string }[];
  mfaEnrolled: boolean;
  /** Sign-in asks this person for a second factor (on for the server, and not turned off for them). */
  mfaRequired: boolean;
  /** An administrator turned two-factor off for this person. */
  mfaOffForPerson: boolean;
  locked: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

export type StaffDetail = StaffListItem & {
  createdBy: { id: string; fullName: string } | null;
  deactivatedAt: string | null;
  activeSessions: number;
  recentLogins: { outcome: string; ipAddress: string | null; userAgent: string | null; at: string }[];
};

export type TemporaryPassword = { staff: StaffListItem; temporaryPassword: string };

// --- an investor's money ---------------------------------------------------------

export type PlanKind = 'SIP' | 'SWP' | 'STP';
export type OrderKind = 'PURCHASE' | 'REDEMPTION' | 'SWITCH';
export type OrderSource = 'ONE_TIME' | PlanKind;

export type Holding = {
  id: string;
  scheme: string;
  isin: string;
  folioNumber: string;
  units: string;
  redeemableUnits: string | null;
  nav: string | null;
  navAsOn: string | null;
  currentValue: string | null;
  investedValue: string | null;
  gain: string | null;
};

export type Plan = {
  id: string;
  kind: PlanKind;
  scheme: string;
  toScheme: string | null;
  amount: string | null;
  units: string | null;
  frequency: string;
  installmentDay: number | null;
  state: string;
  startDate: string | null;
  endDate: string | null;
  nextInstallmentDate: string | null;
  previousInstallmentDate: string | null;
  totalInstallments: number;
  remainingInstallments: number | null;
  installmentsPlaced: number;
  installmentsSucceeded: number;
  /** Instalments in state failed (not ones still in progress). Missing from an older admin backend. */
  installmentsFailed?: number;
  pause: { state: string | null; from: string | null; to: string | null } | null;
  mandate: { type: string; status: string; umrn?: string | null } | null;
  folioNumber: string | null;
  createdAt: string;
  cancelledAt: string | null;
  reason: string | null;
  /** Cancelled because it was changed (Modify): the app registered a new SIP in its place. */
  modified?: boolean;
  /** Ids of the SIP that replaced this one, and of the SIP this one replaced (both null when not modified). */
  replacedById?: string | null;
  replacesId?: string | null;
  /** Why it was cancelled, in words ("Modified (replaced by a new SIP)", "Amount not available", ...). */
  cancellationReason?: string | null;
};

export type UpcomingInstallment = {
  planId: string;
  kind: PlanKind;
  scheme: string;
  toScheme: string | null;
  date: string;
  amount: string | null;
  units: string | null;
  mandateReady: boolean | null;
  paused: boolean;
};

export type Order = {
  id: string;
  kind: OrderKind;
  source: OrderSource;
  scheme: string;
  toScheme: string | null;
  amount: string | null;
  units: string | null;
  processedAmount: string | null;
  processedUnits: string | null;
  /** True when the investor redeemed or switched their whole holding; amount and units are null then. */
  allUnits?: boolean;
  /** Open all-units orders only: units held × latest NAV. */
  estimatedAmount?: string | null;
  price: string | null;
  folioNumber: string | null;
  state: string;
  failureReason: string | null;
  placedAt: string;
  completedAt: string | null;
};

export type Payment = {
  id: string;
  type: string;
  method: string | null;
  status: string;
  amount: string;
  failureReason: string | null;
  createdAt: string;
  settledAt: string | null;
};

export type InvestorInvestments = {
  portfolio: {
    currentValue: string;
    investedValue: string;
    gain: string;
    gainPercent: string | null;
    asOf: string | null;
    holdings: Holding[];
  };
  folios: { number: string; amcCode: string | null; holdingPattern: string | null; schemes: number }[];
  plans: { sips: Plan[]; swps: Plan[]; stps: Plan[] };
  summary: {
    activeSips: number;
    sipMonthlyAmount: string;
    activeSwps: number;
    activeStps: number;
    nextSip: { date: string; amount: string; count: number } | null;
  };
  upcoming: UpcomingInstallment[];
  orders: Order[];
  orderTotals: { purchased: string; redeemed: string; switched: string; inFlight: number; failed: number };
  payments: Payment[];
};

// --- one item, for the side panel ---------------------------------------------------

export type InvestorItemType = 'holding' | 'sip' | 'swp' | 'stp' | 'purchase' | 'redemption' | 'switch' | 'payment';

export type ItemEvent = { at: string; label: string };

export type SchemeFacts = {
  isin: string;
  name: string;
  amc: string;
  category: string;
  subCategory: string | null;
  planType: string;
  option: string;
  latestNav: string | null;
  latestNavDate: string | null;
  expenseRatio: string | null;
  exitLoadPercent: string | null;
  lockInDays: number | null;
};

export type OrderDetail = Order & {
  fpId: string;
  sourceRefId: string | null;
  gateway: string | null;
  subtype: string | null;
  failureCode: string | null;
  navDate: string | null;
  scheduledOn: string | null;
  tradedOn: string | null;
  initiatedBy: string | null;
  initiatedVia: string | null;
  /** The investor's 2FA OTP for this order: when, and how (the app never sends the mobile or email it went to). */
  consent: { at: string; via: string | null } | null;
  payoutAccount: { accountNumber: string; ifsc: string | null } | null;
  plan: { id: string; kind: PlanKind; scheme: string } | null;
  payments: Payment[];
  events: ItemEvent[];
  schemeFacts: SchemeFacts;
};

export type PlanDetail = Plan & {
  fpId: string;
  gateway: string | null;
  requestedActivationDate: string | null;
  activatedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
  autoCancelled: boolean | null;
  cancellationCode: string | null;
  cancellationScheduledOn: string | null;
  consentAt: string | null;
  paymentMethod: string | null;
  purpose: string | null;
  installments: Order[];
  events: ItemEvent[];
  schemeFacts: SchemeFacts;
};

export type HoldingDetail = Holding & {
  unitsAsOn: string | null;
  currentValueAsOn: string | null;
  investedValueAsOn: string | null;
  payoutAmount: string | null;
  schemeFacts: SchemeFacts | null;
  folio: { number: string; amcCode: string | null; holdingPattern: string | null } | null;
  orders: Order[];
  plans: { id: string; kind: PlanKind; state: string; amount: string | null; frequency: string; nextInstallmentDate: string | null }[];
};

export type PaymentDetail = Payment & {
  fpId: number;
  provider: string | null;
  debitDate: string | null;
  failureCode: string | null;
  lateAuth: boolean | null;
  refund: { status: string | null; reference: string | null; reason: string | null; at: string | null } | null;
  mandate: { type: string; status: string; umrn: string | null } | null;
  bankAccount: { bankName: string | null; accountNumber: string } | null;
  purchases: Order[];
  events: ItemEvent[];
};

export type InvestorItem =
  | { type: 'holding'; holding: HoldingDetail }
  | { type: 'plan'; plan: PlanDetail }
  | { type: 'order'; order: OrderDetail }
  | { type: 'payment'; payment: PaymentDetail };

// --- reports -------------------------------------------------------------------

export type ReportKey = 'investors' | 'kyc' | 'transactions' | 'plans' | 'payments' | 'aum' | 'compliance';

export type ReportColumnKind = 'text' | 'money' | 'units' | 'count' | 'date' | 'datetime';

export type ReportColumn = { key: string; label: string; kind: ReportColumnKind };

/** Money and units arrive as decimal strings, dates as ISO strings. */
export type ReportCell = string | number | null;

export type ReportDefinition = {
  key: ReportKey;
  name: string;
  description: string;
  /** What the date range filters on; null for a point-in-time report. */
  dateField: string | null;
  statusLabel: string | null;
  statuses: { value: string; label: string }[];
  columns: ReportColumn[];
};

export type ReportFilters = { from?: string; to?: string; status?: string };

export type ReportResult = {
  report: ReportKey;
  name: string;
  columns: ReportColumn[];
  rows: Record<string, ReportCell>[];
  total: number;
  limit: number;
  truncated: boolean;
  filters: ReportFilters;
  generatedAt: string;
};

// --- transaction monitoring ---------------------------------------------------------

export type OrderType = 'PURCHASE' | 'SIP_INSTALLMENT' | 'REDEMPTION' | 'SWP_INSTALLMENT' | 'SWITCH' | 'STP_INSTALLMENT';

export type MonitorOrderState =
  | 'UNDER_REVIEW'
  | 'PENDING'
  | 'CONFIRMED'
  | 'SUBMITTED'
  | 'SUCCESSFUL'
  | 'FAILED'
  | 'CANCELLED'
  | 'REVERSED';

export type OrderFlag = 'FAILED' | 'PAID_NOT_CONFIRMED' | 'NOT_SUBMITTED' | 'STUCK_AT_RTA' | 'AWAITING_INVESTOR';

export type MonitoredOrder = {
  id: string;
  kind: 'purchase' | 'redemption' | 'switch';
  type: OrderType;
  investor: { id: string | null; name: string | null; pan: string | null };
  scheme: string;
  toScheme: string | null;
  folio: string | null;
  amount: string | null;
  units: string | null;
  allUnits?: boolean;
  estimatedAmount?: string | null;
  processedAmount?: string | null;
  processedUnits?: string | null;
  state: MonitorOrderState;
  gateway: string;
  payment: { status: string; at: string | null } | null;
  flag: OrderFlag | null;
  failureReason: string | null;
  placedAt: string;
  updatedAt: string;
  completedAt: string | null;
};

/** `total`: how many match the filters (absent from an older API). */
export type TransactionList = {
  items: (MonitoredOrder & { reference?: string; paymentMode?: 'UPI' | 'AutoPay' | null })[];
  total?: number;
  offset?: number;
  /** For every filter but status: count, value of the successful ones (rupees), in progress, failed. */
  totals?: { count: number; value: string; pending: number; failed: number };
  nextCursor: string | null;
};

export type TransactionListQuery = {
  type?: OrderType[];
  state?: MonitorOrderState[];
  flag?: OrderFlag[];
  attention?: boolean;
  from?: string;
  to?: string;
  search?: string;
  sort?: string;
  cursor?: string;
  limit?: number;
};

export type TransactionSummary = {
  generatedAt: string;
  today: { placed: number; successful: number; failed: number; purchaseAmount: string; redemptionAmount: string };
  inFlight: number;
  attention: { key: OrderFlag; label: string; count: number }[];
  paymentsToday: { successful: number; failed: number; pending: number; amountCollected: string };
  topFailures: { reason: string; count: number }[];
  daily: { date: string; placed: number; successful: number; failed: number }[];
};

// --- support: tickets ---------------------------------------------------------------

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_INVESTOR' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type TicketCategory = 'KYC' | 'SIP_MANDATE' | 'ORDER' | 'REDEMPTION' | 'PAYMENT' | 'STATEMENT' | 'ACCOUNT' | 'OTHER';
export type TicketChannel = 'APP' | 'CHAT' | 'PHONE' | 'EMAIL';

export type StaffRef = { id: string; name: string };

export type SupportInvestor = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  pan: string | null;
};

export type TicketListItem = {
  id: string;
  reference: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  channel: TicketChannel;
  investor: SupportInvestor;
  assignee: StaffRef | null;
  slaDueAt: string;
  overdue: boolean;
  awaitingStaff: boolean;
  lastMessageAt: string;
  createdAt: string;
};

export type TicketMessage = {
  id: string;
  author: 'INVESTOR' | 'STAFF' | 'SYSTEM';
  staffName: string | null;
  body: string;
  internal: boolean;
  createdAt: string;
};

export type TicketEvent = {
  id: string;
  type: string;
  actor: 'INVESTOR' | 'STAFF' | 'SYSTEM';
  staffName: string | null;
  from: string | null;
  to: string | null;
  createdAt: string;
};

export type TicketDetail = TicketListItem & {
  related: { type: 'order' | 'plan' | 'payment'; id: string } | null;
  chatConversationId: string | null;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  openedBy: StaffRef | null;
  messages: TicketMessage[];
  events: TicketEvent[];
};

export type TicketSummary = {
  open: number;
  unassigned: number;
  overdue: number;
  awaitingStaff: number;
  waitingOnInvestor: number;
  mine: number;
};

export type TicketList = { items: TicketListItem[]; total: number; nextCursor: string | null; summary: TicketSummary };

export type TicketListQuery = {
  status?: TicketStatus[];
  priority?: TicketPriority[];
  category?: TicketCategory[];
  assignee?: string;
  overdue?: boolean;
  search?: string;
  cursor?: string;
  limit?: number;
};

// --- support: chat ------------------------------------------------------------------

export type ChatHandler = 'BOT' | 'HUMAN';
export type ChatStatus = 'OPEN' | 'WAITING_FOR_AGENT' | 'CLOSED';
export type ChatSender = 'INVESTOR' | 'BOT' | 'STAFF' | 'SYSTEM';
export type ChatView = 'live' | 'waiting' | 'mine' | 'bot' | 'closed';

export type ChatMessage = {
  id: string;
  sender: ChatSender;
  staffName: string | null;
  body: string;
  intent: string | null;
  createdAt: string;
};

export type ChatListItem = {
  id: string;
  investor: SupportInvestor;
  handler: ChatHandler;
  status: ChatStatus;
  assignee: StaffRef | null;
  lastIntent: string | null;
  lastMessage: { sender: ChatSender; body: string; at: string } | null;
  unreadByStaff: boolean;
  handoverRequestedAt: string | null;
  messageCount: number;
  ticket: { id: string; reference: string } | null;
  createdAt: string;
};

export type ChatDetail = ChatListItem & { messages: ChatMessage[]; closedAt: string | null };

export type ChatList = { items: ChatListItem[]; summary: { live: number; waiting: number; mine: number; bot: number } };

// --- compliance alerts ----------------------------------------------------------------

export type ComplianceKind =
  | 'KYC_STALLED'
  | 'KYC_FAILED'
  | 'SIP_FAILURES'
  | 'MANDATE_REJECTED'
  | 'MANDATE_PENDING'
  | 'PAID_NOT_ALLOTTED'
  | 'ORDER_STUCK'
  | 'NOMINEE_MISSING'
  | 'REDEMPTION_PAYOUT_PENDING'
  | 'REFUND_PENDING'
  | 'CONSENT_MISSING'
  | 'KYC_NOT_COMPLIANT'
  | 'PEP_INVESTOR'
  | 'LARGE_TRANSACTION'
  | 'RAPID_ROUND_TRIP'
  | 'COMPLAINT_OVERDUE'
  | 'PAYOUT_BANK_UNVERIFIED'
  | 'CONTACT_MISSING'
  | 'MONITORING_STALE'
  | 'FATCA_REJECTED'
  | 'AOF_MISSING';
export type ComplianceSeverity = 'HIGH' | 'MEDIUM' | 'LOW';
export type ComplianceStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | 'DISMISSED';

export type ComplianceAlertItem = {
  id: string;
  kind: ComplianceKind;
  severity: ComplianceSeverity;
  status: ComplianceStatus;
  title: string;
  detail: string;
  investor: SupportInvestor | null;
  entity: { type: 'order' | 'plan' | 'mandate' | 'account' | 'ticket' | 'huf'; id: string } | null;
  assignee: StaffRef | null;
  firstDetectedAt: string;
  lastDetectedAt: string;
  ageDays: number;
  resolvedAt: string | null;
  autoResolved: boolean;
};

export type ComplianceAlertDetail = ComplianceAlertItem & {
  resolution: string | null;
  resolvedBy: StaffRef | null;
  lastRemindedAt: string | null;
  canRemind: boolean;
  events: { id: string; type: string; staffName: string | null; note: string | null; createdAt: string }[];
};

export type ComplianceSummary = {
  open: number;
  high: number;
  ageingOver7Days: number;
  unassigned: number;
  byKind: { key: ComplianceKind; label: string; count: number }[];
  /** Kinds no check raises yet, and the app data each needs. */
  notChecked?: { key: ComplianceKind; label: string; needs: string }[];
  /** Kinds checked only for HUFs onboarded in the admin. */
  hufOnly?: ComplianceKind[];
  resolvedLast30Days: number;
  medianHoursToClose: number | null;
  lastScanAt: string | null;
};

export type ComplianceList = { items: ComplianceAlertItem[]; total?: number; offset?: number; nextCursor: string | null; summary: ComplianceSummary };

export type ComplianceListQuery = {
  status?: ComplianceStatus[];
  kind?: ComplianceKind[];
  severity?: ComplianceSeverity[];
  assignee?: string;
  search?: string;
  cursor?: string;
  limit?: number;
};

export type ComplianceScanResult = {
  mode: 'ran' | 'skipped';
  detected: number;
  raised: number;
  reopened: number;
  autoResolved: number;
  at: string;
};

// --- announcements --------------------------------------------------------------------

export type AnnouncementCategory = 'PROMOTIONAL' | 'INFORMATIONAL';
export type AnnouncementAudience = 'ALL_INVESTORS' | 'KYC_PENDING' | 'READY_NOT_INVESTED' | 'INVESTED' | 'ACTIVE_SIP' | 'NO_SIP';
export type AnnouncementStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'REJECTED' | 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED';
export type CtaAction = 'start_sip' | 'invest' | 'sips' | 'none';

export type AnnouncementInput = {
  name: string;
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  title: string;
  body: string;
  sendNotification: boolean;
  showBanner: boolean;
  tag: string | null;
  bannerTitle: string | null;
  bannerBody: string | null;
  highlight: string | null;
  ctaLabel: string | null;
  ctaAction: CtaAction | null;
  /** ISO instant. */
  startsAt: string;
  endsAt: string | null;
};

export type AnnouncementListItem = {
  id: string;
  name: string;
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  status: AnnouncementStatus;
  title: string;
  sendNotification: boolean;
  showBanner: boolean;
  startsAt: string;
  endsAt: string | null;
  createdBy: StaffRef | null;
  approvedBy: StaffRef | null;
  sentAt: string | null;
  deliveredCount: number;
  createdAt: string;
};

export type AnnouncementDetail = AnnouncementListItem & {
  body: string;
  tag: string | null;
  bannerTitle: string | null;
  bannerBody: string | null;
  highlight: string | null;
  ctaLabel: string | null;
  ctaAction: CtaAction | null;
  submittedAt: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  cancelledAt: string | null;
  stats: { targeted: number; delivered: number; optedOut: number; capped: number; read: number; bannerSeen: number; bannerClicked: number };
  can: { edit: boolean; submit: boolean; approve: boolean; reject: boolean; cancel: boolean; end: boolean };
};

export type AnnouncementList = {
  items: AnnouncementListItem[];
  summary: { drafts: number; awaitingApproval: number; scheduled: number; live: number };
};

export type AudienceReach = { matched: number; optedOut: number; reachable: number };

// --- review meetings -----------------------------------------------------------------

export type MeetingMode = 'IN_PERSON' | 'VIDEO' | 'PHONE';
export type RiskProfile = 'CONSERVATIVE' | 'MODERATE' | 'AGGRESSIVE';
export type MeetingStatus = 'SCHEDULED' | 'CAPTURED' | 'PROFILE_UPDATED';

export type ReviewMeetingItem = {
  id: string;
  investor: SupportInvestor;
  conductedBy: StaffRef;
  recordedBy: StaffRef;
  mode: MeetingMode;
  /** yyyy-mm-dd */
  meetingDate: string;
  currentProfile: RiskProfile;
  recommendedProfile: RiskProfile;
  status: MeetingStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type ReviewMeetingList = {
  items: ReviewMeetingItem[];
  nextCursor: string | null;
  counts: Record<MeetingStatus, number>;
};

export type MeetingInvestorOption = { id: string; name: string | null; phone: string | null };

// --- HUF onboarding on NSE ---------------------------------------------------------

export const HufStatuses = ['DRAFT', 'AWAITING_CONSENT', 'CONSENTED', 'SUBMITTING', 'NSE_FAILED', 'AWAITING_KARTA', 'ACTIVE', 'CANCELLED'] as const;
export type HufStatus = (typeof HufStatuses)[number];

/** HUF (tax status 03), company (04) or an individual (01): all go through the same NSE onboarding. */
export const EntityTypes = ['HUF', 'COMPANY', 'INDIVIDUAL'] as const;
export type EntityType = (typeof EntityTypes)[number];

/**
 * A company's beneficial owner. UBO: owns or controls more than 10%. SMO: the senior managing official, declared on
 * their own when no one crosses that line. NSE takes at most 4.
 */
export type CompanyOwner = {
  name: string;
  pan: string;
  dateOfBirth: string;
  gender: 'M' | 'F' | 'O' | '';
  fatherName: string;
  category: 'UBO' | 'SMO';
  holdingPct: string;
  designation: string;
};

/** What staff enter. Dates are yyyy-mm-dd. For a company, `hufName` is its name and `karta` its authorised signatory. */
export type HufDetailsInput = {
  /** Absent on HUFs saved before companies existed. */
  entityType?: EntityType;
  clientCode: string;
  hufName: string;
  pan: string;
  formedOn: string;
  placeOfFormation: string;
  natureOfBusiness: string;
  incomeSlab: string;
  netWorthLakhs: string;
  netWorthDate: string;
  email: string;
  mobile: string;
  accountType: 'SB' | 'CB';
  accountNo: string;
  ifsc: string;
  bankHolderName: string;
  address1: string;
  address2: string;
  address3: string;
  city: string;
  state: string;
  pincode: string;
  karta: { name: string; pan: string; dateOfBirth: string; gender: 'M' | 'F' | 'O' | ''; fatherName: string };
  coparceners: { name: string; relationship: string; dateOfBirth: string | null }[];
  /** K KRA (default) or C CKYC; CKYC carries its 14-digit number (masked once on NSE). */
  kycType?: 'K' | 'C';
  ckycNumber?: string;
  /** Company only. */
  signatoryDesignation?: string;
  cin?: string;
  owners?: CompanyOwner[];
  /** Listed on an exchange (or a subsidiary of a listed company): no owners are declared. */
  listed?: { exchange: 'B' | 'N'; isin: string } | null;
};

export type HufRegistrarStatus = { status: 'NOT_SENT' | 'PENDING' | 'ACCEPTED' | 'REJECTED'; remark: string | null };

export const HufDocumentKinds = ['AOF', 'FATCA_FORM', 'CANCELLED_CHEQUE'] as const;
export type HufDocumentKind = (typeof HufDocumentKinds)[number];
/** The last copy sent to NSE: what identifies it, NSE's answer, and the stored file (`fileId`; none for older uploads). */
export type HufDocument = {
  ok: boolean;
  status: string;
  remark: string | null;
  fileName: string;
  contentType: string;
  bytes: number;
  sha256: string;
  uploadedAt: string;
  uploadedBy: string;
  fileId?: string;
};
/** One upload, as stored: every attempt, newest first. Open it at /onboarding/hufs/:id/documents/:fileId. */
export type HufFile = {
  id: string;
  kind: HufDocumentKind;
  fileName: string;
  originalName: string | null;
  contentType: string;
  bytes: number;
  ok: boolean;
  status: string;
  remark: string | null;
  uploadedAt: string;
  uploadedBy: string | null;
};
export type HufNseStep = { ok: boolean; status: string; remark: string | null; at: string } | null;

export type HufListItem = {
  id: string;
  /** Absent from an older admin backend: a HUF. */
  entityType?: EntityType;
  clientCode: string;
  hufName: string;
  pan: string;
  kartaName: string;
  status: HufStatus;
  /** ADMIN: prepared here. NSE: registered on NSE directly (e.g. its portal) and found by the sync. */
  source: 'ADMIN' | 'NSE';
  bankStatus: string | null;
  fatca: { cams: HufRegistrarStatus['status']; kfin: HufRegistrarStatus['status'] } | null;
  createdBy: { id: string; name: string } | null;
  approvedBy: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type HufList = { items: HufListItem[]; nextCursor: string | null; counts: Record<HufStatus, number> };

export type HufDetail = HufListItem & {
  /** Full while the HUF can still be edited; masked once it is on NSE. */
  details: HufDetailsInput;
  consent: { state: 'NONE' | 'PENDING' | 'EXPIRED' | 'GIVEN'; at: string | null; ip: string | null; expiresAt: string | null };
  steps: {
    duplicateCheck: { at: string; codes: string[] } | null; ucc: HufNseStep; fatca: HufNseStep;
    /** A corrected FATCA waiting for consent and approval (the client is already on NSE). */
    fatcaCorrection?: { from: HufStatus; at: string; by: string } | null;
  };
  nse: {
    bankStatus: string | null;
    bankRemark: string | null;
    fatca: { cams: HufRegistrarStatus; kfin: HufRegistrarStatus } | null;
    authorised: boolean | null;
    /**
     * Whether NSE holds the eLog (the investor's online consent record), which it records when an individual approves
     * on its link with the OTP. With it, an individual needs no signed AOF. Null when NSE reports nothing.
     */
    elog?: boolean | null;
    /** The signed AOF at CAMS and KFin, however it reached NSE; null until NSE has one. */
    aof?: { cams: HufRegistrarStatus; kfin: HufRegistrarStatus; uploadedAt: string | null } | null;
    /** The signed FATCA form (image) as NSE holds it, also one uploaded on NSE's portal; null when NSE reports nothing. */
    fatcaImage?: { onFile: boolean; cams: HufRegistrarStatus; kfin: HufRegistrarStatus } | null;
    /** NSE's KYC check on the entity's PAN (Client KYC Status Report); `failed` blocks orders. */
    kyc?: { status: string; remark: string | null; failed: boolean } | null;
    checkedAt: string;
  } | null;
  documents: Partial<Record<HufDocumentKind, HufDocument>>;
  /** Every document uploaded from here, with the file kept to open. Absent on an older API. */
  files?: HufFile[];
  canUploadDocuments: boolean;
  authLink: string | null;
  authLinkError: string | null;
  lastError: string | null;
  problems: string[];
  approvedAt: string | null;
  canEdit: boolean;
  canCancel: boolean;
  canRequestConsent: boolean;
  /** On NSE and the FATCA not yet accepted by both registrars: a corrected one can be sent. */
  canCorrectFatca?: boolean;
  /** Why this staff member can't approve it now; null when they can (or approval isn't the next step). */
  approval: string | null;
  events: { id: string; type: string; staffName: string | null; note: string | null; createdAt: string }[];
};

export type HufOptions = {
  nextClientCode: string;
  /** The next code in each series (RSPH… for HUFs, RSPC… for companies). Absent from an older admin backend. */
  nextClientCodes?: Record<EntityType, string>;
  maxOwners?: number;
  states: { code: string; name: string }[];
  incomeSlabs: { code: string; label: string }[];
  nse: { environment: 'UAT' | 'LIVE'; configured: boolean; liveAllowed: boolean };
  secondApprover: boolean;
  /** When HUFs registered on NSE directly were last looked for. */
  lastSyncAt: string | null;
};

/** What the karta sees on the consent page: nothing in full. */
export type HufConsentView = {
  state: 'PENDING' | 'EXPIRED' | 'GIVEN' | 'NONE';
  agreedAt: string | null;
  expiresAt: string | null;
  huf: {
    entityType?: EntityType;
    signatoryDesignation?: string | null;
    cin?: string | null;
    owners?: { name: string; pan: string; category: 'UBO' | 'SMO'; holdingPct: string | null; designation: string | null }[];
    listed?: { exchange: 'B' | 'N'; isin: string } | null;
    name: string;
    pan: string;
    formedOn: string;
    kartaName: string;
    kartaPan: string;
    email: string;
    mobile: string;
    bank: { ifsc: string; accountNo: string; holder: string };
    address: string;
    coparceners: { name: string; relationship: string }[];
  };
};

// --- a HUF's investments on NSE ----------------------------------------------------

export type HufSipRule = {
  dates: number[];
  minAmount: number | null;
  maxAmount: number | null;
  multiplier: number | null;
  minInstallments: number | null;
  maxInstallments: number | null;
  minGapDays: number | null;
};

export type HufScheme = {
  schemeCode: string;
  name: string;
  isin: string;
  type: string;
  minFresh: number | null;
  minAdditional: number | null;
  multiplier: number | null;
  cutoff: string;
  nav: number | null;
  navDate: string | null;
  sipAllowed: boolean;
  sipMonthly: HufSipRule | null;
  amcCode: string;
  amcName: string;
  rta: string;
  plan: string | null;
  purchaseAllowed: boolean;
  redemptionAllowed: boolean;
  redemptionMinAmount: number | null;
  exitLoad: string | null;
  lockInDays: number | null;
  launchedOn: string | null;
  openEnded: boolean | null;
  settlement: string | null;
  /** From AMFI's NAV file, matched by ISIN; null when AMFI doesn't list it. */
  amfiCode?: string | null;
  /** AMFI's name for the fund, in its own case (NSE's is all capitals). */
  displayName?: string | null;
  assetClass?: string | null;
  category?: string | null;
  structure?: string | null;
  planName?: 'Direct' | 'Regular';
  option?: 'Growth' | 'IDCW';
};

export type HufFacet = { name: string; count: number };

/** GET /hufs/funds: every fund open for purchase on NSE, filtered and paged. */
export type HufFundList = {
  items: HufScheme[];
  total: number;
  page: number;
  pageSize: number;
  catalogue: number;
  categorised: boolean;
  facets: { assetClasses: HufFacet[]; categories: HufFacet[]; fundHouses: HufFacet[]; plans: HufFacet[]; options: HufFacet[] };
};

export type HufFundQuery = {
  search?: string;
  assetClass?: string;
  category?: string;
  fundHouse?: string;
  plan?: string;
  option?: string;
  sip?: '1';
  page?: number;
  limit?: number;
};

/** [ISO date, NAV], oldest first. */
export type HufNavPoint = [string, number];

export type HufNavHistory = {
  amfiCode: string | null;
  points: HufNavPoint[];
  returns: {
    periods: { key: string; label: string; percent: number | null; annualised: boolean }[];
    sinceLaunch: { percent: number; annualised: boolean; from: string } | null;
    high52: { nav: number; date: string } | null;
    low52: { nav: number; date: string } | null;
  };
  error: string | null;
};

export type HufInvestments = {
  orders: { orderId: string; date: string | null; time: string | null; schemeCode: string; schemeName: string; type: 'PURCHASE' | 'REDEMPTION'; amount: number | null; units: number | null; folio: string | null; status: string; remark: string; orderType: string; sipRegistrationNo: string | null }[];
  allotments: { orderId: string; date: string | null; schemeCode: string; schemeName: string; folio: string | null; nav: number | null; units: number; amount: number | null }[];
  redemptions: { orderId: string; date: string | null; schemeCode: string; schemeName: string; folio: string | null; units: number; amount: number | null }[];
  sips: { registrationNo: string; status: string; schemeName: string; amount: number | null; frequency: string; startDate: string | null; endDate: string | null; installments: number | null; mandateId: string | null; registeredOn: string | null }[];
  mandates: { mandateId: string; status: string; amount: number | null; bankName: string | null; umrn: string | null; registeredOn: string | null; approvedOn: string | null; endDate: string | null; remark: string | null }[];
  holdings: { schemeCode: string; schemeName: string; folio: string | null; units: number; invested: number; nav: number | null; navDate: string | null; value: number | null }[];
  totals: { invested: number; value: number | null; activeSips: number; sipMonthly: number };
  readFrom: string;
  readAt: string;
};

/** A purchase, redemption, mandate, SIP or SIP cancellation started from the admin, with NSE's link for the investor. */
export type HufRequest = {
  id: string;
  kind: 'PURCHASE' | 'MANDATE' | 'SIP' | 'REDEMPTION' | 'SIP_CANCEL';
  nseId: string | null;
  ok: boolean;
  status: string;
  remark: string | null;
  schemeCode: string | null;
  schemeName: string | null;
  amount: number;
  detail: Record<string, unknown>;
  link: string | null;
  linkError: string | null;
  at: string;
  by: string | null;
  /** A purchase paid by NEFT/RTGS with the bank's UTR. */
  neft?: { utr: string; ok: boolean; status: string; remark: string | null; at: string; by: string } | null;
};

export type HufInvestmentsView = {
  investments: HufInvestments | null;
  readAt: string | null;
  requests: HufRequest[];
  /** Why the HUF can't invest yet; null when it can. */
  block: string | null;
  live: boolean;
  approvedMandates: { mandateId: string; amount: number | null; endDate: string | null; bankName: string | null }[];
  folios: { schemeCode: string; folio: string }[];
  /** NSE's reasons for stopping a SIP, by code ("13" is Other, with a written reason). */
  sipCancelReasons?: Record<string, string>;
};

// --- Fund returns by AMC report ---------------------------------------------------------------------------------

export type FundReturnPeriod = '1M' | '3M' | '6M' | '1Y' | '3Y' | '5Y' | '10Y';
export type FundReturnFilterKey = 'fundHouse' | 'assetClass' | 'category' | 'plan' | 'option' | 'structure';

export type FundReturnsQuery = {
  filters: Partial<Record<FundReturnFilterKey, string[]>>;
  group: 'amc' | 'fund';
  sort: string;
  dir: 'asc' | 'desc';
};

/** GET /reports/fund-returns: 1M-10Y returns of every fund RiSips sells through FP (from AMFI NAVs), by AMC or fund by fund. */
export type FundReturnsReport = {
  asOf: string;
  /** fp: the funds FP sells (normal). amfi: every AMFI fund, while the app backend sends no fund list. Absent from an older admin backend. */
  source?: 'fp' | 'amfi';
  basis: string;
  query: FundReturnsQuery;
  periods: { key: FundReturnPeriod; label: string }[];
  totalFunds: number;
  totalAmcs: number;
  facets: Record<FundReturnFilterKey, { name: string; count: number }[]>;
  amcs: { fundHouse: string; funds: number; returns: Record<FundReturnPeriod, number | null>; counts: Record<FundReturnPeriod, number>; since?: string | null }[] | null;
  funds:
    | { amfiCode: string; isin?: string | null; since?: string | null; name: string; fundHouse: string; assetClass: string; category: string; structure: string; plan: string; option: string; nav: number; navDate: string; returns: Record<FundReturnPeriod, number | null> }[]
    | null;
  truncated: boolean;
};

/** Where a SIP stands. Bounced: live, but its latest instalment failed. Running = the first five. */
/** SCHEDULED: registered, no instalment paid yet. PAYMENT_RECEIVED: first instalment paid, units not allotted yet. MODIFIED: cancelled because it was changed; a new SIP replaced it. */
export type SipStatus = 'ACTIVE' | 'SCHEDULED' | 'PAYMENT_RECEIVED' | 'PAUSED' | 'BOUNCED' | 'AWAITING_PAYMENT' | 'CANCELLED' | 'MODIFIED' | 'COMPLETED' | 'FAILED';
/** daily = every working day, calendar_day_daily = every day. */
export type SipFrequency = 'daily' | 'calendar_day_daily' | 'weekly' | 'fortnightly' | 'monthly' | 'quarterly';

export type SipSummary = {
  activeSips: number;
  /** Every running SIP on a monthly footing (a weekly ₹1,000 counts as ₹4,333). */
  monthlyBook: string;
  averagePerInvestor: string;
  investors: number;
  bounced: number;
  paused: number;
  amcs: string[];
  generatedAt: string;
};

export type SipListItem = {
  id: string;
  /** FP's plan id, shown as the SIP ID. */
  reference: string;
  investor: { id: string; name: string | null; pan: string | null } | null;
  folio: string | null;
  scheme: string;
  isin: string;
  amc: string | null;
  amount: string;
  frequency: string;
  startDate: string | null;
  nextInstallmentDate: string | null;
  installmentsPaid: number;
  /** Null for a SIP that runs until cancelled. */
  installmentsTotal: number | null;
  status: SipStatus;
  /** The SIP this one replaced, and the one that replaced it (Modify). */
  replacesId?: string | null;
  replacedById?: string | null;
  /** Why a stopped SIP was cancelled, in words. */
  cancellationReason?: string | null;
  createdAt: string | null;
};

export type SipList = { items: SipListItem[]; total: number; offset: number; nextCursor: string | null };

export type SipInstalmentStatus = 'UPCOMING' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'SKIPPED';

export type SipDetail = SipListItem & {
  endDate: string | null;
  sipDay: number | null;
  pause: { from: string | null; to: string | null } | null;
  cancelledAt: string | null;
  /** Newest first; the next one, if the SIP is running, is first and UPCOMING. */
  instalments: { number: number; date: string | null; amount: string | null; units: string | null; status: SipInstalmentStatus; reason: string | null }[];
  mandate: { id: string; status: string | null; type: string | null; maxAmount: string | null; validFrom: string | null; validUntil: string | null } | null;
  bank: { bankName: string | null; accountMasked: string; ifsc: string } | null;
  /** The folio's units in this scheme (what a redemption can take); null with no folio or no portfolio answer. */
  holding: { units: string | null; current: string | null; redeemable: string | null; navDate: string | null } | null;
};

export type TransactionStep = { key: string; label: string; at: string | null; by: string | null; tone: 'done' | 'failed' | 'pending' };

/** One transaction in full, for its page. `retry`: refresh (in progress), redeem (a failed redemption) or none, and why not. */
export type TransactionDetail = {
  order: MonitoredOrder;
  reference: string;
  paymentMode: 'UPI' | 'AutoPay' | null;
  paymentReference: string | null;
  nav: string | null;
  isin: string | null;
  timeline: TransactionStep[];
  retry: { kind: 'refresh' | 'redeem' | 'none'; reason: string | null };
};

export type AumSummary = {
  aum: string;
  invested: string;
  investors: number;
  folios: number;
  schemes: number;
  amcs: string[];
  assetClasses: { key: AssetClassKey; label: string }[];
  /** When holdings were last valued; null before the first run. */
  valuedAt: string | null;
  /** The last valuation could value nobody (FP down); the figures are from valuedAt. Absent from an older admin API. */
  valuationFailedAt?: string | null;
};

export type AumHolding = {
  investor: { id: string; name: string | null; pan: string | null };
  folio: string;
  scheme: string;
  isin: string;
  amc: string | null;
  assetClass: AssetClassKey;
  units: string;
  /** Null when the app backend sent no cost for the holding. */
  invested: string | null;
  current: string;
  gainPercent: number | null;
  navDate: string | null;
};

export type AumList = { items: AumHolding[]; total: number; offset: number; nextCursor: string | null };

// --- Add investor (an individual on NSE) and the Investors list ---------------------------------

export const IndividualSteps = ['email', 'details', 'profile', 'bank', 'payment', 'nominees'] as const;
export type IndividualStep = (typeof IndividualSteps)[number];

export type IndividualNominee = { name: string; relationship: string; dateOfBirth: string; share: number };

/** An individual's own details (NSE codes). Dates yyyy-mm-dd; once on NSE the date of birth is the year only. */
export type IndividualPerson = {
  firstName: string;
  middleName: string;
  lastName: string;
  fullName: string;
  dateOfBirth: string;
  gender: 'M' | 'F' | 'O' | '';
  occupation: string;
  pep: 'N' | 'Y' | 'R' | '';
  countryOfBirth: string;
  placeOfBirth: string;
  taxResidentIndiaOnly: boolean;
  emailBelongsTo: string;
  mobileBelongsTo: string;
  aadhaarLast4: string;
  aadhaarConsentAt: string | null;
  panCheckedAt: string | null;
  /** The PAN's KYC at the KRA, from NSE's KYC check at "Verify PAN". Null until checked; reset when the PAN changes. */
  kra: KraCheck | null;
  nominees: IndividualNominee[];
  nomineeOptOut: boolean | null;
  bankName: string;
  bankBranch: string;
  upiId: string;
  mandate: { limit: number; validUntil: string; authWith: string } | null;
};

/** NSE's answer on a PAN's KYC at the KRAs. `ok` only for KYC Registered or Validated. */
export type KraCheck = {
  ok: boolean;
  /** S (found) or F (not found / not compliant). */
  status: string;
  /** NSE's words: "KYC REGISTERED", "NOT AVAILABLE", "KYC ON HOLD"... */
  remark: string;
  name: string | null;
  /** Which KRA holds it (CVL, NDML, ...). */
  kra: string | null;
  statusDate: string | null;
  /** Whether the KRA's name matches the name entered (initials and word order allowed). */
  nameMatches: boolean | null;
  checkedAt: string;
};

/** An individual being onboarded (or onboarded) on NSE: the HUF engine's view plus their own details. */
export type IndividualDetail = HufDetail & {
  person: IndividualPerson;
  /** What still blocks "Create investor", by field; empty once every step is done (or once on NSE). */
  missing: Record<string, string>;
  /**
   * The PAN's KYC at the KRA. `required`: "Create investor" needs it compliant (NSE live; UAT has no KYC check).
   * `problem`: what to do when it isn't. Absent on an older API.
   */
  kyc?: { required: boolean; checked: boolean; ok: boolean | null; problem: string | null };
  /** After "Verify PAN": NSE's client codes for the PAN (empty: none). */
  panOnNse?: string[];
  /** After "Verify PAN": NSE's KYC check didn't answer (retry later). */
  kraError?: string | null;
  /** The Digio check (PAN card, Aadhaar via DigiLocker, bank ₹1), which "Create investor" needs when it is switched on. */
  digio?: DigioStatus;
};

export type DigioState = 'NOT_STARTED' | 'STALE' | 'SENT' | 'IN_PROGRESS' | 'PASSED' | 'FAILED' | 'EXPIRED';
/** One Digio check as the NSE backend keeps it: masked values and verdicts only. */
export type DigioCheck = {
  requestId: string | null;
  reference: string;
  state: Exclude<DigioState, 'NOT_STARTED' | 'STALE'>;
  digioStatus: string | null;
  startedAt: string;
  checkedAt: string | null;
  finishedAt: string | null;
  /** 1 for the first check, then one more each time it is started again (absent on checks before 4 Dec 2026). */
  attempt?: number;
  /** NSDL's verdict on the PAN, and the name it holds (absent on older checks). */
  nsdl: { status: string; category: string; nameMatches: boolean; name?: string };
  result: {
    pan: { photoMatchesNsdl: boolean; samePan: boolean; dobValid: boolean | null; faceMatch: number | null; faceMatched: boolean | null } | null;
    aadhaar: { last4: string; state: string; nameMatches: boolean; dobMatches: boolean | null; faceMatch: number | null; faceMatched: boolean | null } | null;
    bank: { status: string; ifsc: string; accountLast4: string; bankName: string; nameWithBank: string; reference: string; sameAccount: boolean; nameMatches: boolean } | null;
    selfie: { liveness: string; score: number | null } | null;
  } | null;
  /** Why it failed, worded for staff. */
  problems: string[];
};
export type DigioStatus = {
  /** Digio keys are set on the NSE backend. */
  configured: boolean;
  /** Whether "Create investor" needs a passed check (Digio switched on for this investor). */
  required: boolean;
  state: DigioState;
  passed: boolean;
  check: DigioCheck | null;
  /** Why "Create investor" would refuse because of the check, or null. */
  blocker: string | null;
};

export type Choice = { value: string; label: string };
export type IndividualOptions = {
  steps: IndividualStep[];
  belongsTo: Choice[];
  occupations: Choice[];
  incomeSlabs: Choice[];
  pep: Choice[];
  relationships: Choice[];
  states: Choice[];
  nseLive: boolean;
};

export const BookTypes = ['ADULT', 'MINOR', 'HUF', 'CORPORATE'] as const;
export type BookType = (typeof BookTypes)[number];
export type BookKyc = 'VERIFIED' | 'PENDING' | 'REJECTED';
export const KycStages = ['IDENTITY_CHECK', 'BANK_VERIFICATION', 'UNDER_REVIEW'] as const;
export type KycStage = (typeof KycStages)[number];
export const RejectionCategories = ['NAME_MISMATCH', 'PAN', 'AADHAAR', 'BANK', 'SELFIE', 'KRA', 'NSE_KYC', 'OTHER'] as const;
export type RejectionCategory = (typeof RejectionCategories)[number];
/** Why an investor's KYC was refused. `fixable`: staff can correct the details and check again here. */
export type KycRejection = {
  reason: string;
  category: RejectionCategory;
  source: 'DIGIO' | 'KRA' | 'NSE' | 'APP';
  at: string | null;
  attempts: number;
  fixable: boolean;
};

/** One row of the Investors list, whichever route the investor came by. */
export type InvestorBookRow = {
  id: string;
  href: string;
  name: string;
  guardianName: string | null;
  type: BookType;
  /** APP: signed up in the RiSips app. NSE: onboarded on NSE from the admin. */
  source: 'APP' | 'NSE';
  pan: string | null;
  family: string | null;
  folios: number;
  aum: string;
  activeSips: number;
  kyc: BookKyc;
  /** Pending KYC: where it stands. Absent on an older API. */
  kycStage?: KycStage | null;
  /** Rejected KYC: why. Absent on an older API. */
  kycRejection?: KycRejection | null;
  kycResubmitted?: boolean;
  /** The staff member who added the investor, or "Investor (app)". */
  addedBy?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  elss: boolean;
  onboarding: boolean;
  onboardedAt: string | null;
};

export type InvestorBook = {
  items: InvestorBookRow[];
  total: number;
  /** The NSE backend didn't answer: NSE clients are missing. */
  nseUnavailable?: boolean;
  nextCursor: string | null;
  counts: Record<'ALL' | 'INDIVIDUAL' | 'ADULT' | 'MINOR' | 'NON_INDIVIDUAL' | 'HUF' | 'CORPORATE', number>;
  summary: { total: number; families: number; elssInvestors: number; active: number; inactive: number; newThisMonth: number; asOf: string };
  /** The Pending KYC and KYC Rejections cards. Absent on an older API. */
  kycSummary?: { pending: number; pendingAddedToday: number; oldestPendingSince: string | null; rejected: number; rejectedThisWeek: number; resubmitted: number };
};
