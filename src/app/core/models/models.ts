// ── Auth ──────────────────────────────────────────────────────────────────────
export type UserRole =
  | 'ADMIN'
  | 'DEALER'
  | 'TECHNICIAN'
  | 'OWNER'
  | 'GM'
  | 'MANAGER'
  | 'SERVICE_ADVISOR'
  | 'SUPERVISOR'
  | 'SENIOR_TECHNICIAN'
  | 'HELPER';
export interface LoginRequest {
  email: string;
  password: string;
}
export interface AuthResponse {
  token: string;
  role: string;
  name?: string;
  email?: string;
}

// ── Audit / Dashboard ─────────────────────────────────────────────────────────
export interface AuditSummary {
  openJobCards: number;
  inProgressJobCards: number;
  readyJobCards: number;
  deliveredJobCards: number;
  closedJobCards: number;
  totalJobCards: number;
  labourChargesTotal: number;
  partsRevenueTotal: number;
  ancillaryRevenueTotal: number;
  totalRevenue: number;
  revenueThisMonth: number;
  invoicesThisMonth: number;
  revenuePreviousMonth: number;
  invoicesPreviousMonth: number;
  totalInvoices: number;
  averageInvoiceValue: number;
  totalSalaryPaid: number;
  salaryPaidThisMonth: number;
  netProfitThisMonth: number;
}

export interface TechnicianSalary {
  id: number;
  technicianId: number;
  technicianName: string;
  month: number;
  year: number;
  baseSalary: number;
  bonus: number;
  deductions: number;
  netPay: number;
  status: string;
  paidDate?: string;
  notes?: string;
}

// ── Job Cards ─────────────────────────────────────────────────────────────────
export interface JobCardSummary {
  id: number;
  jobCardNumber: string;
  customerName: string;
  customerPhone: string;
  vehicleRegNumber: string;
  vehicleMakeModel: string;
  serviceType: string;
  status: string;
  dateIn?: string;
  kmIn: number;
  grandTotal?: number;
}
export interface VehicleHistoryEntry {
  id: number | null;
  jobCardNumber: string | null;
  dealerName: string;
  ownDealer: boolean;
  serviceType: string;
  status: string;
  dateIn?: string;
  kmIn: number;
  complaint?: string | null;
  workDone: string[];
  grandTotal?: number | null;
}
export interface CustomerInfo {
  id: number;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  fatherName?: string;
  customerType?: string;
  customerGstin?: string;
  pan?: string;
  accountCode?: string;
  pincode?: string;
  state?: string;
  stateCode?: string;
  billingAddress?: string;
  keyAccountNumber?: string;
}
export interface VehicleInfo {
  id: number;
  regNumber: string;
  make?: string;
  model?: string;
  variant?: string;
  year?: number;
  chassisNo?: string;
  engineNo?: string;
  color?: string;
  fuelType?: string;
  insuranceCompany?: string;
  insuranceType?: string;
  insuranceExpiryDate?: string;
}
export interface ItemTaxFields {
  discountPercent?: number | null;
  campaignDiscountPercent?: number | null;
  extraCharge?: number | null;
  insuranceLiabilityPercent?: number | null;
  floatFlag?: string | null;
}
export interface LabourItemInfo extends ItemTaxFields {
  id: number;
  description: string;
  type: string;
  technicianId?: number;
  technicianName?: string;
  taskStatus: string;
  quantity: number;
  rate: number;
  amount: number;
  parts: PartItemInfo[];
}
export interface Technician {
  id: number;
  userId?: number | null;
  name: string;
  phone?: string;
  specialisation?: string;
  employeeCode?: string;
  panNumber?: string;
  aadhaarNumber?: string;
  baseRate?: number;
  active: boolean;
  dealerId?: number | null;
  joinedDate?: string;
  leftDate?: string;
  supervisorTechnicianId?: number | null;
  supervisorName?: string;
}

// ── Attendance ────────────────────────────────────────────────────────────────
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'ON_LEAVE';
export type LeaveType = 'CASUAL' | 'SICK' | 'PAID' | 'UNPAID';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface AttendanceRecord {
  id: number;
  technicianUserId: number;
  dealerId?: number | null;
  date: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  manuallyMarked: boolean;
}

export interface LeaveRequest {
  id: number;
  technicianUserId: number;
  dealerId?: number | null;
  fromDate: string;
  toDate: string;
  leaveType: LeaveType;
  reason?: string;
  status: LeaveStatus;
  appliedAt?: string;
  decidedBy?: number | null;
  decidedAt?: string;
  decisionNote?: string;
}
export interface VehicleRecord {
  id: number;
  regNumber: string;
  make?: string;
  model?: string;
  variant?: string;
  year?: number;
  chassisNo?: string;
  engineNo?: string;
  color?: string;
  fuelType?: string;
}
export interface PartItemInfo extends ItemTaxFields {
  id: number;
  partNumber: string;
  description: string;
  partType: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}
