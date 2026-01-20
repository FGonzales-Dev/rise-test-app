import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.76.1";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { z } from "https://esm.sh/zod@3.23.8";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Input validation schema
const NotificationRequestSchema = z.object({
  termsVersion: z.string().min(1, "Version is required").max(50, "Version too long").regex(/^[\d.]+$/, "Version must be numeric with dots"),
  termsUpdatedAt: z.string().refine((val) => {
    const date = new Date(val);
    return !isNaN(date.getTime());
  }, "Invalid date format"),
  fromEmail: z.string().email("Invalid from email format").max(255, "Email too long").optional(),
  subject: z.string().min(1, "Subject cannot be empty").max(200, "Subject too long").optional(),
});

type NotificationRequest = z.infer<typeof NotificationRequestSchema>;

const handler = async (req: Request): Promise<Response> => {
  console.log("send-terms-update-notification function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing Supabase environment variables");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Parse and validate request body
    const rawBody = await req.json();
    const parseResult = NotificationRequestSchema.safeParse(rawBody);
    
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

    const { termsVersion, termsUpdatedAt, fromEmail, subject } = parseResult.data;

    console.log(`Sending terms update notification for version ${termsVersion}`);

    // Fetch all users who need to be notified (those who accepted before the update)
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id, email, first_name, full_name, terms_accepted_at")
      .or(`terms_accepted_at.is.null,terms_accepted_at.lt.${termsUpdatedAt}`);

    if (profilesError) {
      console.error("Error fetching profiles:", profilesError);
      throw new Error(`Failed to fetch profiles: ${profilesError.message}`);
    }

    console.log(`Found ${profiles?.length || 0} users to notify`);

    if (!profiles || profiles.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "No users need to be notified",
          notified: 0 
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    const senderEmail = fromEmail || "updates@resend.dev";
    const emailSubject = subject || "Important: Terms of Service and Privacy Policy Updated";

    const results = {
      sent: 0,
      failed: 0,
      errors: [] as string[],
    };

    // Escape HTML entities to prevent injection
    const escapeHtml = (text: string): string => {
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    };

    // Send emails to each user
    for (const profile of profiles) {
      const rawUserName = profile.first_name || profile.full_name || "Valued User";
      const userName = escapeHtml(rawUserName);
      const safeVersion = escapeHtml(termsVersion);
      
      try {
        const { error: emailError } = await resend.emails.send({
          from: `Remit App <${senderEmail}>`,
          to: [profile.email],
          subject: emailSubject,
          html: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0;">
                <h1 style="color: white; margin: 0; font-size: 24px;">Important Update</h1>
              </div>
              
              <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
                <p style="font-size: 16px;">Hello ${userName},</p>
                
                <p style="font-size: 16px;">We've made important updates to our <strong>Terms of Service</strong> and <strong>Privacy Policy</strong>.</p>
                
                <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                  <p style="margin: 0; font-size: 14px; color: #666;">
                    <strong>Version:</strong> ${safeVersion}<br>
                    <strong>Updated:</strong> ${new Date(termsUpdatedAt).toLocaleDateString('en-US', { 
                      year: 'numeric', 
                      month: 'long', 
                      day: 'numeric' 
                    })}
                  </p>
                </div>
                
                <p style="font-size: 16px;">To continue using our services, please log in to your account and review and accept the updated terms.</p>
                
                <p style="font-size: 16px;">Key changes include:</p>
                <ul style="font-size: 14px; color: #555;">
                  <li>Updated data handling procedures</li>
                  <li>Clarified service terms</li>
                  <li>Enhanced privacy protections</li>
                </ul>
                
                <p style="font-size: 14px; color: #888; margin-top: 30px;">
                  If you have any questions about these changes, please don't hesitate to contact our support team.
                </p>
                
                <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
                
                <p style="font-size: 12px; color: #999; margin: 0;">
                  You're receiving this email because you have an account with us. This is a service notification regarding important changes to our terms.
                </p>
              </div>
            </body>
            </html>
          `,
        });

        if (emailError) {
          console.error(`Failed to send email to ${profile.email}:`, emailError);
          results.failed++;
          results.errors.push(`${profile.email}: ${emailError.message}`);
        } else {
          console.log(`Email sent successfully to ${profile.email}`);
          results.sent++;
        }
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        console.error(`Error sending to ${profile.email}:`, err);
        results.failed++;
        results.errors.push(`${profile.email}: ${errorMessage}`);
      }
    }

    console.log(`Notification complete. Sent: ${results.sent}, Failed: ${results.failed}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Sent ${results.sent} emails, ${results.failed} failed`,
        ...results,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in send-terms-update-notification:", error);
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