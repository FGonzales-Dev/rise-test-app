import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // 1. Verify Authorization header exists
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      console.error('[create-admin-user] No authorization header');
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Missing authorization token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // 2. Validate the requesting user's token
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: userError } = await supabaseAuth.auth.getUser(token);
    
    if (userError || !userData?.user) {
      console.error('[create-admin-user] Invalid token:', userError?.message);
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const requestingUserId = userData.user.id;

    // 3. Create admin client for privileged operations
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // 4. Verify the requesting user is an admin
    const { data: adminRole, error: roleError } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', requestingUserId)
      .eq('role', 'admin')
      .maybeSingle();

    if (roleError) {
      console.error('[create-admin-user] Role check error:', roleError.message);
      return new Response(
        JSON.stringify({ error: 'Internal error checking permissions' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!adminRole) {
      console.error('[create-admin-user] Non-admin user attempted admin creation:', requestingUserId);
      
      // Log this security event
      await supabaseAdmin.from('admin_audit_logs').insert({
        admin_user_id: requestingUserId,
        action: 'admin_creation_denied',
        details: { reason: 'User does not have admin privileges' },
        ip_address: req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'unknown',
      });

      return new Response(
        JSON.stringify({ error: 'Forbidden: Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 5. Parse and validate request body
    const { email, password } = await req.json();

    if (!email || !password) {
      return new Response(
        JSON.stringify({ error: 'Email and password are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Password validation
    if (password.length < 8) {
      return new Response(
        JSON.stringify({ error: 'Password must be at least 8 characters' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[create-admin-user] Admin ${requestingUserId} creating new admin: ${email}`);

    // 6. Create the user using admin API
    const { data: newUserData, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (createError) {
      // Check if user already exists
      if (createError.message.includes('already been registered')) {
        console.log(`[create-admin-user] User ${email} already exists, fetching user ID...`);
        
        // Get existing user
        const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers();
        
        if (listError) {
          throw listError;
        }
        
        const existingUser = users?.find(u => u.email === email);
        
        if (!existingUser) {
          throw new Error('Could not find existing user');
        }

        // Add admin role if not already present
        const { data: existingRole } = await supabaseAdmin
          .from('user_roles')
          .select('*')
          .eq('user_id', existingUser.id)
          .eq('role', 'admin')
          .maybeSingle();

        if (!existingRole) {
          const { error: newRoleError } = await supabaseAdmin
            .from('user_roles')
            .insert({ user_id: existingUser.id, role: 'admin' });

          if (newRoleError) {
            console.error('[create-admin-user] Error adding admin role:', newRoleError);
            throw newRoleError;
          }

          // Log the successful admin role assignment
          await supabaseAdmin.from('admin_audit_logs').insert({
            admin_user_id: requestingUserId,
            target_user_id: existingUser.id,
            action: 'admin_role_granted',
            details: { email: existingUser.email },
            ip_address: req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'unknown',
          });

          console.log(`[create-admin-user] Added admin role for existing user: ${email}`);
        } else {
          console.log(`[create-admin-user] User ${email} already has admin role`);
        }

        return new Response(
          JSON.stringify({ 
            success: true, 
            message: `User ${email} already exists and has been granted admin role`,
            userId: existingUser.id 
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw createError;
    }

    console.log(`[create-admin-user] User created successfully: ${newUserData.user?.id}`);

    // 7. Add admin role
    const { error: insertRoleError } = await supabaseAdmin
      .from('user_roles')
      .insert({ user_id: newUserData.user!.id, role: 'admin' });

    if (insertRoleError) {
      console.error('[create-admin-user] Error adding admin role:', insertRoleError);
      // Rollback: delete the created user
      await supabaseAdmin.auth.admin.deleteUser(newUserData.user!.id);
      throw insertRoleError;
    }

    // 8. Log the successful admin creation
    await supabaseAdmin.from('admin_audit_logs').insert({
      admin_user_id: requestingUserId,
      target_user_id: newUserData.user!.id,
      action: 'admin_user_created',
      details: { email: newUserData.user!.email },
      ip_address: req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'unknown',
    });

    console.log(`[create-admin-user] Admin role added for user: ${email}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Admin user ${email} created successfully`,
        userId: newUserData.user?.id 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('[create-admin-user] Error:', errorMessage);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
