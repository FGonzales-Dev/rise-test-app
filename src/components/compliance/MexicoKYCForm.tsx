import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { validateCLABE, getBankFromCLABE, formatCLABE } from "@/lib/validation/clabeValidator";
import { MEXICO_THRESHOLDS, type MexicoKYCLevel } from "@/lib/compliance/mexicoComplianceEngine";
import { CheckCircle2, AlertCircle, Building2 } from "lucide-react";

interface MexicoKYCFormProps {
  level: MexicoKYCLevel;
  onSubmit: (data: MexicoKYCData) => void;
  onLevelChange?: (level: MexicoKYCLevel) => void;
  loading?: boolean;
}

export interface MexicoKYCData {
  level: MexicoKYCLevel;
  fullName: string;
  dateOfBirth: string;
  gender: "M" | "F";
  stateOfBirth: string;
  curp?: string;
  clabe: string;
  // Level 2+
  govIdType?: "INE" | "IFE" | "PASSPORT";
  govIdNumber?: string;
  proofOfAddress?: string;
  // Level 3
  rfc?: string;
  employer?: string;
  sourceOfWealth?: string;
}

const MEXICO_STATES = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", 
  "Chiapas", "Chihuahua", "Ciudad de México", "Coahuila", "Colima", 
  "Durango", "Estado de México", "Guanajuato", "Guerrero", "Hidalgo", 
  "Jalisco", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", 
  "Puebla", "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa", 
  "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas"
];

export const MexicoKYCForm = ({ level, onSubmit, onLevelChange, loading }: MexicoKYCFormProps) => {
  const [formData, setFormData] = useState<Partial<MexicoKYCData>>({
    level,
    gender: "M",
  });
  const [clabeValidation, setClabeValidation] = useState<{
    valid: boolean;
    bankName?: string;
    errors: string[];
  } | null>(null);

  const handleClabeChange = (value: string) => {
    setFormData({ ...formData, clabe: value });
    
    if (value.length === 18) {
      const validation = validateCLABE(value);
      setClabeValidation({
        valid: validation.valid,
        bankName: validation.bankName,
        errors: validation.errors,
      });
    } else {
      setClabeValidation(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData as MexicoKYCData);
  };

  const getLevelLimitDisplay = (lvl: MexicoKYCLevel) => {
    switch (lvl) {
      case "level_1":
        return `~$1,400 USD/mo (${MEXICO_THRESHOLDS.LEVEL_1_MONTHLY_MAX_MXN.toLocaleString()} MXN)`;
      case "level_2":
        return `~$7,000 USD/mo (${MEXICO_THRESHOLDS.LEVEL_2_MONTHLY_MAX_MXN.toLocaleString()} MXN)`;
      case "level_3":
        return "No limit";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Mexico KYC Verification</span>
          <Badge variant="outline" className="text-sm font-normal">
            {level === "level_1" && "Simplified"}
            {level === "level_2" && "Standard"}
            {level === "level_3" && "High Value"}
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
              onValueChange={(v) => onLevelChange?.(v as MexicoKYCLevel)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="level_1">
                  Level 1 - Simplified ({getLevelLimitDisplay("level_1")})
                </SelectItem>
                <SelectItem value="level_2">
                  Level 2 - Standard ({getLevelLimitDisplay("level_2")})
                </SelectItem>
                <SelectItem value="level_3">
                  Level 3 - High Value ({getLevelLimitDisplay("level_3")})
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Level 1: Basic Info (CURP verification) */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name *</Label>
              <Input
                id="fullName"
                value={formData.fullName || ""}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder="As shown on government ID"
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
                onValueChange={(v) => setFormData({ ...formData, gender: v as "M" | "F" })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="M">Male</SelectItem>
                  <SelectItem value="F">Female</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>State of Birth *</Label>
              <Select 
                value={formData.stateOfBirth} 
                onValueChange={(v) => setFormData({ ...formData, stateOfBirth: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select state" />
                </SelectTrigger>
                <SelectContent>
                  {MEXICO_STATES.map((state) => (
                    <SelectItem key={state} value={state}>{state}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* CLABE Input */}
          <div className="space-y-2">
            <Label htmlFor="clabe">CLABE (Bank Account) *</Label>
            <Input
              id="clabe"
              value={formData.clabe || ""}
              onChange={(e) => handleClabeChange(e.target.value.replace(/\D/g, "").slice(0, 18))}
              placeholder="18-digit CLABE number"
              maxLength={18}
              required
            />
            {clabeValidation && (
              <div className="flex items-center gap-2 text-sm">
                {clabeValidation.valid ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">{clabeValidation.bankName}</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 text-red-500" />
                    <span className="text-red-500">{clabeValidation.errors[0]}</span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Level 2: Government ID */}
          {(level === "level_2" || level === "level_3") && (
            <>
              <div className="border-t pt-4">
                <h4 className="font-medium mb-4">Government Identification</h4>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>ID Type *</Label>
                    <Select 
                      value={formData.govIdType} 
                      onValueChange={(v) => setFormData({ ...formData, govIdType: v as "INE" | "IFE" | "PASSPORT" })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select ID type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="INE">INE (Voter ID)</SelectItem>
                        <SelectItem value="IFE">IFE (Old Voter ID)</SelectItem>
                        <SelectItem value="PASSPORT">Passport</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="govIdNumber">ID Number *</Label>
                    <Input
                      id="govIdNumber"
                      value={formData.govIdNumber || ""}
                      onChange={(e) => setFormData({ ...formData, govIdNumber: e.target.value })}
                      placeholder="Enter ID number"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="proofOfAddress">Proof of Address (Comprobante de domicilio)</Label>
                <Input
                  id="proofOfAddress"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setFormData({ ...formData, proofOfAddress: e.target.files?.[0]?.name })}
                />
                <p className="text-xs text-muted-foreground">
                  Utility bill, bank statement, or government document (max 3 months old)
                </p>
              </div>
            </>
          )}

          {/* Level 3: Source of Wealth */}
          {level === "level_3" && (
            <>
              <div className="border-t pt-4">
                <h4 className="font-medium mb-4">Source of Wealth Documentation</h4>
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Level 3 requires video KYC verification. After submitting this form, 
                    you will be contacted to schedule a video call.
                  </AlertDescription>
                </Alert>
                <div className="grid gap-4 md:grid-cols-2 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="rfc">RFC (Tax ID) *</Label>
                    <Input
                      id="rfc"
                      value={formData.rfc || ""}
                      onChange={(e) => setFormData({ ...formData, rfc: e.target.value.toUpperCase() })}
                      placeholder="13-character RFC"
                      maxLength={13}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="employer">Employer</Label>
                    <Input
                      id="employer"
                      value={formData.employer || ""}
                      onChange={(e) => setFormData({ ...formData, employer: e.target.value })}
                      placeholder="Company name"
                    />
                  </div>
                </div>
                <div className="space-y-2 mt-4">
                  <Label htmlFor="sourceOfWealth">Source of Wealth *</Label>
                  <Select 
                    value={formData.sourceOfWealth} 
                    onValueChange={(v) => setFormData({ ...formData, sourceOfWealth: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="employment">Employment Income</SelectItem>
                      <SelectItem value="business">Business Income</SelectItem>
                      <SelectItem value="investments">Investments</SelectItem>
                      <SelectItem value="inheritance">Inheritance</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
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
