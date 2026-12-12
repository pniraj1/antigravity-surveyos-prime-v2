// ═══════════════════════════════════════════════════════════
// VEHICLE, DRIVER & POLICY TYPES
// Mirrors legacy Surveyor_V6_MASTER.html field structure
// ═══════════════════════════════════════════════════════════

import type { InsuredReportSettings } from './insured-report';
import type { FeeSchedule } from '@/lib/config/fee-schedule';
import type { Department } from './non-motor';
import type { NonMotorFeeSchedule } from '@/lib/non-motor/fee-bill';
import type { AppModule } from '@/lib/rights/rights';

export type FuelType = 'Petrol' | 'Diesel' | 'CNG' | 'LPG' | 'Electric' | 'Hybrid' | 'Petrol+CNG' | 'Petrol+LPG';

export type VehicleType = 'private' | 'comm-passenger' | 'comm-goods';

export type PolicyType =
  | 'Comprehensive'
  | 'Third Party'
  | 'Standalone OD'
  | 'Package'
  | 'Commercial Comprehensive'
  | 'Commercial TP';

export type DepreciationType = 'standard' | 'nil';

export type DLRelation = 'S/o' | 'D/o' | 'W/o';

export type DLVerificationStatus = 'verified' | 'photocopy' | 'not-available';

export interface VehicleDetails {
  registrationNumber: string;
  make: string;
  model: string;
  yearOfManufacture: number | null;
  chassisNumber: string;
  engineNumber: string;
  cubicCapacity: string;
  colour: string;
  bodyType: string;
  classOfVehicle: string;
  fuel: FuelType | string;
  dateOfRegistration: string; // ISO date
  hypothecation: string;
  fitnessNo: string;
  fitnessValidUpto: string; // ISO date
  route: string;
  grossWeight: number | null;
  unladenWeight: number | null;
  registeredLoadWeight: string;
  actualPayload: string;
  odometer: string;
  preAccidentCondition: string;
  registrationType: string;
  registeringAuthority: string;
  registrationValidUpTo: string; // ISO date
  rcEndorsement: string;
  seatingCapacity: string;
  passengersAtAccident?: string;
  passengerType?: string;
  goodsWeightAtAccident?: string;
  natureOfGoods?: string;
  fitnessType?: string;
  isCommercial: boolean;
  passengersContravention?: string;
  loadChallanNumber?: string;
  loadChallanDate?: string;
  detailsOfGoodsCarried?: string;
}

export interface DriverDetails {
  name: string;
  parentName: string;
  relationType: DLRelation;
  licenceType?: string; // e.g. MCWG, LMV-TR
  licenceNumber: string;
  dateOfBirth: string; // ISO date
  dateOfIssue: string; // ISO date
  address: string; // Added for AI mapping
  issuingAuthority: string;
  vehicleClasses: string;
  validityNonTransport: string; // ISO date
  validityTransport: string; // ISO date
  verificationStatus: DLVerificationStatus;
  invalidRemarks: string;
  badgeNumber: string;
  authorisedToDrive: string;
  verificationDate: string; // ISO date
  hazardousEndorsement: 'yes' | 'no' | ''; // surveyor-only, never AI-set
  hazardousEndorsementNote: string; // validity / free-text note, surveyor-only
}

export interface PolicyDetails {
  policyNumber: string;
  claimNumber: string;
  insurerName: string;
  insuredName: string;
  insuredAddress: string;
  insuredMobile: string;
  idv: string;
  policyType: PolicyType | string;
  periodFrom: string; // ISO date
  periodTo: string; // ISO date
  policyIssuingOffice: string;
  appointingOffice: string;
  hpaWith: string;
}

export interface AccidentDetails {
  dateAndTime: string; // ISO datetime-local
  placeOfAccident: string;
  causeOfAccident: string;
  dateOfSurvey: string; // ISO date
  /** HH:MM, 24-hour. Sibling of dateOfSurvey rather than a combined datetime,
   *  so existing stored dates and every formatDateDMY(dateOfSurvey) call site
   *  keep working unchanged. */
  timeOfSurvey: string;
  placeOfSurvey: string;
  policeStation: string;
  firNumber: string;
  firDate?: string;
  fireBrigadeReportNo?: string;
  pincode?: string;
  locationCode?: string;
  appointmentDate?: string;
  thirdPartyDetails: string;
  workshopName?: string;
  workshopAddress?: string;
  workshopPhone?: string;
  workshopFax?: string;
  workshopEmail?: string;
  remarks?: string; // Surveyor Remarks
}

