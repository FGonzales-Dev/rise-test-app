import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { z } from "https://esm.sh/zod@3.23.8";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Input validation schema
const GCashNotificationRequestSchema = z.object({
  recipientEmail: z.string().email("Invalid email format").max(255, "Email too long"),
  recipientName: z.string().min(1, "Recipient name is required").max(200, "Recipient name too long").transform(s => s.trim()),
  amountUsdc: z.number().positive("Amount must be positive").max(1000000, "Amount exceeds maximum allowed"),
  exchangeRate: z.number().positive("Exchange rate must be positive").max(1000, "Exchange rate too high"),
  sourceToken: z.enum(["USDC", "EURC"], {
    errorMap: () => ({ message: "Source token must be USDC or EURC" })
  }),
  senderName: z.string().min(1, "Sender name is required").max(200, "Sender name too long").transform(s => s.trim()),
});

type GCashNotificationRequest = z.infer<typeof GCashNotificationRequestSchema>;

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Parse and validate request body
    const rawBody = await req.json();
    const parseResult = GCashNotificationRequestSchema.safeParse(rawBody);
    
    if (!parseResult.success) {
      const errorMessages = parseResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ');
      return new Response(
        JSON.stringify({
          success: false,
          error: `Validation failed: ${errorMessages}`,
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    const { 
      recipientEmail, 
      recipientName, 
      amountUsdc, 
      exchangeRate,
      sourceToken,
      senderName
    } = parseResult.data;

    console.log("Sending GCash notification:", { 
      recipientEmail, 
      recipientName, 
      amountUsdc, 
      exchangeRate,
      sourceToken,
      senderName
    });

    // Calculate PHP amount: USDC * (exchange_rate * 0.99)
    const effectiveRate = exchangeRate * 0.99;
    const amountPhp = amountUsdc * effectiveRate;
    const formattedPhp = amountPhp.toLocaleString('en-PH', { 
      minimumFractionDigits: 2, 
      maximumFractionDigits: 2 
    });
    const formattedUsdc = amountUsdc.toLocaleString('en-US', { 
      minimumFractionDigits: 2, 
      maximumFractionDigits: 2 
    });

    const emailSubject = `GCash Transfer Notification - ₱${formattedPhp} sent`;
    
    // Escape HTML entities to prevent injection
    const escapeHtml = (text: string): string => {
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    };

    const safeRecipientName = escapeHtml(recipientName);
    const safeSenderName = escapeHtml(senderName);
    
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #1a73e8; margin-bottom: 20px;">GCash Transfer Notification</h1>
        
        <div style="background-color: #f8f9fa; border-radius: 8px; padding: 20px; margin-bottom: 20px;">
          <h2 style="color: #333; margin-top: 0;">Transfer Details</h2>
          
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; color: #666;">Recipient:</td>
              <td style="padding: 8px 0; font-weight: bold; text-align: right;">${safeRecipientName}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #666;">Amount Sent:</td>
              <td style="padding: 8px 0; font-weight: bold; text-align: right;">${sourceToken === 'EURC' ? '€' : '$'}${formattedUsdc} ${sourceToken}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #666;">Exchange Rate:</td>
              <td style="padding: 8px 0; text-align: right;">1 ${sourceToken} = ₱${effectiveRate.toFixed(4)}</td>
            </tr>
            <tr style="border-top: 2px solid #ddd;">
              <td style="padding: 12px 0 8px; color: #333; font-weight: bold;">PHP Amount Received:</td>
              <td style="padding: 12px 0 8px; font-weight: bold; text-align: right; color: #1a73e8; font-size: 18px;">₱${formattedPhp}</td>
            </tr>
          </table>
        </div>
        
        <p style="color: #666; font-size: 14px;">
          This amount has been sent to the recipient's GCash account. 
          The funds should be available shortly.
        </p>
        
        <p style="color: #666; font-size: 14px;">
          Sender: ${safeSenderName}
        </p>
        
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        
        <p style="color: #999; font-size: 12px; text-align: center;">
          This is an automated notification from BASE Sender.
        </p>
      </div>
    `;

    // Send to recipient
    const recipientEmails: string[] = [];
    if (recipientEmail && recipientEmail.includes('@')) {
      recipientEmails.push(recipientEmail);
    }
    
    // Always send to mperez@ayannah.com
    recipientEmails.push('mperez@ayannah.com');

    console.log("Sending emails to:", recipientEmails);

    const emailResponse = await resend.emails.send({
      from: "BASE Sender <onboarding@resend.dev>",
      to: recipientEmails,
      subject: emailSubject,
      html: emailHtml,
    });

    console.log("Email sent successfully:", emailResponse);

    return new Response(JSON.stringify({ success: true, emailResponse }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-gcash-notification function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);