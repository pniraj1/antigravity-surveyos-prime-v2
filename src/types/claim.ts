// ═══════════════════════════════════════════════════════════
// MASTER CLAIM DATA INTERFACE
// The single source of truth for all claim state.
// This structure must be able to perfectly reconstruct
// the entire UI state from a serialized JSON file.
// See: SURVEYOS_V2_MASTER_BOOK.md Chapter 6, Section 4
// ═══════════════════════════════════════════════════════════

import type { Walkround } from '@/lib/scan-import/walkround';
import type { ScanChase } from '@/lib/scan-import/manifest';
import type { VehicleDetails, DriverDetails, PolicyDetails, AccidentDetails, VehicleType, DepreciationType } from './vehicle';
import type { AssessmentRow, SpotDamageRow, SpotSurveyDetails, ReinspectionDetails, FeeBill, PhotoItem, PhotoLayout, BillCheckDetails, ExtraBillItem, ValuationDetails, DocumentAnnexureOptions } from './assessment';
import { DEFAULT_REINSPECTION_REMARKS } from './assessment';
import type { SurveyType } from './report';
import type { InsuredReportDraft, InsuredReportStages } from '@/types/insured-report';
import type { ClaimDocument, DocType, UploadSet } from './documents';
import { DEFAULT_DOCUMENT_ANNEXURE_OPTIONS } from '@/lib/photos/document-annexure';

/** Report kinds whose print time is recorded for claim progress. */
export type PrintedKind = DocType | 'spotReport';

// ─── Report Settings ───────────────────────────────────
/**
 * Controls font density across all report formats (HTML/PDF/Word).
 * - compact   : Current default. Matches existing tight layout exactly.
 * - standard  : Slightly larger — comfortable for screen reading.
 * - large-print: Maximum readability for client-facing sharing.
 */
export type FontScale = 'compact' | 'standard' | 'large-print';

/** An item missing from the vehicle at inspection (total loss), deducted from IDV. */
export interface MissingItem { id: string; description: string; amount: number }

export interface ReportSettings {
  fontScale: FontScale;
}

/**
 * A surveyor's answer to one reconciliation conflict.
 *
 * The Hub exists because the AI found documents that disagree and cannot judge
 * which is right. Recording the answer is what lets a resolved conflict stop
 * being counted — without this, conflicts are derived purely from source
 * disagreement, which the surveyor cannot change, so the count never drops.
 */
export interface ReconciliationDecision {
  /** The value the surveyor chose. */
  value: string;
  /** Document it came from: 'rc' | 'policy' | 'dl' | 'claim' | 'fir' | 'fitness' | … */
  source: string;
  decidedAt: string;
  /**
   * Fingerprint of the source values at decision time. If a document is
   * re-scanned and now reads differently — or a new document adds another
   * opinion — this no longer matches and the field returns to the Hub.
   */
  sourcesSeen: string;
}

export type YesNo = 'yes' | 'no';

/** What the AI read off the policy schedule — a suggestion only, never an answer. */
export interface PolicyAiRead {
  nilDep?: YesNo;
  imt23?: YesNo;
  consumables?: YesNo;
  compulsoryExcess?: number;
  voluntaryExcess?: number;
}

/** Surveyor's policy check. Answers are set only by the surveyor; aiRead is advisory. */
export interface PolicyCheck {
  nilDep?: YesNo;
  imt23?: YesNo | 'na';
  consumables?: YesNo;
  excessConfirmed?: boolean;
  aiRead?: PolicyAiRead;
}

export interface PhoneVideo { name: string; kind: 'spot' | 'final' | 'ri'; seconds: number; takenAt: string; sound: boolean; driveId?: string }

export interface ClaimData {
  /** Unique claim identifier */
  id: string;
  /** Firebase UID of the user who owns this claim */
  ownerId?: string;
  /** Creation timestamp */
  createdAt: string; // ISO
  /** Last modified timestamp */
  updatedAt: string; // ISO
  /** Cloud generation this claim is based on. Bumped only by a successful
   *  cloud write or a pull — never by local edits. Missing/legacy = 0. */
  version?: number;

  // ─── Claim Classification ──────────────────────────
  surveyType: SurveyType;
  vehicleType: VehicleType;
  depreciationType: DepreciationType;
  /**
   * Apply IRDAI GR-9 paint material depreciation on this claim.
   *
   * Absent means off, so no claim already stored changes. `createBlankClaim` sets it
   * true, and `paintMaterialRate` additionally requires a standard-depreciation
   * policy — under nil dep there is no material deduction at all.
   */
  applyPaintMaterialDep?: boolean;
  /** Material share of a consolidated painting charge. GR-9 default: 25. */
  paintMaterialPercent?: number;
  /** Depreciation on that material. GR-9 default: 50. */
  paintMaterialDepPercent?: number;
  /** Whether the spot survey phase is finalized */
  isSpotCompleted: boolean;
  /** Whether the final survey report is fully completed */
  isCompleted: boolean;
  /** Whether this claim is active (false = archived/inactive) */
  isActive: boolean;

