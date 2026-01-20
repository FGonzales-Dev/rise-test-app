import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Plus, Send, FileText, CheckCircle2, XCircle, Clock, RefreshCw, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { formatDateTimeInAdminTz, formatYMDInAppTz } from '@/lib/timezone';
import { TimezoneTableHead } from './TimezoneTableHead';
import { useTimezone } from '@/contexts/TimezoneContext';

interface TermsVersion {
  id: string;
  version: string;
  updated_at: string;
  summary: string | null;
  notification_sent_at: string | null;
  notification_sent_count: number;
  notification_failed_count: number;
  created_by: string | null;
  created_at: string;
}

export function TermsVersionHistory() {
  const { preference: tzPreference } = useTimezone();
  const [versions, setVersions] = useState<TermsVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newVersion, setNewVersion] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchVersions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('terms_version_history')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Error fetching terms versions:', error);
      toast.error('Failed to load terms version history');
    } else {
      setVersions(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchVersions();
  }, []);

  const handleCreateVersion = async () => {
    if (!newVersion.trim()) {
      toast.error('Version is required');
      return;
    }

    setCreating(true);
    const { data: { user } } = await supabase.auth.getUser();

    const { error } = await supabase
      .from('terms_version_history')
      .insert({
        version: newVersion.trim(),
        updated_at: new Date().toISOString(),
        summary: newSummary.trim() || null,
        created_by: user?.id || null,
      });

    if (error) {
      console.error('Error creating version:', error);
      toast.error('Failed to create version');
    } else {
      toast.success('Terms version created', {
        description: 'Remember to update src/config/termsVersion.ts with the new version and date.',
        duration: 8000,
      });
      setNewVersion('');
      setNewSummary('');
      setDialogOpen(false);
      fetchVersions();
    }
    setCreating(false);
  };

  const handleSendNotifications = async (version: TermsVersion) => {
    setSending(version.id);

    try {
      const { data, error } = await supabase.functions.invoke('send-terms-update-notification', {
        body: {
          termsVersion: version.version,
          termsUpdatedAt: version.updated_at,
        },
      });

      if (error) throw error;

      // Update the version record with notification stats
      const { error: updateError } = await supabase
        .from('terms_version_history')
        .update({
          notification_sent_at: new Date().toISOString(),
          notification_sent_count: data.sent || 0,
          notification_failed_count: data.failed || 0,
        })
        .eq('id', version.id);

      if (updateError) {
        console.error('Error updating version:', updateError);
      }

      toast.success(`Sent ${data.sent} emails, ${data.failed} failed`);
      fetchVersions();
    } catch (error: any) {
      console.error('Error sending notifications:', error);
      toast.error(error.message || 'Failed to send notifications');
    }

    setSending(null);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Terms Version History
              </CardTitle>
              <CardDescription>
                Track terms updates and send notification emails to users
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={fetchVersions}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    New Version
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Terms Version</DialogTitle>
                    <DialogDescription>
                      Record a new terms of service or privacy policy update
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <Alert className="border-amber-500/50 bg-amber-500/10">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      <AlertDescription className="text-sm">
                        <strong>Important:</strong> After creating this version, remember to update{' '}
                        <code className="bg-muted px-1 py-0.5 rounded text-xs font-mono">
                          src/config/termsVersion.ts
                        </code>{' '}
                        with the new version number and date to trigger the re-acceptance flow.
                      </AlertDescription>
                    </Alert>
                    <div className="space-y-2">
                      <Label htmlFor="version">Version</Label>
                      <Input
                        id="version"
                        placeholder="e.g., 2.0.0"
                        value={newVersion}
                        onChange={(e) => setNewVersion(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="summary">Summary (optional)</Label>
                      <Textarea
                        id="summary"
                        placeholder="Brief description of changes..."
                        value={newSummary}
                        onChange={(e) => setNewSummary(e.target.value)}
                        rows={3}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleCreateVersion} disabled={creating}>
                      {creating && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Create
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {versions.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No terms versions recorded yet</p>
              <p className="text-sm">Create a new version to start tracking updates</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Version</TableHead>
                  <TimezoneTableHead preference={tzPreference}>Updated</TimezoneTableHead>
                  <TableHead>Summary</TableHead>
                  <TableHead>Notification Status</TableHead>
                  <TableHead>Sent / Failed</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {versions.map((version) => (
                  <TableRow key={version.id}>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        v{version.version}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {formatYMDInAppTz(new Date(version.updated_at), tzPreference)}
                    </TableCell>
                    <TableCell className="max-w-xs truncate">
                      {version.summary || <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      {version.notification_sent_at ? (
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                          <span className="text-sm">
                            {formatDateTimeInAdminTz(new Date(version.notification_sent_at), tzPreference)}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Clock className="h-4 w-4" />
                          <span className="text-sm">Not sent</span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {version.notification_sent_at ? (
                        <div className="flex items-center gap-2">
                          <span className="text-green-600 font-medium">
                            {version.notification_sent_count}
                          </span>
                          <span className="text-muted-foreground">/</span>
                          <span className="text-red-600 font-medium">
                            {version.notification_failed_count}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant={version.notification_sent_at ? 'outline' : 'default'}
                        onClick={() => handleSendNotifications(version)}
                        disabled={sending === version.id}
                      >
                        {sending === version.id ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4 mr-2" />
                        )}
                        {version.notification_sent_at ? 'Resend' : 'Send'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Versions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{versions.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Emails Sent
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {versions.reduce((sum, v) => sum + v.notification_sent_count, 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Failed Deliveries
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {versions.reduce((sum, v) => sum + v.notification_failed_count, 0)}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