export interface SurveyorProfile {
  name: string;
  qualifications: string;
  licenceNumber: string;
  licenceExpiry: string;
  iiislaNumber: string;
  code: string;
  categories: string;
  mobile: string;
  city?: string;
  state?: string;
  email: string;
  address: string;
  gstNumber: string;
  bankName: string;
  bankAccount: string;
  bankIFSC: string;
  bankBranch?: string;
  bankMICR?: string;
  panNumber: string;
  // ─── AI Configuration ─────────────────────────────────
  /** Which provider to use as primary */
  aiProvider: 'groq' | 'gemini' | 'nvidia';
  /** AI toggle on the scan screens: 'auto' = admin-ranked order; a provider = try it first, then the normal order. */
  preferredAI?: 'auto' | 'gemini' | 'groq' | 'nvidia' | 'ollama';
  /** Model dropdown pick within preferredAI; '' = any of that AI's models. */
  preferredModel?: string;
  /** Up to 3 Gemini API keys — rotated automatically on rate-limit/error */
  geminiApiKeys: string[];
  /** Up to 3 Groq API keys — rotated automatically on rate-limit/error */
  groqApiKeys: string[];
  /** Up to 3 NVIDIA NIM API keys — used as automatic 3rd-provider fallback */
  nvidiaApiKeys: string[];
  /** Up to 3 Ollama Cloud API keys — free vision fallback (Gemma 4), reached via proxy */
  ollamaApiKeys: string[];
  /** @deprecated — use geminiApiKeys[0]. Kept for backward-compat migration. */
  geminiApiKey: string;
  /** @deprecated — use groqApiKeys[0]. Kept for backward-compat migration. */
  groqApiKey: string;
  /** Optional model override for Gemini. Blank = developer default. */
  geminiModel?: string;
  /** Optional model override for Groq. Blank = developer default. */
  groqModel?: string;
  /** Optional model override for NVIDIA NIM. Blank = developer default. */
  nvidiaModel?: string;
  /** Insured Report (Premium) — admin-controlled feature gate */
  insuredReportSettings?: InsuredReportSettings;
  /** Legacy Google OAuth client id */
  googleClientId: string;
  /** Whether to automatically upload photos and documents to Drive */
  autoUploadDrive?: boolean;
  /** Override PDF extraction mode. 'auto' = smart detect (default). */
  aiDocMode?: 'auto' | 'text' | 'vision';
  /** Surveyor's personal IISLA fee-schedule override. Absent = follow the admin global schedule. */
  feeSchedule?: FeeSchedule;
  /** Admin global schedule version the surveyor has adopted/acknowledged (drives the adopt/keep prompt). */
  feeScheduleAckVersion?: string;
  /** Non-motor departments the surveyor has turned on. Absent/empty = motor only. */
  enabledDepartments?: Department[];
  /** Surveyor's personal non-motor (GIPSA) fee-schedule override. Absent = GIPSA fallback. */
  nonMotorFeeSchedule?: NonMotorFeeSchedule;
  /** Non-motor fee-bill extra charges the surveyor has typed before (name + amount), offered as suggestions. */
  savedFeeCharges?: { label: string; amount: number }[];
  /** Epoch ms the surveyor last opened the notification bell (unread = announcements newer than this). */
  notificationsLastSeen?: number;
  // ─── Subscription & Administrative ────────────────────
  /** Unique platform ID (e.g. SUS-1001) */
  surveyorId: string;
  /** Sequential counter for spot reports */
  spotSequence?: number;
  /** Last spot report number issued or manually edited — next number follows its format */
  lastSpotReportNo?: string;
  /** Last final report number issued or manually edited — next number follows its format */
  lastFinalReportNo?: string;
  /** Sequential counter for final/reinspection/billcheck reports */
  finalSequence?: number;
  /** Sequential counter for fee bills */
  feeSequence?: number;
  /** Current year for report numbering (auto-resets usually) */
  reportYear?: number;
  /** Current subscription lifecycle state */
  subscriptionStatus: 'active' | 'expired' | 'suspended' | 'pending' | 'trial' | 'readonly';
  /** ISO date string for subscription expiration, null for pending/unset accounts */
  subscriptionExpiry: string | null;
  /** Whether this user can manage other subscriptions */
  isAdmin: boolean;
  // ─── Trial & Subscription Lifecycle ────────────────────
  /** ISO date — set when admin approves signup (trial clock starts) */
  trialStartDate: string | null;
  /** ISO date — trialStartDate + 30 days */
  trialEndDate: string | null;
  /** ISO date — most recent confirmed payment */
  lastPaymentDate: string | null;
  // ─── Referral System ──────────────────────────────────
  /** Auto-generated referral code (e.g. "SUS-PNIRAJ") */
  referralCode: string;
  /** UID of the user who referred this surveyor */
  referredBy: string | null;
  /** Total number of successful referrals */
  referralCount: number;
  /** Total bonus days earned from referrals */
  referralBonusDays: number;
  // ─── Signature & Stamp ────────────────────────────────
  signatureDataUrl: string | null;
  stampDataUrl: string | null;
  /** Firm logo printed left of the name on every letterhead; synced like the stamp. */
  logoDataUrl?: string | null;
  // ─── Access Request ────────────────────────────────────
  /** Set to true once the surveyor submits the registration form */
  accessRequestSubmitted: boolean;
  /** IRDAI Licence number — submitted at registration, editable by surveyor */
  irdaiLicence: string;
  /** Set by admin when dismissing a request, shown to surveyor on re-submit form */
  dismissReason?: string;
  // ─── SurveyOS Sync Integration ────────────────────────────
  /** Bridge token stored after connecting SurveyOS Sync as a document drive. */
  syncBridgeToken?: string;

  /** Set when the surveyor accepted the terms; see lib/legal/versions.ts */
  consent?: {
    attestationVersion: string;
    termsVersion: string;
    privacyVersion: string;
    acceptedAt: string;
  };
  /** First-run onboarding progress (ISO strings). Never write undefined keys. */
  onboarding?: {
    welcomeDoneAt?: string;
    checklistHiddenAt?: string;
    reviewSeenAt?: string;
    reportSeenAt?: string;
    tipsSeen?: Partial<Record<string, string>>;
    tourDoneAt?: string;
  };
  /** ISO timestamp when SurveyOS Sync was connected; null if never. */
  syncConnectedAt?: string | null;
  // ─── Team / Organization Access ───────────────────────────
  /** Max assistants allowed (set by Master Admin only, default 0) */
  maxTeamSeats?: number;
  /** Departments the firm's plan includes (admin-only). Missing = all. */
  allowedModules?: AppModule[];
  /** Firm owner's choice: separate invoice numbers. Absent = off, the report number is the invoice number. */
  useInvoiceSeries?: boolean;
  /** List of assistant emails authorized to collaborate under this surveyor */
  teamEmails?: string[];
  /** Privacy toggle: hide fee bills, earnings & bank account from team members */
  hideEarningsFromTeam?: boolean;
}