  // ─── Report Metadata ───────────────────────────────
  reportNo: string;
  reportDate: string; // ISO date

  // ─── Core Data Sections ────────────────────────────
  vehicle: VehicleDetails;
  driver: DriverDetails;
  policy: PolicyDetails;
  accident: AccidentDetails;

  // ─── Assessment Engine ─────────────────────────────
  assessmentRows: AssessmentRow[];

  // ─── Spot Survey ───────────────────────────────────
  spotDetails: SpotSurveyDetails;
  spotDamageRows: SpotDamageRow[];

  // ─── Reinspection ──────────────────────────────────
  reinspection: ReinspectionDetails;

  // ─── Fee Bill ──────────────────────────────────────
  feeBill: FeeBill;

  /** Undefined on older claims and on new ones until the surveyor/AI touches it ("0 of 4"). */
  policyCheck?: PolicyCheck;

  // ─── Valuation / Break-in Inspection ──────────────
  valuationDetails: ValuationDetails;

  // ─── Bill Check Report ─────────────────────────────
  billCheck: BillCheckDetails;
  /** Items present in the final workshop bill that did not match any assessment row */
  extraBillItems?: ExtraBillItem[];

  // ─── Document Verification Statuses (Main Claim) ───
  documentVerification: {
    rc: { status: string; detail: string };
    dl: { status: string; detail: string };
    permit: { status: string; detail: string };
    loadChallan: { status: string; detail: string };
    fitness: { status: string; detail: string };
    fireReport: { status: string; detail: string };
    fir: { status: string; detail: string };
  };

  // ─── Photo Sheet ───────────────────────────────────
  photos: PhotoItem[];
  photoLayout: PhotoLayout;
  photoLandscape: boolean;

  // ─── Document Annexure ─────────────────────────────
  /** Undefined on claims created before the annexure existed — always read
   *  through resolveAnnexureOptions(), never directly. */
  documentAnnexure?: DocumentAnnexureOptions;

  // ─── Total Loss Settlement ─────────────────────────
  /**
   * Surveyor-confirmed flag. System may SUGGEST this when Assessment > 75% IDV,
   * but the surveyor must explicitly enable it via the toggle in the Report tab.
   * Defaults to false / undefined on older claims.
   */
  isTotalLoss?: boolean;
  /** Cash loss settlement (no repair bills, no GST). Undefined = off. `notionalPercent` null = not entered yet. */
  cashLoss?: { enabled: boolean; notionalPercent: number | null };
  /**
   * Only populated when the surveyor has enabled Total Loss mode.
   * The 4 values feed the UIIC 4-way liability comparison table.
   */
  totalLossDetails?: {
    salvageWithRC: number;
    salvageWithoutRC: number;
    towingExpenses: number;
    workshopRent: number;
    /** Items missing from the vehicle, deducted from IDV in the comparison. */
    missingItems?: MissingItem[];
    remarks: string;
  };

  // ─── Report Settings ───────────────────────────────
  /**
   * Per-claim font scale preference.
   * Stored here so each claim can have its own density.
   * Falls back to 'compact' on old claims that predate this field.
   */
  reportSettings?: ReportSettings;
  /** Free-text narrative shown above the assessment sheet in the Final Survey report. Empty = auto-composed default. */
  reportPreamble?: string;
  /** Free text the surveyor dictates on the Site screen (keyboard mic). "Fill
   *  fields from notes" reads it; it is kept as the record of what was said. */
  siteNotes?: string;

  // ─── AI Extraction Cache ───────────────────────────
  extractedData: Record<string, unknown>;

  /** Keyed by field path, e.g. "vehicle.engineNumber". Written only by the Reconciliation Hub. */
  reconciliationDecisions?: Record<string, ReconciliationDecision>;

  /**
   * Ids of validity advisories the surveyor has dismissed, e.g. "dl-transport".
   * A list rather than a boolean per advisory so the remaining call sites
   * (fitness, permit, policy period) need no further schema change.
   */
  dismissedAdvisories?: string[];

  // ─── Google Drive ──────────────────────────────────
  gDriveFolderId: string | null;

