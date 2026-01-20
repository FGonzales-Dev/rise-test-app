import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { INDIA_THRESHOLDS, type IndiaKYCLevel } from "@/lib/compliance/indiaComplianceEngine";
import { CheckCircle2, AlertCircle, Upload, FileText } from "lucide-react";

interface IndiaKYCFormProps {
  level: IndiaKYCLevel;
  onSubmit: (data: IndiaKYCData) => void;
  onLevelChange?: (level: IndiaKYCLevel) => void;
  loading?: boolean;
}

export interface IndiaKYCData {
  level: IndiaKYCLevel;
  fullName: string;
  dateOfBirth: string;
  gender: "M" | "F" | "O";
  // Level 1: PAN & Aadhaar
  panNumber?: string;
  aadhaarNumber?: string;
  // Level 2+: Address & Bank
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  pincode?: string;
  ifscCode?: string;
  accountNumber?: string;
  proofOfAddress?: string;
  // Level 3: Enhanced
  occupation?: string;
  employer?: string;
  annualIncome?: string;
  sourceOfFunds?: string;
}

const INDIA_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"
];

// PAN format: 5 letters + 4 digits + 1 letter (e.g., ABCDE1234F)
const validatePAN = (pan: string): { valid: boolean; error?: string } => {
  const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
  if (!pan) return { valid: false, error: "PAN is required" };
  if (pan.length !== 10) return { valid: false, error: "PAN must be 10 characters" };
  if (!panRegex.test(pan)) return { valid: false, error: "Invalid PAN format (e.g., ABCDE1234F)" };
  return { valid: true };
};

// Aadhaar format: 12 digits, cannot start with 0 or 1
const validateAadhaar = (aadhaar: string): { valid: boolean; error?: string } => {
  const cleanAadhaar = aadhaar.replace(/\s/g, "");
  if (!cleanAadhaar) return { valid: false, error: "Aadhaar is required" };
  if (cleanAadhaar.length !== 12) return { valid: false, error: "Aadhaar must be 12 digits" };
  if (!/^\d+$/.test(cleanAadhaar)) return { valid: false, error: "Aadhaar must contain only digits" };
  if (/^[01]/.test(cleanAadhaar)) return { valid: false, error: "Aadhaar cannot start with 0 or 1" };
  return { valid: true };
};

// IFSC format: 4 letters + 0 + 6 alphanumeric (e.g., SBIN0001234)
const validateIFSC = (ifsc: string): { valid: boolean; error?: string } => {
  const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
  if (!ifsc) return { valid: false, error: "IFSC is required" };
  if (ifsc.length !== 11) return { valid: false, error: "IFSC must be 11 characters" };
  if (!ifscRegex.test(ifsc)) return { valid: false, error: "Invalid IFSC format (e.g., SBIN0001234)" };
  return { valid: true };
};

