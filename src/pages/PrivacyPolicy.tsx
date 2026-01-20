import { ArrowLeft } from "lucide-react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const PrivacyPolicy = () => {
  const navigate = useNavigate();
  const lastUpdated = "December 27, 2025";

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-3xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="icon" onClick={() => navigate("/profile")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Privacy Policy</h1>
            <p className="text-sm text-muted-foreground">Last updated: {lastUpdated}</p>
          </div>
        </div>

        <div className="prose prose-sm dark:prose-invert max-w-none space-y-6">
          <section>
            <h2 className="text-xl font-semibold mb-3">1. Introduction</h2>
            <p className="text-muted-foreground">
              This Privacy Policy explains how we collect, use, disclose, and safeguard your information 
              when you use our self-custodial DeFi application. We are committed to protecting your 
              privacy while maintaining compliance with applicable regulations.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">2. Self-Custodial Privacy Model</h2>
            <p className="text-muted-foreground mb-3">
              As a self-custodial application, our privacy model differs from traditional financial services:
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-2">
              <li>
                <strong>We never access your private keys</strong> – Your wallet credentials remain 
                exclusively under your control.
              </li>
              <li>
                <strong>On-chain data is public</strong> – Blockchain transactions are publicly visible 
                by nature. We do not control this visibility.
              </li>
              <li>
                <strong>Minimal data collection</strong> – We only collect information necessary for 
                regulatory compliance and service functionality.
              </li>
            </ul>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">3. Information We Collect</h2>
            
            <h3 className="text-lg font-medium mt-4 mb-2">3.1 Account Information</h3>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
              <li>Email address</li>
              <li>Name (first, middle, last)</li>
              <li>Phone number</li>
              <li>Connected wallet address (public)</li>
            </ul>

            <h3 className="text-lg font-medium mt-4 mb-2">3.2 KYC Verification Data</h3>
            <p className="text-muted-foreground mb-2">
              When required for compliance, we may collect:
            </p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
              <li>Government-issued ID information</li>
              <li>Proof of address documents</li>
              <li>Liveness verification data</li>
              <li>Source of wealth documentation</li>
              <li>Country-specific identifiers (CURP, RFC for Mexico)</li>
            </ul>

            <h3 className="text-lg font-medium mt-4 mb-2">3.3 Transaction Information</h3>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
              <li>Transaction amounts and currencies</li>
              <li>Recipient information</li>
              <li>Transaction timestamps</li>
              <li>Blockchain transaction hashes</li>
              <li>Disbursement details</li>
            </ul>

            <h3 className="text-lg font-medium mt-4 mb-2">3.4 Technical Information</h3>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
              <li>IP address</li>
              <li>Browser type and version</li>
              <li>Device information</li>
              <li>Usage analytics</li>
            </ul>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">4. How We Use Your Information</h2>
            <p className="text-muted-foreground mb-3">We use collected information for:</p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-2">
              <li>
                <strong>Service Provision:</strong> Processing remittance transactions and managing 
                recipient information.
              </li>
              <li>
                <strong>Regulatory Compliance:</strong> Performing KYC verification, sanctions screening, 
                and filing required reports (CTR, STR).
              </li>
              <li>
                <strong>Security:</strong> Detecting and preventing fraud, unauthorized access, and 
                other security threats.
              </li>
              <li>
                <strong>Communication:</strong> Sending transaction confirmations, security alerts, 
                and service updates.
              </li>
              <li>
                <strong>Service Improvement:</strong> Analyzing usage patterns to enhance user experience.
              </li>
            </ul>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">5. Information Sharing and Disclosure</h2>
            <p className="text-muted-foreground mb-3">We may share your information with:</p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-2">
              <li>
                <strong>Regulatory Authorities:</strong> When required by law, including for CTR 
                filings, sanctions compliance, and legal requests.
              </li>
              <li>
                <strong>Disbursement Partners:</strong> Payment rails (InstaPay, PESONet, SPEI) 
                require recipient information to process payouts.
              </li>
              <li>
                <strong>Service Providers:</strong> Third-party services that help operate our 
                platform (hosting, analytics, KYC verification).
              </li>
              <li>
                <strong>Legal Requirements:</strong> In response to court orders, subpoenas, or 
                legal process.
              </li>
            </ul>
            <p className="text-muted-foreground mt-3">
              We do not sell your personal information to third parties.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">6. Data Security</h2>
            <p className="text-muted-foreground mb-3">
              We implement industry-standard security measures to protect your information:
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-2">
              <li>Encryption in transit (TLS) and at rest</li>
              <li>Row-Level Security (RLS) policies for database access control</li>
              <li>Secure, access-controlled storage for KYC documents</li>
              <li>Regular security audits and monitoring</li>
              <li>Admin audit logging for compliance oversight</li>
            </ul>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">7. Data Retention</h2>
            <p className="text-muted-foreground">
              We retain your information for as long as necessary to provide our services and comply 
              with legal obligations. Regulatory requirements may mandate retention of transaction 
              records and KYC documentation for periods of 5-7 years or longer. After the retention 
              period, data is securely deleted or anonymized.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">8. Your Rights</h2>
            <p className="text-muted-foreground mb-3">
              Depending on your jurisdiction, you may have the following rights:
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-2">
              <li><strong>Access:</strong> Request a copy of your personal information</li>
              <li><strong>Correction:</strong> Request correction of inaccurate information</li>
              <li><strong>Deletion:</strong> Request deletion of your information (subject to legal retention requirements)</li>
              <li><strong>Portability:</strong> Request your data in a portable format</li>
              <li><strong>Objection:</strong> Object to certain processing activities</li>
            </ul>
            <p className="text-muted-foreground mt-3">
              To exercise these rights, please contact our support team. Note that some requests may 
              be limited by regulatory requirements.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">9. Blockchain Considerations</h2>
            <p className="text-muted-foreground">
              Please note that blockchain transactions are <strong>permanent and publicly visible</strong>. 
              Once a transaction is recorded on the blockchain, it cannot be deleted or modified. 
              Your wallet address and transaction history on the blockchain are outside our control 
              and cannot be erased. This is inherent to blockchain technology and not specific to 
              our service.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">10. Cookies and Tracking</h2>
            <p className="text-muted-foreground">
              We use essential cookies and local storage to maintain your session and preferences. 
              We may use analytics tools to understand how users interact with our service. You can 
              control cookie settings through your browser preferences.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">11. Changes to This Policy</h2>
            <p className="text-muted-foreground">
              We may update this Privacy Policy periodically. Changes will be posted on this page 
              with an updated revision date. We encourage you to review this policy regularly.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">12. Related Documents</h2>
            <p className="text-muted-foreground">
              Please also review our{" "}
              <Link to="/terms" className="text-primary hover:underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link to="/compliance" className="text-primary hover:underline">
                Compliance Information
              </Link>{" "}
              for complete information about using our service.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">13. Contact Us</h2>
            <p className="text-muted-foreground">
              If you have questions or concerns about this Privacy Policy or our data practices, 
              please contact our support team.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
