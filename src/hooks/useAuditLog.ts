import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type AuditAction = 
  | 'role_assigned'
  | 'role_removed'
  | 'user_viewed'
  | 'transaction_viewed'
  | 'compliance_report_viewed'
  | 'recipient_viewed'
  | 'sender_viewed'
  | 'settings_changed';

interface AuditLogParams {
  action: AuditAction;
  targetUserId?: string;
  targetTable?: string;
  targetRecordId?: string;
  details?: Json;
}

export const useAuditLog = () => {
  const logAction = async ({
    action,
    targetUserId,
    targetTable,
    targetRecordId,
    details = {},
  }: AuditLogParams) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        console.error('No authenticated user for audit log');
        return;
      }

      const { error } = await supabase
        .from('admin_audit_logs')
        .insert([{
          admin_user_id: user.id,
          action,
          target_user_id: targetUserId || null,
          target_table: targetTable || null,
          target_record_id: targetRecordId || null,
          details: details ?? {},
        }]);

      if (error) {
        console.error('Failed to create audit log:', error);
      }
    } catch (err) {
      console.error('Error logging admin action:', err);
    }
  };

  return { logAction };
};
