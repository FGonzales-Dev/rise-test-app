import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, startOfDay, endOfDay, isWithinInterval } from "date-fns";
import { formatDateTimeInAdminTz } from "@/lib/timezone";
import { TimezoneTableHead } from "./TimezoneTableHead";
import { useTimezone } from "@/contexts/TimezoneContext";
import { Loader2, Shield, Search, CalendarIcon, X, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePagination } from "@/hooks/usePagination";
import { TablePagination } from "@/components/admin/TablePagination";
import { exportToCSV } from "@/lib/csvExport";

interface AuditLog {
  id: string;
  admin_user_id: string;
  action: string;
  target_user_id: string | null;
  target_table: string | null;
  target_record_id: string | null;
  details: unknown;
  created_at: string;
}

interface AdminProfile {
  id: string;
  email: string;
  full_name: string | null;
}

const ACTION_TYPES = [
  'role_assigned',
  'role_removed',
  'user_viewed',
  'transaction_viewed',
  'compliance_report_viewed',
  'recipient_viewed',
  'sender_viewed',
  'settings_changed',
] as const;

const actionColors: Record<string, string> = {
  role_assigned: 'bg-green-500/10 text-green-500 border-green-500/20',
  role_removed: 'bg-red-500/10 text-red-500 border-red-500/20',
  user_viewed: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  transaction_viewed: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
  compliance_report_viewed: 'bg-orange-500/10 text-orange-500 border-orange-500/20',
  settings_changed: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  recipient_viewed: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/20',
  sender_viewed: 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20',
};

const formatAction = (action: string) => {
  return action.split('_').map(word => 
    word.charAt(0).toUpperCase() + word.slice(1)
  ).join(' ');
};

export const AuditLogViewer = () => {
  const { preference: tzPreference } = useTimezone();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [profiles, setProfiles] = useState<Record<string, AdminProfile>>({});
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();

  useEffect(() => {
    fetchAuditLogs();
  }, []);

  const fetchAuditLogs = async () => {
    setLoading(true);
    try {
      const { data: logsData, error: logsError } = await supabase
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (logsError) throw logsError;

      // Get unique admin user IDs
      const adminIds = [...new Set((logsData || []).map(log => log.admin_user_id))];
      
      if (adminIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, email, full_name')
          .in('id', adminIds);

        const profilesMap: Record<string, AdminProfile> = {};
        (profilesData || []).forEach(profile => {
          profilesMap[profile.id] = profile;
        });
        setProfiles(profilesMap);
      }

      setLogs(logsData || []);
    } catch (error) {
      console.error('Error fetching audit logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getAdminName = (userId: string) => {
    const profile = profiles[userId];
    return profile?.full_name || profile?.email || userId.slice(0, 8);
  };

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      // Search filter
      if (search) {
        const searchLower = search.toLowerCase();
        const adminName = getAdminName(log.admin_user_id).toLowerCase();
        const action = log.action.toLowerCase();
        const details = log.details ? JSON.stringify(log.details).toLowerCase() : '';
        
        if (!adminName.includes(searchLower) && 
            !action.includes(searchLower) && 
            !details.includes(searchLower)) {
          return false;
        }
      }

      // Action filter
      if (actionFilter !== 'all' && log.action !== actionFilter) {
        return false;
      }

      // Date range filter
      const logDate = new Date(log.created_at);
      if (startDate && endDate) {
        if (!isWithinInterval(logDate, { 
          start: startOfDay(startDate), 
          end: endOfDay(endDate) 
        })) {
          return false;
        }
      } else if (startDate) {
        if (logDate < startOfDay(startDate)) {
          return false;
        }
      } else if (endDate) {
        if (logDate > endOfDay(endDate)) {
          return false;
        }
      }

      return true;
    });
  }, [logs, search, actionFilter, startDate, endDate, profiles]);

  const {
    paginatedItems,
    currentPage,
    totalPages,
    pageSize,
    totalItems,
    goToPage,
    hasNextPage,
    hasPreviousPage,
    resetPage,
  } = usePagination(filteredLogs, { pageSize: 15 });

  // Reset to page 1 when filters change
  useEffect(() => {
    resetPage();
  }, [search, actionFilter, startDate, endDate]);

  const clearFilters = () => {
    setSearch('');
    setActionFilter('all');
    setStartDate(undefined);
    setEndDate(undefined);
  };

  const handleExportCSV = () => {
    const exportData = filteredLogs.map(log => ({
      timestamp: formatDateTimeInAdminTz(new Date(log.created_at), tzPreference),
      admin: getAdminName(log.admin_user_id),
      admin_user_id: log.admin_user_id,
      action: formatAction(log.action),
      target_user_id: log.target_user_id || '',
      target_table: log.target_table || '',
      target_record_id: log.target_record_id || '',
      details: log.details ? JSON.stringify(log.details) : '',
    }));

    exportToCSV(exportData, 'audit_logs', [
      { key: 'timestamp', header: 'Timestamp' },
      { key: 'admin', header: 'Admin' },
      { key: 'admin_user_id', header: 'Admin User ID' },
      { key: 'action', header: 'Action' },
      { key: 'target_user_id', header: 'Target User ID' },
      { key: 'target_table', header: 'Target Table' },
      { key: 'target_record_id', header: 'Target Record ID' },
      { key: 'details', header: 'Details' },
    ]);
  };

  const hasActiveFilters = search || actionFilter !== 'all' || startDate || endDate;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Audit Log
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              disabled={filteredLogs.length === 0}
            >
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
            <Badge variant="secondary">{filteredLogs.length} entries</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by admin, action, or details..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Action Type Filter */}
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="All Actions" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              {ACTION_TYPES.map((action) => (
                <SelectItem key={action} value={action}>
                  {formatAction(action)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Start Date */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full sm:w-[150px] justify-start text-left font-normal",
                  !startDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {startDate ? format(startDate, "MMM d, yyyy") : "Start Date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={startDate}
                onSelect={setStartDate}
                initialFocus
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>

          {/* End Date */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full sm:w-[150px] justify-start text-left font-normal",
                  !endDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {endDate ? format(endDate, "MMM d, yyyy") : "End Date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={endDate}
                onSelect={setEndDate}
                initialFocus
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <Button variant="ghost" size="icon" onClick={clearFilters} title="Clear filters">
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Table */}
        {filteredLogs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {logs.length === 0 ? 'No audit logs found' : 'No logs match your filters'}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TimezoneTableHead preference={tzPreference}>Timestamp</TimezoneTableHead>
                    <TableHead>Admin</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedItems.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {formatDateTimeInAdminTz(new Date(log.created_at), tzPreference)}
                      </TableCell>
                      <TableCell className="font-medium">
                        {getAdminName(log.admin_user_id)}
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant="outline" 
                          className={actionColors[log.action] || 'bg-muted'}
                        >
                          {formatAction(log.action)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-xs truncate">
                        {log.details && typeof log.details === 'object' && Object.keys(log.details as object).length > 0 
                          ? JSON.stringify(log.details)
                          : log.target_table 
                            ? `${log.target_table}${log.target_record_id ? `: ${log.target_record_id.slice(0, 8)}...` : ''}`
                            : '-'
                        }
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <TablePagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={goToPage}
              hasNextPage={hasNextPage}
              hasPreviousPage={hasPreviousPage}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
};
