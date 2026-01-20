import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Check, Wallet, CreditCard, Building2, ArrowRight, DollarSign, Euro, Smartphone } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

interface CashInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  walletAddress?: string;
}

type FundingMethod = "wallet" | "paynearme" | "virtual-account" | null;
type TokenType = "USDC" | "EURC";
type VirtualAccountCurrency = "USD" | "GBP" | "EUR";

export const CashInDialog = ({ open, onOpenChange, walletAddress }: CashInDialogProps) => {
  const [selectedMethod, setSelectedMethod] = useState<FundingMethod>(null);
  const [selectedToken, setSelectedToken] = useState<TokenType>("USDC");
  const [copied, setCopied] = useState(false);
  const [selectedVACurrency, setSelectedVACurrency] = useState<VirtualAccountCurrency>("USD");
  const [webhookUrl, setWebhookUrl] = useState("");
  const { toast } = useToast();

  const handleCopyAddress = async () => {
    if (!walletAddress) return;
    await navigator.clipboard.writeText(walletAddress);
    setCopied(true);
    toast({ title: "Address copied to clipboard" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClose = () => {
    setSelectedMethod(null);
    setSelectedToken("USDC");
    setCopied(false);
    setSelectedVACurrency("USD");
    setWebhookUrl("");
    onOpenChange(false);
  };

  const handleSaveWebhook = () => {
    if (!webhookUrl) {
      toast({ variant: "destructive", title: "Please enter a webhook URL" });
      return;
    }
    toast({
      title: "Webhook configured",
      description: `${selectedVACurrency} virtual account webhook saved successfully`,
    });
  };

  const renderMethodSelection = () => (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Choose how you want to add funds to your wallet
      </p>
      
      <div className="space-y-3">
        {/* Bank Transfer Option */}
        <button
          onClick={() => setSelectedMethod("virtual-account")}
          className="w-full p-4 rounded-xl border border-border bg-card hover:bg-accent/50 transition-colors text-left flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center">
            <Building2 className="w-6 h-6 text-blue-500" />
          </div>
          <div className="flex-1">
            <h4 className="font-medium text-foreground">Bank Transfer</h4>
            <p className="text-sm text-muted-foreground">
              Buy USDC or EURC with a USD or EUR account
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-muted-foreground" />
        </button>

        {/* PayNearMe Option */}
        <button
          onClick={() => setSelectedMethod("paynearme")}
          className="w-full p-4 rounded-xl border border-border bg-card hover:bg-accent/50 transition-colors text-left flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center">
            <Smartphone className="w-6 h-6 text-green-500" />
          </div>
          <div className="flex-1">
            <h4 className="font-medium text-foreground">PayNearMe (US Only)</h4>
            <p className="text-sm text-muted-foreground">
              Buy USDC with cash at 40,000+ retail locations
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-muted-foreground" />
        </button>

        {/* Wallet Transfer Option */}
        <button
          onClick={() => setSelectedMethod("wallet")}
          className="w-full p-4 rounded-xl border border-border bg-card hover:bg-accent/50 transition-colors text-left flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Wallet className="w-6 h-6 text-primary" />
          </div>
          <div className="flex-1">
            <h4 className="font-medium text-foreground">Transfer from Wallet</h4>
            <p className="text-sm text-muted-foreground">
              Receive USDC or EURC from Coinbase, MetaMask, or any wallet using BASE chain
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-muted-foreground" />
        </button>
      </div>
    </div>
  );

  const renderWalletTransfer = () => (
    <div className="space-y-6">
      <button
        onClick={() => setSelectedMethod(null)}
        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        ← Back to options
      </button>

      {/* Token Selection */}
      <div className="space-y-2">
        <Label>Select Token to Receive</Label>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setSelectedToken("USDC")}
            className={`p-4 rounded-xl border-2 transition-all flex items-center gap-3 ${
              selectedToken === "USDC"
                ? "border-primary bg-primary/10"
                : "border-border hover:border-primary/50"
            }`}
          >
            <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-white" />
            </div>
            <div className="text-left">
              <p className="font-semibold text-foreground">USDC</p>
              <p className="text-xs text-muted-foreground">USD Coin</p>
            </div>
          </button>
          <button
            onClick={() => setSelectedToken("EURC")}
            className={`p-4 rounded-xl border-2 transition-all flex items-center gap-3 ${
              selectedToken === "EURC"
                ? "border-primary bg-primary/10"
                : "border-border hover:border-primary/50"
            }`}
          >
            <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center">
              <Euro className="w-5 h-5 text-white" />
            </div>
            <div className="text-left">
              <p className="font-semibold text-foreground">EURC</p>
              <p className="text-xs text-muted-foreground">Euro Coin</p>
            </div>
          </button>
        </div>
      </div>

      {/* QR Code */}
      {walletAddress && (
        <div className="flex flex-col items-center space-y-4">
          <div className="p-4 bg-white rounded-xl">
            <QRCodeSVG
              value={walletAddress}
              size={180}
              level="H"
              includeMargin
            />
          </div>
          <p className="text-sm text-muted-foreground text-center">
            Scan this QR code with your wallet app to send {selectedToken}
          </p>
        </div>
      )}
      {/* Address Display */}
      <div className="space-y-2">
        <Label>Your Wallet Address (Base Network)</Label>
        <div className="flex gap-2">
          <Input
            value={walletAddress || "Connect wallet to see address"}
            readOnly
            className="font-mono text-sm"
          />
          <Button
            variant="outline"
            size="icon"
            onClick={handleCopyAddress}
            disabled={!walletAddress}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* Instructions */}
      <div className="rounded-lg bg-muted/50 p-4 space-y-2">
        <h4 className="font-medium text-sm text-foreground">Transfer Instructions</h4>
        <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
          <li>Open Coinbase Wallet, MetaMask, or any self-custody wallet</li>
          <li>Select {selectedToken} and choose <strong>Base</strong> network</li>
          <li>Paste the address above or scan the QR code</li>
          <li>Confirm the transaction in your wallet</li>
        </ol>
        <p className="text-xs text-yellow-600 dark:text-yellow-500 mt-2">
          ⚠️ Make sure to send only {selectedToken} on <strong>Base network</strong>. Other tokens or networks may result in loss of funds.
        </p>
      </div>
    </div>
  );

  const renderPayNearMe = () => (
    <div className="space-y-6">
      <button
        onClick={() => setSelectedMethod(null)}
        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        ← Back to options
      </button>

      <div className="text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto">
          <Smartphone className="w-8 h-8 text-green-500" />
        </div>
        <div>
          <h4 className="font-semibold text-lg text-foreground">PayNearMe</h4>
          <p className="text-sm text-muted-foreground">
            Buy USDC with cash at retail locations across the US
          </p>
        </div>
      </div>

      {/* Available Locations */}
      <div className="grid grid-cols-3 gap-3">
        {["7-Eleven", "CVS", "Walgreens", "Family Dollar", "Casey's", "ACE Cash"].map((store) => (
          <div
            key={store}
            className="p-3 rounded-lg bg-muted/50 text-center text-sm font-medium text-foreground"
          >
            {store}
          </div>
        ))}
      </div>

      <div className="rounded-lg bg-muted/50 p-4 space-y-2">
        <h4 className="font-medium text-sm text-foreground">How it works</h4>
        <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
          <li>Generate a payment code below</li>
          <li>Visit any participating store</li>
          <li>Show the code and pay with cash</li>
          <li>USDC is deposited to your wallet instantly</li>
        </ol>
      </div>

      <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-4">
        <p className="text-sm text-yellow-600 dark:text-yellow-500">
          <strong>Coming Soon:</strong> PayNearMe integration is under development. Check back soon!
        </p>
      </div>

      <Button className="w-full" disabled>
        Generate Payment Code
      </Button>
    </div>
  );

  const renderVirtualAccount = () => (
    <div className="space-y-6">
      <button
        onClick={() => setSelectedMethod(null)}
        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        ← Back to options
      </button>

      {/* Currency Selection */}
      <div className="space-y-2">
        <Label>Select Currency</Label>
        <div className="grid grid-cols-3 gap-3">
          {(["USD", "GBP", "EUR"] as VirtualAccountCurrency[]).map((currency) => (
            <button
              key={currency}
              onClick={() => setSelectedVACurrency(currency)}
              className={`p-4 rounded-xl border-2 transition-all text-center ${
                selectedVACurrency === currency
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <p className="font-semibold text-foreground text-lg">{currency}</p>
              <p className="text-xs text-muted-foreground">
                {currency === "USD" ? "US Dollar" : currency === "GBP" ? "British Pound" : "Euro"}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Webhook Configuration */}
      <div className="space-y-2">
        <Label>Virtual Account Webhook URL</Label>
        <Input
          placeholder="https://your-api.com/webhook/deposit"
          value={webhookUrl}
          onChange={(e) => setWebhookUrl(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          Enter your webhook endpoint to receive deposit notifications
        </p>
      </div>

      <div className="rounded-lg bg-muted/50 p-4 space-y-2">
        <h4 className="font-medium text-sm text-foreground">Webhook Payload</h4>
        <pre className="text-xs text-muted-foreground bg-background rounded p-2 overflow-x-auto">
{`{
  "event": "deposit.completed",
  "currency": "${selectedVACurrency}",
  "amount": "1000.00",
  "wallet_address": "${walletAddress?.slice(0, 10)}...",
  "token": "USDC",
  "timestamp": "2025-12-15T10:30:00Z"
}`}
        </pre>
      </div>

      <div className="rounded-lg bg-muted/50 p-4 space-y-2">
        <h4 className="font-medium text-sm text-foreground">How it works</h4>
        <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
          <li>Configure your webhook endpoint above</li>
          <li>Receive unique virtual account details</li>
          <li>Send {selectedVACurrency} via bank transfer</li>
          <li>USDC is minted and sent to your wallet</li>
        </ol>
      </div>

      <Button onClick={handleSaveWebhook} className="w-full">
        Save Webhook Configuration
      </Button>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            Receive
          </DialogTitle>
          <DialogDescription>
            Add USDC or EURC to your wallet
          </DialogDescription>
        </DialogHeader>

        {selectedMethod === null && renderMethodSelection()}
        {selectedMethod === "wallet" && renderWalletTransfer()}
        {selectedMethod === "paynearme" && renderPayNearMe()}
        {selectedMethod === "virtual-account" && renderVirtualAccount()}
      </DialogContent>
    </Dialog>
  );
};
