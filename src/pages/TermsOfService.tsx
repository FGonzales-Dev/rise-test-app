import { ArrowLeft } from "lucide-react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const TermsOfService = () => {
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
            <h1 className="text-2xl font-bold">Terms of Service</h1>
            <p className="text-sm text-muted-foreground">Last updated: {lastUpdated}</p>
          </div>
        </div>

        <div className="prose prose-sm dark:prose-invert max-w-none space-y-6">
          <section>
            <h2 className="text-xl font-semibold mb-3">1. Acceptance of Terms</h2>
            <p className="text-muted-foreground">
              By accessing or using this decentralized finance (DeFi) application, you agree to be bound 
              by these Terms of Service. If you do not agree to these terms, please do not use this service.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">2. Self-Custodial Nature of Service</h2>
            <p className="text-muted-foreground mb-3">
              This application operates on a <strong>self-custodial model</strong>. This means:
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-2">
              <li>
                <strong>You maintain complete control</strong> over your digital assets at all times. 
                We never hold, control, or have access to your private keys or wallet credentials.
              </li>
              <li>
                <strong>You are solely responsible</strong> for the security of your wallet, private keys, 
                seed phrases, and any other credentials used to access your funds.
              </li>
              <li>
                <strong>Transactions are irreversible</strong>. Once a blockchain transaction is confirmed, 
                it cannot be reversed, cancelled, or refunded by us.
              </li>
              <li>
                <strong>We cannot recover lost assets</strong>. If you lose access to your wallet or send 
                funds to an incorrect address, we cannot assist in recovering those assets.
              </li>
            </ul>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">3. User Responsibilities</h2>
            <p className="text-muted-foreground mb-3">By using this service, you agree to:</p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-2">
              <li>Maintain the security and confidentiality of your wallet credentials</li>
              <li>Verify all transaction details before confirmation</li>
              <li>Ensure recipient addresses are correct before sending funds</li>
              <li>Comply with all applicable laws and regulations in your jurisdiction</li>
              <li>Provide accurate information for KYC verification when required</li>
              <li>Not use the service for any illegal or unauthorized purposes</li>
              <li>Not attempt to circumvent transaction limits or compliance requirements</li>
            </ul>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">4. Eligible Users</h2>
            <p className="text-muted-foreground">
              You must be at least 18 years old and legally capable of entering into binding contracts 
              to use this service. By using this application, you represent and warrant that you meet 
              these requirements and are not located in a jurisdiction where the use of cryptocurrency 
              or this service is prohibited.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">5. Compliance and Regulatory Requirements</h2>
            <p className="text-muted-foreground mb-3">
              We implement compliance measures in accordance with applicable regulations:
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-2">
              <li>Know Your Customer (KYC) verification for certain transaction thresholds</li>
              <li>Sanctions screening against OFAC and other watchlists</li>
              <li>Currency Transaction Reporting (CTR) for large transactions</li>
              <li>Travel Rule compliance for cross-border transfers</li>
            </ul>
            <p className="text-muted-foreground mt-3">
              You agree to provide accurate information and documentation as required for these 
              compliance measures. For more details, see our{" "}
              <Link to="/compliance" className="text-primary hover:underline">
                Compliance Information
              </Link>.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">6. Risks and Disclaimers</h2>
            <p className="text-muted-foreground mb-3">
              You acknowledge and accept the following risks associated with using this service:
            </p>
            <ul className="list-disc list-inside space-y-2 text-muted-foreground ml-2">
              <li>
                <strong>Volatility Risk:</strong> Cryptocurrency values can fluctuate significantly. 
                Exchange rates may change between initiating and completing transactions.
              </li>
              <li>
                <strong>Smart Contract Risk:</strong> Interactions with smart contracts (including Aave) 
                carry inherent risks including bugs, exploits, or unexpected behavior.
              </li>
              <li>
                <strong>Network Risk:</strong> Blockchain networks may experience congestion, delays, 
                or failures that affect transaction processing.
              </li>
              <li>
                <strong>Regulatory Risk:</strong> Laws and regulations regarding cryptocurrency may 
                change, potentially affecting the availability or functionality of this service.
              </li>
            </ul>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">7. Limitation of Liability</h2>
            <p className="text-muted-foreground">
              TO THE MAXIMUM EXTENT PERMITTED BY LAW, WE SHALL NOT BE LIABLE FOR ANY INDIRECT, 
              INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, 
              REVENUE, DATA, OR USE, ARISING OUT OF OR RELATED TO YOUR USE OF THIS SERVICE. 
              OUR TOTAL LIABILITY SHALL NOT EXCEED THE FEES PAID BY YOU IN THE TWELVE (12) MONTHS 
              PRECEDING THE CLAIM.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">8. Indemnification</h2>
            <p className="text-muted-foreground">
              You agree to indemnify and hold harmless the service providers, their affiliates, 
              and their respective officers, directors, employees, and agents from any claims, 
              damages, losses, or expenses arising from your use of this service or violation 
              of these terms.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">9. Modifications to Terms</h2>
            <p className="text-muted-foreground">
              We reserve the right to modify these Terms of Service at any time. Changes will be 
              effective upon posting to this page with an updated revision date. Your continued 
              use of the service after any changes constitutes acceptance of the modified terms.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">10. Governing Law</h2>
            <p className="text-muted-foreground">
              These Terms of Service shall be governed by and construed in accordance with applicable 
              laws, without regard to conflict of law principles.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold mb-3">11. Contact</h2>
            <p className="text-muted-foreground">
              If you have questions about these Terms of Service, please contact our support team.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default TermsOfService;
