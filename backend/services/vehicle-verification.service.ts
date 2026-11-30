// backend/services/vehicle-verification.service.ts

export interface VehicleVerificationResult {
  plateValid: boolean;
  state: string;
  stateName: string;
  rtoCode: string;
  rtoOffice: string;
  vehicleSeries: string;
  isCommercialFormat: boolean;
  dlValid: boolean;
  dlState: string | null;
  dlIssueYear: string | null;
  regionMatch: boolean;
  trustScore: number; // 0 - 100
  trustLevel: "HIGH" | "MEDIUM" | "LOW";
  findings: string[];
  recommendations: string[];
}

// Indian State & Union Territory Codes
const STATE_NAMES: Record<string, string> = {
  UK: "Uttarakhand",
  UA: "Uttarakhand",
  DL: "Delhi",
  UP: "Uttar Pradesh",
  HP: "Himachal Pradesh",
  HR: "Haryana",
  PB: "Punjab",
  RJ: "Rajasthan",
  MP: "Madhya Pradesh",
  MH: "Maharashtra",
  KA: "Karnataka",
  TN: "Tamil Nadu",
  WB: "West Bengal",
  GJ: "Gujarat",
  BR: "Bihar",
  JH: "Jharkhand",
  CH: "Chandigarh",
};

// Uttarakhand RTO Registry
const UTTARAKHAND_RTOS: Record<string, string> = {
  "01": "Almora RTO",
  "02": "Bageshwar RTO",
  "03": "Champawat RTO",
  "04": "Nainital / Haldwani RTO",
  "05": "Pithoragarh RTO",
  "06": "Udham Singh Nagar (Rudrapur) RTO",
  "07": "Dehradun RTO (Garhwal Region)",
  "08": "Haridwar RTO",
  "09": "Tehri Garhwal RTO",
  "10": "Uttarkashi RTO",
  "11": "Chamoli (Gopeshwar) RTO",
  "12": "Pauri Garhwal RTO",
  "13": "Rudraprayag RTO",
  "14": "Rishikesh RTO",
  "15": "Kotdwar RTO",
  "16": "Vikasnagar RTO",
  "17": "Roorkee RTO",
  "18": "Kashipur RTO",
  "19": "Ramnagar RTO",
  "20": "Ranikhet RTO",
};

/**
 * Clean and standardize an Indian license plate
 * e.g. "UK-07-AY-1080" -> "UK07AY1080"
 */