  // ─── Claim Documents ───────────────────────────────
  /** Typed index of this claim's files; bytes live in the surveyor's folder. Undefined on old claims. */
  documents?: Record<string, ClaimDocument>;
  /** Folder name under the surveyor's root, fixed at the first write (spec D2). */
  documentsFolder?: string;
  portalFlow?: 'nontieup' | 'kia' | 'maruti' | 'claimsurvey';
  /** Key `${portal}-${flow}` → ids of boxes the surveyor marked not needed. */
  notNeededBoxes?: Record<string, string[]>;
  uploadSet?: UploadSet;
  /** Last SurveyOS Scan import: phone note values already decided, so a re-import never re-asks. */
  scanImport?: { at: string; decided: Record<string, string>; recordings?: Record<string, { readAt: string; name: string; result: Walkround; appliedAt?: string }> };
  /** Site videos Scan has sent to the claim's Drive `Videos/` folder; listed from the manifest, played from Drive. */
  phoneVideos?: PhoneVideo[];
  /** Scan's Drive claim id (manifest `claimId`); a different id on a later import is a conflict. */
  scanClaimId?: string;
  /** ISO time the surveyor marked the claim completed (synced to Scan as Done); undefined while open. */
  completedAt?: string;
  /** ISO time of the last Mark completed / Reopen (Scan's status file `statusAt`). */
  statusChangedAt?: string;
  /** Claim progress: ISO time each report was last printed (recorded by the print buttons). */
  printedAt?: Partial<Record<PrintedKind, string>>;
  /** Claim progress: ISO time the surveyor marked the papers couriered. */
  courieredAt?: string;
  /** Claim progress: ISO time the surveyor marked the files uploaded to the insurer portal. */
  portalUploadedAt?: string;
  /** Claim progress: surveyor says a reinspection is needed (makes that step count). */
  reinspectionNeeded?: boolean;
  /** Claim progress: free-text reason the claim is on hold. */
  heldNote?: string;
  /** Claim progress: step id → ISO time the surveyor marked that step done by hand. Overrides the data check. */
  stepsDoneAt?: Record<string, string>;
  /** ISO time this claim's Drive folders were moved to the Drive trash (Settings > Drive cleanup). The claim stays in Prime. */
  driveTrashedAt?: string;
  /** Last imported Scan chase state (contacts, slot states, ask log). */
  scanChase?: ScanChase & { importedAt: string };

  // ─── Telemetry ─────────────────────────────────────
  telemetrySent: boolean;

  // ─── Insured Reports ───────────────────────────────
  insuredReportPreliminary?: InsuredReportDraft;
  insuredReportFinal?: InsuredReportDraft;
  insuredReportStages?: InsuredReportStages;
}