export interface AncillaryItemInfo {
  id: number;
  description: string;
  amount: number;
}
export interface ChecksInfo {
  fuelLevel: number;
  tireFLPsi?: string;
  tireRLPsi?: string;
  tireFRPsi?: string;
  tireRRPsi?: string;
  tireSparePsi?: string;
  hasToolKit: boolean;
  hasStepney: boolean;
  hasBrochure: boolean;
  hasInsurance: boolean;
  hasPUC: boolean;
  hasRC: boolean;
  notes?: string;
}
export interface BillingInfo {
  labourTotal: number;
  partsTotal: number;
  ancillaryTotal: number;
  subTotal: number;
  discount: number;
  taxableAmount: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  grandTotal: number;
  advanceAmount: number;
  balanceDue: number;
  paymentType: string;
  paymentStatus: string;
}
export interface InvoiceInfo {
  id: number;
  invoiceNumber: string;
  invoiceDate?: string;
  originalJobCardNumber?: string;
  grandTotal?: number;
  paymentMethod?: string;
}
export interface JobCardDetail {
  id: number;
  dealerId?: number;
  jobCardNumber: string;
  serviceType: string;
  status: string;
  kmIn: number;
  expectedDelivery?: string;
  customerComplaint?: string;
  technicianRemarks?: string;
  advisorName?: string;
  dateIn?: string;
  dateOut?: string;
  customerPoNumber?: string;
  customerPoDate?: string;
  specialObservations?: string;
  placeOfSupply?: string;
  nextServiceDate?: string;
  warrantyExpired?: string;
  paymentMethod?: string;
  preparedBy?: string;
  externalJobCardNumber?: string;
  customer: CustomerInfo;
  vehicle: VehicleInfo;
  labourItems: LabourItemInfo[];
  parts?: PartItemInfo[];
  ancillaryItems: AncillaryItemInfo[];
  checks?: ChecksInfo;
  billing?: BillingInfo;
  invoice?: InvoiceInfo;
}

// Create request shapes
export interface CreateJobCardRequest {
  customer: {
    phone: string;
    name: string;
    email?: string | null;
    address?: string | null;
    fatherName?: string | null;
    customerType?: string | null;
    customerGstin?: string | null;
    pan?: string | null;
    pincode?: string | null;
    state?: string | null;
    stateCode?: string | null;
    billingAddress?: string | null;
    keyAccountNumber?: string | null;
  };
  vehicle: {
    regNumber: string;
    make?: string | null;
    model?: string | null;
    variant?: string | null;
    year?: number | null;
    fuelType?: string | null;
    color?: string | null;
    chassisNo?: string | null;
    insuranceCompany?: string | null;
    insuranceType?: string | null;
    insuranceExpiryDate?: string | null;
  };
  serviceType: string;
  kmIn: number;
  advisorName?: string | null;
  expectedDelivery?: string | null;
  customerComplaint?: string | null;
  customerPoNumber?: string | null;
  customerPoDate?: string | null;
  nextServiceDate?: string | null;
  specialObservations?: string | null;
}

export interface JobCardDetailsUpdate {
  customer?: {
    name?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    fatherName?: string | null;
    customerType?: string | null;
    customerGstin?: string | null;
    pan?: string | null;
    accountCode?: string | null;
    pincode?: string | null;
    state?: string | null;
    stateCode?: string | null;
    billingAddress?: string | null;
    keyAccountNumber?: string | null;
  };
  vehicle?: {
    model?: string | null;
    chassisNo?: string | null;
    engineNo?: string | null;
    insuranceCompany?: string | null;
    insuranceType?: string | null;
    insuranceExpiryDate?: string | null;
  };
  jobCard?: {
    customerPoNumber?: string | null;
    customerPoDate?: string | null;
    specialObservations?: string | null;
    placeOfSupply?: string | null;
    nextServiceDate?: string | null;
    warrantyExpired?: string | null;
    paymentMethod?: string | null;
    preparedBy?: string | null;
    externalJobCardNumber?: string | null;
  };
}

export interface DealerProfile {
  id?: number;
  dealerId?: number;
  legalName?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  district?: string;
  state?: string;
  stateCode?: string;
  pincode?: string;
  phone?: string;
  email?: string;
  pan?: string;
  gstin?: string;
  invoicePrefix?: string;
  jobCardPrefix?: string;
  courtCity?: string;
  authorisedSignatory?: string;
  updatedAt?: string;
}

export interface InvoiceDetailsUpdate {
  gatePassNumber?: string | null;
  gatePassDate?: string | null;
  irn?: string | null;
  ackNumber?: string | null;
  ackDate?: string | null;
  signedQr?: string | null;
}