export function sanitizeLicensePlate(plate: string): string {
  return String(plate || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/**
 * 100% Free Automated Vehicle & Driver Verification Engine
 */
export function verifyAmbulanceData(params: {
  licensePlate: string;
  drivingLicenseNumber?: string | null;
  region: string;
  driverName: string;
  hasDLDocument: boolean;
  hasRCDocument: boolean;
  hasPhoto: boolean;
  equipmentCount: number;
}): VehicleVerificationResult {
  const cleanPlate = sanitizeLicensePlate(params.licensePlate);
  const cleanRegion = (params.region || "").toLowerCase().trim();

  const findings: string[] = [];
  const recommendations: string[] = [];
  let score = 0;

  // 1. Analyze License Plate Structure
  // Standard format: State(2) + RTO(2) + Optional Series(1-3) + Number(4)
  const plateRegex = /^([A-Z]{2})([0-9]{2})([A-Z]{0,3})([0-9]{4})$/;
  const match = cleanPlate.match(plateRegex);

  let state = "";
  let stateName = "Unknown State";
  let rtoCode = "";
  let rtoOffice = "General Regional Transport Office";
  let vehicleSeries = "";
  let plateValid = false;
  let isCommercialFormat = false;
  let regionMatch = false;

  if (match) {
    plateValid = true;
    state = match[1];
    rtoCode = match[2];
    vehicleSeries = match[3] || "";
    stateName = STATE_NAMES[state] || `${state} State`;

    if (state === "UK" || state === "UA") {
      rtoOffice = UTTARAKHAND_RTOS[rtoCode] || `Uttarakhand RTO Code ${rtoCode}`;
    }

    score += 25;
    findings.push(`Valid HSRP registration plate format for ${stateName} (${rtoOffice}).`);

    // Commercial series check (commonly T, Y, Z, PA, etc.)
    if (vehicleSeries.includes("T") || vehicleSeries.includes("Y") || vehicleSeries.includes("P") || vehicleSeries.includes("Z") || vehicleSeries.includes("A")) {
      isCommercialFormat = true;
      score += 10;
      findings.push(`Vehicle series '${vehicleSeries}' indicates commercial / passenger transport allocation.`);
    }

    // Check if RTO office matches claimed operating region
    if (rtoOffice.toLowerCase().includes(cleanRegion) || cleanRegion.includes(rtoOffice.toLowerCase().split(" ")[0])) {
      regionMatch = true;
      score += 15;
      findings.push(`RTO location (${rtoOffice}) perfectly matches driver's operating region (${params.region}).`);
    } else {
      findings.push(`Vehicle registered under ${rtoOffice}, operating in ${params.region} (inter-district permit required).`);
    }
  } else {
    findings.push(`License plate '${params.licensePlate}' does not strictly match standard HSRP format.`);
    recommendations.push("Confirm physical plate number from uploaded RC document.");
  }

  // 2. Analyze Driving License Format
  let dlValid = false;
  let dlState: string | null = null;
  let dlIssueYear: string | null = null;

  if (params.drivingLicenseNumber) {
    const cleanDL = params.drivingLicenseNumber.toUpperCase().replace(/[^A-Z0-9]/g, "");
    // Standard format: State(2) + 2 digits RTO + 4 digits Year + 7 digits (Total ~15-16 chars)
    const dlRegex = /^([A-Z]{2})([0-9]{2})([0-9]{4})([0-9]{7})$/;
    const dlMatch = cleanDL.match(dlRegex);

    if (dlMatch) {
      dlValid = true;
      dlState = STATE_NAMES[dlMatch[1]] || dlMatch[1];
      dlIssueYear = dlMatch[3];
      score += 20;
      findings.push(`Standard SARATHI DL format detected issued in ${dlState} (Year ${dlIssueYear}).`);
    } else if (cleanDL.length >= 10) {
      dlValid = true;
      score += 15;
      findings.push("Driving license number recorded with valid alphanumeric length.");
    }
  } else {
    recommendations.push("Request driver to provide their official SARATHI Driving License Number.");
  }

  // 3. Document Proof Checks
  if (params.hasRCDocument) {
    score += 10;
    findings.push("Official Vehicle Registration Certificate (RC) attached.");
  } else {
    recommendations.push("Uploaded RC document missing. Request driver to attach vehicle RC.");
  }

  if (params.hasDLDocument) {
    score += 10;
    findings.push("Government Driving License copy attached.");
  } else {
    recommendations.push("Driving License document missing.");
  }

  if (params.hasPhoto) {
    score += 5;
    findings.push("Vehicle exterior & interior photo attached for visual inspection.");
  }

  // 4. Medical Equipment Readiness
  if (params.equipmentCount >= 4) {
    score += 5;
    findings.push(`Comprehensive emergency equipment package declared (${params.equipmentCount} items).`);
  }

  // Cap score
  const finalScore = Math.min(100, Math.max(0, score));
  const trustLevel: "HIGH" | "MEDIUM" | "LOW" =
    finalScore >= 80 ? "HIGH" : finalScore >= 50 ? "MEDIUM" : "LOW";

  if (finalScore >= 80) {
    recommendations.unshift("Eligible for Fast-Track Super Admin Approval.");
  } else if (finalScore < 50) {
    recommendations.push("Manual phone verification recommended before granting SOS dispatch privileges.");
  }

  return {
    plateValid,
    state,
    stateName,
    rtoCode,
    rtoOffice,
    vehicleSeries,
    isCommercialFormat,
    dlValid,
    dlState,
    dlIssueYear,
    regionMatch,
    trustScore: finalScore,
    trustLevel,
    findings,
    recommendations,
  };
}
