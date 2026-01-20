import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useAuditLog } from '@/hooks/useAuditLog';
import { Crown, Search, Loader2, Plus, Trash2 } from 'lucide-react';
import { formatDateTimeInAdminTz } from '@/lib/timezone';
import { TimezoneTableHead } from './TimezoneTableHead';
import { useTimezone } from '@/contexts/TimezoneContext';

interface UserRole {
  id: string;
  user_id: string;
  role: 'admin' | 'moderator' | 'user';
  created_at: string;
  user_email?: string;
}

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
}

export const RoleManagement = () => {
  const { preference: tzPreference } = useTimezone();
  const [userRoles, setUserRoles] = useState<UserRole[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState<'admin' | 'moderator' | 'user'>('user');
  const [assigning, setAssigning] = useState(false);
  const { toast } = useToast();
  const { logAction } = useAuditLog();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [rolesRes, profilesRes] = await Promise.all([
        supabase.from('user_roles').select('*').order('created_at', { ascending: false }),
        supabase.from('profiles').select('id, email, full_name'),
      ]);

      if (rolesRes.error) throw rolesRes.error;
      if (profilesRes.error) throw profilesRes.error;

      const profileMap = new Map(profilesRes.data?.map(p => [p.id, p.email]) || []);
      
      const rolesWithEmail = (rolesRes.data || []).map(role => ({
        ...role,
        user_email: profileMap.get(role.user_id) || 'Unknown',
      }));

      setUserRoles(rolesWithEmail);
      setProfiles(profilesRes.data || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to load role data',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAssignRole = async () => {
    if (!selectedUserId || !selectedRole) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Please select a user and role',
      });
      return;
    }

    setAssigning(true);
    try {
      const { error } = await supabase.from('user_roles').insert({
        user_id: selectedUserId,
        role: selectedRole,
      });

      if (error) {
        if (error.code === '23505') {
          toast({
            variant: 'destructive',
            title: 'Error',
            description: 'User already has this role',
          });
        } else {
          throw error;
        }
      } else {
        const targetProfile = profiles.find(p => p.id === selectedUserId);
        await logAction({
          action: 'role_assigned',
          targetUserId: selectedUserId,
          targetTable: 'user_roles',
          details: { role: selectedRole, email: targetProfile?.email },
        });
        toast({
          title: 'Success',
          description: 'Role assigned successfully',
        });
        setSelectedUserId('');
        fetchData();
      }
    } catch (error) {
      console.error('Error assigning role:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to assign role',
      });
    } finally {
      setAssigning(false);
    }
  };

  const handleRemoveRole = async (roleId: string, userId: string, role: string, userEmail?: string) => {
    try {
      const { error } = await supabase.from('user_roles').delete().eq('id', roleId);

      if (error) throw error;

      await logAction({
        action: 'role_removed',
        targetUserId: userId,
        targetTable: 'user_roles',
        targetRecordId: roleId,
        details: { role, email: userEmail },
      });

      toast({
        title: 'Success',
        description: 'Role removed successfully',
      });
      fetchData();
    } catch (error) {
      console.error('Error removing role:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to remove role',
      });
    }
  };

  const filteredRoles = userRoles.filter(role =>
    role.user_email?.toLowerCase().includes(search.toLowerCase()) ||
    role.role.toLowerCase().includes(search.toLowerCase())
  );

  const usersWithoutSelectedRole = profiles.filter(
    profile => !userRoles.some(r => r.user_id === profile.id && r.role === selectedRole)
  );

  const roleColors: Record<string, string> = {
    admin: 'bg-purple-500/10 text-purple-500',
    moderator: 'bg-blue-500/10 text-blue-500',
    user: 'bg-gray-500/10 text-gray-500',
  };

  return (
    <div className="space-y-6">
      {/* Assign Role Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Assign Role
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <Select value={selectedRole} onValueChange={(v) => setSelectedRole(v as 'admin' | 'moderator' | 'user')}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="moderator">Moderator</SelectItem>
                <SelectItem value="user">User</SelectItem>
              </SelectContent>
            </Select>

            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select user" />
              </SelectTrigger>
              <SelectContent>
                {usersWithoutSelectedRole.map((profile) => (
                  <SelectItem key={profile.id} value={profile.id}>
                    {profile.email} {profile.full_name ? `(${profile.full_name})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button onClick={handleAssignRole} disabled={assigning || !selectedUserId}>
              {assigning ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Assign
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* User Roles List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5" />
              User Roles
            </CardTitle>
            <Badge variant="secondary">{userRoles.length} assignments</Badge>
          </div>
          <div className="relative mt-4">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by email or role..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TimezoneTableHead preference={tzPreference}>Assigned</TimezoneTableHead>
                    <TableHead className="w-20">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRoles.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        No roles assigned yet
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRoles.map((role) => (
                      <TableRow key={role.id}>
                        <TableCell className="font-medium">{role.user_email}</TableCell>
                        <TableCell>
                          <Badge className={roleColors[role.role]}>
                            {role.role}
                          </Badge>
                        </TableCell>
                        <TableCell>{formatDateTimeInAdminTz(new Date(role.created_at), tzPreference)}</TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRemoveRole(role.id, role.user_id, role.role, role.user_email)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