// ── Inventory ─────────────────────────────────────────────────────────────────
export interface InventoryItem {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  price: number;
  category?: 'PART' | 'ANCILLARY' | string;
}
export interface InventoryImportRow {
  row: number;
  sku: string;
  name?: string;
  category?: string;
  oldQuantity?: number | null;
  newQuantity?: number | null;
  price?: number | null;
  status: 'NEW' | 'UPDATE' | 'UNCHANGED' | 'ERROR';
  message: string;
}
export interface InventoryImportResult {
  mode: 'add' | 'set';
  applied: boolean;
  rowsRead: number;
  added: number;
  updated: number;
  unchanged: number;
  errors: number;
  rows: InventoryImportRow[];
}

// ── Invoices ─────────────────────────────────────────────────────────────────
export interface InvoiceLineItem extends ItemTaxFields {
  id: number;
  lineNumber?: number;
  hsnCode?: string;
  partNumber?: string;
  description?: string;
  type?: string;
  quantity?: number;
  rate?: number;
  baseAmount?: number;
  discountAmount?: number;
  taxableAmount?: number;
  cgstRate?: number;
  cgstAmount?: number;
  sgstRate?: number;
  sgstAmount?: number;
  igstRate?: number;
  igstAmount?: number;
  totalAmount?: number;
}
export interface InvoiceDetail {
  id: number;
  invoiceNumber: string;
  invoiceDate?: string;
  originalJobCardNumber?: string;
  jobCardId?: number;
  dealerGstin?: string;
  dealerName?: string;
  serviceType?: string;
  paymentMethod?: string;
  vehicleRegNo?: string;
  chassisNo?: string;
  kms?: number;
  preparedBy?: string;
  partsNetTaxableAmount?: number;
  taxableAmount?: number;
  totalTaxAmount?: number;
  grandTotal?: number;
  adjustments?: number;
  igstAmount?: number;
  customerName?: string;
  customerFatherName?: string;
  customerAddress?: string;
  customerBillingAddress?: string;
  customerPincode?: string;
  customerState?: string;
  customerStateCode?: string;
  customerType?: string;
  keyAccountNumber?: string;
  customerPhone?: string;
  dealerAddress?: string;
  dealerStateCode?: string;
  courtCity?: string;
  customerPoNumber?: string;
  customerPoDate?: string;
  specialObservations?: string;
  gatePassNumber?: string;
  gatePassDate?: string;
  irn?: string;
  ackNumber?: string;
  ackDate?: string;
  signedQr?: string;
  lineItems: InvoiceLineItem[];
}

// ── Users ─────────────────────────────────────────────────────────────────────
export interface AppUser {
  id: number;
  name: string;
  email: string;
  phone?: string;
  role?: string;
}

// ── Stock ─────────────────────────────────────────────────────────────────────
export interface StockItem {
  id: number;
  partNumber: string;
  quantity: number;
  purchasePrice?: number;
  description: string;
  mrpPrice: number;
  uom: string;
  productGroup: string;
}

// ── Parts Catalogue ───────────────────────────────────────────────────────────
export interface Part {
  id: number;
  partNumber: string;
  description: string;
  mrpPrice: number;
  purchasePrice: number;
  uom: string;
  productGroup: string;
  hsnCode: string;
  taxSlab: string;
  brand?: string;
  scope?: 'GLOBAL' | 'PRIVATE';
  editable?: boolean;
}

export interface PartImportRow {
  row: number;
  partNumber: string;
  brand?: string;
  description?: string;
  mrpPrice?: number | null;
  purchasePrice?: number | null;
  status: 'NEW' | 'UPDATE' | 'UNCHANGED' | 'ERROR';
  message: string;
}
export interface PartImportResult {
  scope: 'GLOBAL' | 'PRIVATE';
  applied: boolean;
  rowsRead: number;
  added: number;
  updated: number;
  unchanged: number;
  errors: number;
  overrides: number;
  truncated: boolean;
  rows: PartImportRow[];
}

export interface ServiceCode {
  id: number;
  brand: string;
  code: string;
  description: string;
  appliesTo: string;
  category: string;
  codeType: string;
  status: string;
  labourAmount: number | null;
  lubricantCharges: number | null;
  extra: Record<string, string>;
  scope: 'GLOBAL' | 'PRIVATE';
  editable: boolean;
}

export interface ServiceCodeFacets {
  total: number;
  brands: string[];
  appliesTo: string[];
  categories: string[];
}

export interface ServiceCodeImportRow {
  row: number;
  code: string;
  brand?: string;
  description?: string;
  appliesTo?: string;
  labourAmount?: number | null;
  status: 'NEW' | 'UPDATE' | 'UNCHANGED' | 'ERROR';
  message: string;
}
export interface ServiceCodeImportResult {
  scope: 'GLOBAL' | 'PRIVATE';
  applied: boolean;
  rowsRead: number;
  added: number;
  updated: number;
  unchanged: number;
  errors: number;
  overrides: number;
  merged: number;
  truncated: boolean;
  rows: ServiceCodeImportRow[];
}

export interface PagedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  last: boolean;
  number: number;
}