// ─── Factory: Create a blank claim ──────────────────────
export function createBlankClaim(
  surveyType: SurveyType = 'final',
  vehicleType: VehicleType = 'private'
): ClaimData {
  const now = new Date().toISOString();
  const id = `claim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    createdAt: now,
    updatedAt: now,
    surveyType,
    vehicleType,
    depreciationType: 'standard',
    applyPaintMaterialDep: true,
    isSpotCompleted: false,
    isCompleted: false,
    isActive: true,
    reportNo: '',
    reportDate: now.split('T')[0],

    vehicle: {
      registrationNumber: '',
      make: '',
      model: '',
      yearOfManufacture: null,
      chassisNumber: '',
      engineNumber: '',
      cubicCapacity: '',
      colour: '',
      bodyType: '',
      classOfVehicle: '',
      fuel: '',
      dateOfRegistration: '',
      hypothecation: '',
      fitnessNo: '',
      fitnessValidUpto: '',
      route: '',
      grossWeight: null,
      unladenWeight: null,
      registeredLoadWeight: '',
      actualPayload: '',
      odometer: '',
      preAccidentCondition: '',
      registrationType: '',
      registeringAuthority: '',
      registrationValidUpTo: '',
      rcEndorsement: '',
      seatingCapacity: '',
      passengersAtAccident: '',
      passengerType: '',
      goodsWeightAtAccident: '',
      natureOfGoods: '',
      fitnessType: 'NORMAL',
      isCommercial: false,
      passengersContravention: '',
      loadChallanNumber: '',
      loadChallanDate: '',
      detailsOfGoodsCarried: '',
    },

    driver: {
      name: '',
      parentName: '',
      relationType: 'S/o',
      licenceType: '',
      licenceNumber: '',
      dateOfBirth: '',
      dateOfIssue: '',
      address: '',
      issuingAuthority: '',
      vehicleClasses: '',
      validityNonTransport: '',
      validityTransport: '',
      verificationStatus: 'verified',
      invalidRemarks: '',
      badgeNumber: '',
      authorisedToDrive: 'YES',
      verificationDate: '',
      hazardousEndorsement: '',
      hazardousEndorsementNote: '',
    },

    policy: {
      policyNumber: '',
      claimNumber: '',
      insurerName: '',
      insuredName: '',
      insuredAddress: '',
      insuredMobile: '',
      idv: '',
      policyType: '',
      periodFrom: '',
      periodTo: '',
      policyIssuingOffice: '',
      appointingOffice: '',
      hpaWith: '',
    },

    accident: {
      dateAndTime: '',
      placeOfAccident: '',
      causeOfAccident: '',
      dateOfSurvey: '',
      timeOfSurvey: '',
      placeOfSurvey: '',
      policeStation: '',
      firNumber: '',
      firDate: '',
      fireBrigadeReportNo: '',
      pincode: '',
      locationCode: '',
      appointmentDate: '',
      workshopName: '',
      workshopAddress: '',
      workshopPhone: '',
      workshopFax: '',
      workshopEmail: '',
      remarks: '',
      thirdPartyDetails: '',
    },

    assessmentRows: [],

    spotDetails: {
      reportNo: '',
      reportDate: '',
      allotmentDate: '',
      surveyDatetime: '',
      tpInvolved: 'no',
      policeReported: 'no',
      panchanama: 'no',
      damageSeverity: 'moderate',
      airbags: 'no',
      drivable: 'yes',
      comments: '',
      repairs: '',
      enclosures: '',
      permitNo: '',
      permitType: '',
      permitFrom: '',
      permitTo: '',
      natureOfPermit: '',
      areaOfOperation: '',
      fitnessType: '',
      authNo: '',
      authValid: '',
      verificationFlags: {
        rc: '',
        dl: '',
        permit: '',
        fitness: '',
        loadChallan: '',
        fireReport: '',
        fir: '',
      },
      gvw: null,
      ulw: null,
      loadCapacity: null,
      actualLoad: null,
      flagOverload: false,
      challanNo: '',
      challanDate: '',
      loadDesc: '',
      loadOrigin: '',
      loadDest: '',
      repairWorkshop: '',
    },

    spotDamageRows: [],

    reinspection: {
      refNo: '',
      date: '',
      surveyRef: '',
      surveyDate: '',
      placeOfSurvey: '',
      repairQuality: 'satisfactory',
      vehicleCondition: 'roadworthy',
      salvageStatus: 'na',
      observations: DEFAULT_REINSPECTION_REMARKS,
      riAppointmentDate: '',
      // Left unset on purpose. This is a certification the surveyor makes in
      // the Reinspection tab, so seeding it here asserted it on every claim.
      repairAuthDate: '',
      estCompletionDate: '',
      actualCompletionDate: '',
      parts: [],
    },

    feeBill: {
      billDate: '',
      professionalFee: 0,
      riFee: 0,
      travelExpenses: 0,
      travelNote: '',
      distanceKm: 0,
      ratePerKm: 0,
      tollCharges: 0,
      tollNote: '',
      photosCount: 0,
      photoRate: 0,
      postalCharges: 0,
      haltageCharges: 0,
      includeGST: false,
      advanceReceipt: '',
      cashReceived: '',
      salvageValue: 0,
      lessExcess: 0,
      compulsoryExcess: 0,
      voluntaryExcess: 0,
      towingCharges: 0,
      feePaid: false,
    },

    valuationDetails: {
      inspectionDate: '',
      inspectionPlace: '',
      odometer: '',
      chassis: '',
      engineTransmission: '',
      suspension: '',
      seats: '',
      electricals: '',
      batteryMake: '',
      batteryCondition: '',
      tyreCount: '',
      stepneyCount: '',
      tyreMake: '',
      tyreCondition: '',
      glassCondition: '',
      panelRows: [],
      toName: '',
      toAddress: '',
      isInsurable: true,
      coverRecommendation: '',
      documentVerificationNote: '',
      enclosures: '',
      remarks: '',
    },

    billCheck: {
      billNo: '',
      billDate: '',
      billTotal: 0,
      billCheckDate: '',
    },
    extraBillItems: [],

    documentVerification: {
      rc: { status: 'NO', detail: '' },
      dl: { status: 'NO', detail: '' },
      permit: { status: 'NO', detail: '' },
      loadChallan: { status: 'NO', detail: '' },
      fitness: { status: 'NO', detail: '' },
      fireReport: { status: 'NO', detail: '' },
      fir: { status: 'NO', detail: '' },
    },

    photos: [],
    photoLayout: 6,
    photoLandscape: false,
    documentAnnexure: { ...DEFAULT_DOCUMENT_ANNEXURE_OPTIONS },
    isTotalLoss: false,
    totalLossDetails: {
      salvageWithRC: 0,
      salvageWithoutRC: 0,
      towingExpenses: 0,
      workshopRent: 0,
      remarks: 'NOTE: Since the assessed repair cost is substantial relative to the IDV, the settlement comparison is provided above for the insurer\'s final decision.'
    },
    reportSettings: { fontScale: 'compact' },
    reportPreamble: '',
    extractedData: {},
    reconciliationDecisions: {},
    gDriveFolderId: null,
    telemetrySent: false,
  };
}