const formatAadhaar = (value: string): string => {
  const digits = value.replace(/\D/g, "").slice(0, 12);
  if (digits.length <= 4) return digits;
  if (digits.length <= 8) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8)}`;
};

export const IndiaKYCForm = ({ level, onSubmit, onLevelChange, loading }: IndiaKYCFormProps) => {
  const [formData, setFormData] = useState<Partial<IndiaKYCData>>({
    level,
    gender: "M",
  });
  const [panValidation, setPanValidation] = useState<{ valid: boolean; error?: string } | null>(null);
  const [aadhaarValidation, setAadhaarValidation] = useState<{ valid: boolean; error?: string } | null>(null);
  const [ifscValidation, setIfscValidation] = useState<{ valid: boolean; error?: string } | null>(null);

  const handlePanChange = (value: string) => {
    const upperValue = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    setFormData({ ...formData, panNumber: upperValue });
    if (upperValue.length === 10) {
      setPanValidation(validatePAN(upperValue));
    } else {
      setPanValidation(null);
    }
  };

  const handleAadhaarChange = (value: string) => {
    const formatted = formatAadhaar(value);
    setFormData({ ...formData, aadhaarNumber: formatted });
    const clean = formatted.replace(/\s/g, "");
    if (clean.length === 12) {
      setAadhaarValidation(validateAadhaar(clean));
    } else {
      setAadhaarValidation(null);
    }
  };

  const handleIfscChange = (value: string) => {
    const upperValue = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
    setFormData({ ...formData, ifscCode: upperValue });
    if (upperValue.length === 11) {
      setIfscValidation(validateIFSC(upperValue));
    } else {
      setIfscValidation(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData as IndiaKYCData);
  };

  const getLevelLimitDisplay = (lvl: IndiaKYCLevel) => {
    switch (lvl) {
      case "level_1":
        return `₹${(INDIA_THRESHOLDS.TIER_1_MONTHLY_MAX_INR / 100000).toFixed(0)} Lakh/mo (~$6,000 USD)`;
      case "level_2":
        return `₹${(INDIA_THRESHOLDS.TIER_2_MONTHLY_MAX_INR / 100000).toFixed(0)} Lakh/mo (~$12,000 USD)`;
      case "level_3":
        return "No limit";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>India KYC Verification</span>
          <Badge variant="outline" className="text-sm font-normal">
            {level === "level_1" && "Basic"}
            {level === "level_2" && "Standard"}
            {level === "level_3" && "Enhanced"}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Level Selection */}
          <div className="space-y-2">
            <Label>KYC Level</Label>
            <Select 
              value={level} 
              onValueChange={(v) => onLevelChange?.(v as IndiaKYCLevel)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="level_1">
                  Level 1 - Basic ({getLevelLimitDisplay("level_1")})
                </SelectItem>
                <SelectItem value="level_2">
                  Level 2 - Standard ({getLevelLimitDisplay("level_2")})
                </SelectItem>
                <SelectItem value="level_3">
                  Level 3 - Enhanced ({getLevelLimitDisplay("level_3")})
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Basic Info */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name (as per PAN) *</Label>
              <Input
                id="fullName"
                value={formData.fullName || ""}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder="As shown on PAN card"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dob">Date of Birth *</Label>
              <Input
                id="dob"
                type="date"
                value={formData.dateOfBirth || ""}
                onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Gender *</Label>
              <Select 
                value={formData.gender} 
                onValueChange={(v) => setFormData({ ...formData, gender: v as "M" | "F" | "O" })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="M">Male</SelectItem>
                  <SelectItem value="F">Female</SelectItem>
                  <SelectItem value="O">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* PAN & Aadhaar Verification */}
          <div className="border-t pt-4">
            <h4 className="font-medium mb-4 flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Identity Verification
            </h4>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="pan">PAN Number *</Label>
                <Input
                  id="pan"
                  value={formData.panNumber || ""}
                  onChange={(e) => handlePanChange(e.target.value)}
                  placeholder="ABCDE1234F"
                  maxLength={10}
                  required
                />
                {panValidation && (
                  <div className="flex items-center gap-2 text-sm">
                    {panValidation.valid ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        <span className="text-green-600">Valid PAN format</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-4 w-4 text-red-500" />
                        <span className="text-red-500">{panValidation.error}</span>
                      </>
                    )}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Permanent Account Number issued by Income Tax Department
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="aadhaar">Aadhaar Number *</Label>
                <Input
                  id="aadhaar"
                  value={formData.aadhaarNumber || ""}
                  onChange={(e) => handleAadhaarChange(e.target.value)}
                  placeholder="1234 5678 9012"
                  maxLength={14}
                  required
                />
                {aadhaarValidation && (
                  <div className="flex items-center gap-2 text-sm">
                    {aadhaarValidation.valid ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        <span className="text-green-600">Valid Aadhaar format</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-4 w-4 text-red-500" />
                        <span className="text-red-500">{aadhaarValidation.error}</span>
                      </>
                    )}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  12-digit Unique Identification Number
                </p>
              </div>
            </div>
          </div>

          {/* Level 2+: Address & Bank Details */}
          {(level === "level_2" || level === "level_3") && (
            <>
              <div className="border-t pt-4">
                <h4 className="font-medium mb-4">Address Details</h4>
                <div className="grid gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="addressLine1">Address Line 1 *</Label>
                    <Input
                      id="addressLine1"
                      value={formData.addressLine1 || ""}
                      onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })}
                      placeholder="House/Flat No., Building Name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="addressLine2">Address Line 2</Label>
                    <Input
                      id="addressLine2"
                      value={formData.addressLine2 || ""}
                      onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
                      placeholder="Street, Locality"
                    />
                  </div>
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="city">City *</Label>
                      <Input
                        id="city"
                        value={formData.city || ""}
                        onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                        placeholder="City"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>State *</Label>
                      <Select 
                        value={formData.state} 
                        onValueChange={(v) => setFormData({ ...formData, state: v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select state" />
                        </SelectTrigger>
                        <SelectContent>
                          {INDIA_STATES.map((state) => (
                            <SelectItem key={state} value={state}>{state}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pincode">PIN Code *</Label>
                      <Input
                        id="pincode"
                        value={formData.pincode || ""}
                        onChange={(e) => setFormData({ ...formData, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                        placeholder="6-digit PIN"
                        maxLength={6}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t pt-4">
                <h4 className="font-medium mb-4">Bank Account Details</h4>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="ifsc">IFSC Code *</Label>
                    <Input
                      id="ifsc"
                      value={formData.ifscCode || ""}
                      onChange={(e) => handleIfscChange(e.target.value)}
                      placeholder="SBIN0001234"
                      maxLength={11}
                    />
                    {ifscValidation && (
                      <div className="flex items-center gap-2 text-sm">
                        {ifscValidation.valid ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                            <span className="text-green-600">Valid IFSC format</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-4 w-4 text-red-500" />
                            <span className="text-red-500">{ifscValidation.error}</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="accountNumber">Account Number *</Label>
                    <Input
                      id="accountNumber"
                      value={formData.accountNumber || ""}
                      onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value.replace(/\D/g, "") })}
                      placeholder="Bank account number"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="proofOfAddress" className="flex items-center gap-2">
                  <Upload className="h-4 w-4" />
                  Proof of Address
                </Label>
                <Input
                  id="proofOfAddress"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setFormData({ ...formData, proofOfAddress: e.target.files?.[0]?.name })}
                />
                <p className="text-xs text-muted-foreground">
                  Aadhaar card, Passport, Voter ID, Utility Bill, or Bank Statement (max 3 months old)
                </p>
              </div>
            </>
          )}

          {/* Level 3: Enhanced Due Diligence */}
          {level === "level_3" && (
            <>
              <div className="border-t pt-4">
                <h4 className="font-medium mb-4">Enhanced Due Diligence</h4>
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Level 3 requires video KYC verification as per RBI guidelines. 
                    After submitting this form, you will receive a link for V-CIP (Video Customer Identification Process).
                  </AlertDescription>
                </Alert>
                <div className="grid gap-4 md:grid-cols-2 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="occupation">Occupation *</Label>
                    <Select 
                      value={formData.occupation} 
                      onValueChange={(v) => setFormData({ ...formData, occupation: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select occupation" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="salaried">Salaried Employee</SelectItem>
                        <SelectItem value="self_employed">Self Employed</SelectItem>
                        <SelectItem value="business">Business Owner</SelectItem>
                        <SelectItem value="professional">Professional (Doctor/CA/Lawyer)</SelectItem>
                        <SelectItem value="retired">Retired</SelectItem>
                        <SelectItem value="student">Student</SelectItem>
                        <SelectItem value="homemaker">Homemaker</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="employer">Employer / Business Name</Label>
                    <Input
                      id="employer"
                      value={formData.employer || ""}
                      onChange={(e) => setFormData({ ...formData, employer: e.target.value })}
                      placeholder="Company or business name"
                    />
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="annualIncome">Annual Income *</Label>
                    <Select 
                      value={formData.annualIncome} 
                      onValueChange={(v) => setFormData({ ...formData, annualIncome: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select income range" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="below_5l">Below ₹5 Lakh</SelectItem>
                        <SelectItem value="5l_10l">₹5 Lakh - ₹10 Lakh</SelectItem>
                        <SelectItem value="10l_25l">₹10 Lakh - ₹25 Lakh</SelectItem>
                        <SelectItem value="25l_50l">₹25 Lakh - ₹50 Lakh</SelectItem>
                        <SelectItem value="50l_1cr">₹50 Lakh - ₹1 Crore</SelectItem>
                        <SelectItem value="above_1cr">Above ₹1 Crore</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sourceOfFunds">Source of Funds *</Label>
                    <Select 
                      value={formData.sourceOfFunds} 
                      onValueChange={(v) => setFormData({ ...formData, sourceOfFunds: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select source" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="salary">Salary / Wages</SelectItem>
                        <SelectItem value="business">Business Income</SelectItem>
                        <SelectItem value="investments">Investment Returns</SelectItem>
                        <SelectItem value="rental">Rental Income</SelectItem>
                        <SelectItem value="pension">Pension</SelectItem>
                        <SelectItem value="inheritance">Inheritance / Gift</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Submitting..." : "Submit KYC Information"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};
