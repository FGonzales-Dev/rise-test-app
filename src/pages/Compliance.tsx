import { useState, useEffect } from "react";
import { ArrowLeft, Shield, Users, FileText, AlertTriangle, Globe, CheckCircle2, Info } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const STORAGE_KEY = "compliance-kyc-accordion-state";

const Compliance = () => {
  const navigate = useNavigate();
  const [kycAccordionValue, setKycAccordionValue] = useState<string[]>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : ["philippines"];
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(kycAccordionValue));
  }, [kycAccordionValue]);

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="icon" onClick={() => navigate("/profile")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Compliance & Regulatory Information</h1>
            <p className="text-muted-foreground">Understanding our commitment to security and compliance</p>
          </div>
        </div>

        {/* Self-Custodial Notice */}
        <Card className="mb-6 border-primary/20 bg-primary/5">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Self-Custodial DeFi Application</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              This is a <strong>self-custodial</strong> application built on decentralized finance (DeFi) principles. 
              You maintain complete control over your assets at all times.
            </p>
            <ul className="text-sm text-muted-foreground space-y-2">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                <span><strong>Your keys, your crypto</strong> – Private keys never leave your wallet</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                <span><strong>On-chain transparency</strong> – All transactions are verifiable on Base blockchain</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                <span><strong>Direct protocol access</strong> – Interact with Aave and other protocols without intermediaries</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        {/* KYC Tiers Section */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <CardTitle>KYC Verification Tiers</CardTitle>
            </div>
            <CardDescription>
              Know Your Customer (KYC) requirements vary based on transaction volumes
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="multiple" value={kycAccordionValue} onValueChange={setKycAccordionValue} className="w-full">
              {/* Philippines Tiers */}
              <AccordionItem value="philippines" className="border-b-0">
                <AccordionTrigger className="hover:no-underline py-3">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    <span className="font-semibold">Philippines (PHP) Limits</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="grid gap-3 pt-2">
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20">
                          Tier 1
                        </Badge>
                        <div>
                          <p className="font-medium">Basic Verification</p>
                          <p className="text-xs text-muted-foreground">Name, phone number, email</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">₱50,000</p>
                        <p className="text-xs text-muted-foreground">Monthly limit</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20">
                          Tier 2
                        </Badge>
                        <div>
                          <p className="font-medium">Enhanced Verification</p>
                          <p className="text-xs text-muted-foreground">Government ID + Liveness check</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">₱500,000</p>
                        <p className="text-xs text-muted-foreground">Monthly limit</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="bg-purple-500/10 text-purple-600 border-purple-500/20">
                          Tier 3
                        </Badge>
                        <div>
                          <p className="font-medium">Full Verification</p>
                          <p className="text-xs text-muted-foreground">Source of wealth documentation</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">₱1,000,000</p>
                        <p className="text-xs text-muted-foreground">Monthly limit</p>
                      </div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* Mexico Tiers */}
              <AccordionItem value="mexico" className="border-b-0">
                <AccordionTrigger className="hover:no-underline py-3">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    <span className="font-semibold">Mexico (MXN) Limits</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="grid gap-3 pt-2">
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20">
                          Level 1
                        </Badge>
                        <div>
                          <p className="font-medium">Basic Verification</p>
                          <p className="text-xs text-muted-foreground">Name, phone, CURP</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">$4,000 MXN</p>
                        <p className="text-xs text-muted-foreground">Daily limit</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20">
                          Level 2
                        </Badge>
                        <div>
                          <p className="font-medium">Standard Verification</p>
                          <p className="text-xs text-muted-foreground">INE/IFE + Proof of address</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">$15,000 MXN</p>
                        <p className="text-xs text-muted-foreground">Daily limit</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="bg-purple-500/10 text-purple-600 border-purple-500/20">
                          Level 3
                        </Badge>
                        <div>
                          <p className="font-medium">Full Verification</p>
                          <p className="text-xs text-muted-foreground">RFC + Source of funds</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">Unlimited</p>
                        <p className="text-xs text-muted-foreground">Subject to review</p>
                      </div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* India Tiers */}
              <AccordionItem value="india" className="border-b-0">
                <AccordionTrigger className="hover:no-underline py-3">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    <span className="font-semibold">India (INR) Limits</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="grid gap-3 pt-2">
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20">
                          Level 1
                        </Badge>
                        <div>
                          <p className="font-medium">Minimum KYC</p>
                          <p className="text-xs text-muted-foreground">Name, mobile, self-declaration</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">₹50,000</p>
                        <p className="text-xs text-muted-foreground">Monthly limit</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20">
                          Level 2
                        </Badge>
                        <div>
                          <p className="font-medium">Standard KYC</p>
                          <p className="text-xs text-muted-foreground">PAN + Aadhaar + Address proof</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">₹2,00,000</p>
                        <p className="text-xs text-muted-foreground">Monthly limit</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="bg-purple-500/10 text-purple-600 border-purple-500/20">
                          Level 3
                        </Badge>
                        <div>
                          <p className="font-medium">Full KYC</p>
                          <p className="text-xs text-muted-foreground">Video KYC + Income proof + Source of funds</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">Unlimited</p>
                        <p className="text-xs text-muted-foreground">Subject to review</p>
                      </div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>

        {/* Regulatory Compliance */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <CardTitle>US Regulatory Compliance</CardTitle>
            </div>
            <CardDescription>
              How we maintain compliance with US financial regulations
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="sanctions">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    <span>Sanctions Screening (OFAC)</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  <p className="mb-2">
                    Every transaction is screened against the Office of Foreign Assets Control (OFAC) 
                    Specially Designated Nationals (SDN) list and other sanctions lists including:
                  </p>
                  <ul className="list-disc list-inside space-y-1 ml-2">
                    <li>OFAC SDN List</li>
                    <li>Anti-Money Laundering Council (AMLC) watchlists</li>
                    <li>Politically Exposed Persons (PEP) databases</li>
                  </ul>
                  <p className="mt-2">
                    Transactions involving sanctioned individuals or entities are automatically blocked.
                  </p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="travel-rule">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-blue-500" />
                    <span>Travel Rule Compliance</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  <p className="mb-2">
                    In accordance with FATF Travel Rule requirements, we collect and transmit originator 
                    and beneficiary information for qualifying transactions:
                  </p>
                  <ul className="list-disc list-inside space-y-1 ml-2">
                    <li><strong>Philippines:</strong> Transactions over ₱50,000</li>
                    <li><strong>Mexico:</strong> Transactions over $1,000 USD equivalent</li>
                    <li><strong>India:</strong> Transactions over ₹2,50,000</li>
                  </ul>
                  <p className="mt-2">
                    Required information includes: full legal name, address, account identifiers, 
                    and transaction reference numbers.
                  </p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="ctr">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-purple-500" />
                    <span>Currency Transaction Reports (CTR)</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  <p className="mb-2">
                    Large transactions trigger automatic Currency Transaction Report filing:
                  </p>
                  <ul className="list-disc list-inside space-y-1 ml-2">
                    <li><strong>Philippines:</strong> Transactions of ₱500,000 or more</li>
                    <li><strong>Mexico:</strong> Transactions equivalent to $10,000 USD or more</li>
                    <li><strong>India:</strong> Transactions of ₹10,00,000 or more</li>
                  </ul>
                  <p className="mt-2">
                    CTRs are filed with the appropriate financial intelligence units (AMLC for Philippines, 
                    UIF for Mexico, FIU-IND for India) as required by law.
                  </p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="str">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-red-500" />
                    <span>Suspicious Transaction Reporting</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  <p>
                    Our system monitors for unusual transaction patterns that may indicate money laundering, 
                    fraud, or other financial crimes. Suspicious activities are flagged for review and may 
                    result in Suspicious Transaction Reports (STR) being filed with relevant authorities. 
                    This includes monitoring for:
                  </p>
                  <ul className="list-disc list-inside space-y-1 ml-2 mt-2">
                    <li>Structuring (breaking up transactions to avoid reporting thresholds)</li>
                    <li>Unusual transaction patterns or frequencies</li>
                    <li>Transactions involving high-risk jurisdictions</li>
                    <li>Mismatches between transaction activity and stated purpose</li>
                  </ul>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>

        {/* Data Protection */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <CardTitle>Data Protection & Privacy</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Your personal and financial information is protected using industry-standard encryption 
              and security practices:
            </p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>End-to-end encryption for all data transmissions</li>
              <li>Secure storage with Row-Level Security (RLS) policies</li>
              <li>KYC documents stored in encrypted, access-controlled buckets</li>
              <li>Regular security audits and compliance reviews</li>
            </ul>
            <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/50 mt-4">
              <Info className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <p>
                As a self-custodial application, we never have access to your private keys or the 
                ability to move your funds without your explicit authorization through your connected wallet.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Contact */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Questions?</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            <p>
              If you have questions about our compliance procedures or need assistance with 
              verification requirements, please contact our support team.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Compliance;
