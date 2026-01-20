import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Shield, FileText, AlertTriangle, Loader2, Download, Globe } from 'lucide-react';
import { format, isAfter, isBefore, startOfDay, endOfDay } from 'date-fns';
import { formatDateTimeInAdminTz, formatYMDInAppTz } from '@/lib/timezone';
import { TimezoneTableHead } from './TimezoneTableHead';
import { useTimezone } from '@/contexts/TimezoneContext';
import { exportToCSV } from '@/lib/csvExport';
import { DateRangeFilter } from './DateRangeFilter';
import { TablePagination } from './TablePagination';
import { usePagination } from '@/hooks/usePagination';
import { StatusFilter } from './StatusFilter';

interface ComplianceReport {
  id: string;
  user_id: string;
  report_type: 'ctr' | 'str';
  amount_php: number;
  reason: string;
  status: string;
  created_at: string;
  filed_at: string | null;
  country: 'PH' | 'MX' | 'IN' | null;
}

interface SanctionsCheck {
  id: string;
  recipient_id: string;
  user_id: string;
  check_type: string;
  result: string;
  checked_at: string;
  match_details: unknown;
}

type CountryFilter = 'all' | 'PH' | 'MX' | 'IN';

const reportStatusOptions = [
  { value: 'pending', label: 'Pending' },
  { value: 'filed', label: 'Filed' },
  { value: 'reviewed', label: 'Reviewed' },
];

const sanctionsResultOptions = [
  { value: 'clear', label: 'Clear' },
  { value: 'match', label: 'Match' },
  { value: 'pending', label: 'Pending' },
];

// Mexico-specific report type labels
const getMexicoReportLabel = (reportType: string) => {
  switch (reportType) {
    case 'ctr':
      return 'SAT Report'; // Mexico equivalent of CTR
    case 'str':
      return 'UIF Filing'; // Mexico equivalent of STR (Unidad de Inteligencia Financiera)
    default:
      return reportType;
  }
};

// Get currency symbol based on country
const getCurrencyInfo = (country: 'PH' | 'MX' | 'IN' | null) => {
  if (country === 'MX') {
    return { symbol: '$', code: 'MXN', label: 'Amount (MXN)' };
  }
  if (country === 'IN') {
    return { symbol: '₹', code: 'INR', label: 'Amount (INR)' };
  }
  return { symbol: '₱', code: 'PHP', label: 'Amount (PHP)' };
};

export const ComplianceDashboard = () => {
  const { preference: tzPreference } = useTimezone();
  const [reports, setReports] = useState<ComplianceReport[]>([]);
  const [sanctionsChecks, setSanctionsChecks] = useState<SanctionsCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [reportStatusFilter, setReportStatusFilter] = useState('all');
  const [sanctionsResultFilter, setSanctionsResultFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState<CountryFilter>('all');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [reportsRes, sanctionsRes] = await Promise.all([
        supabase
          .from('compliance_reports')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('sanctions_checks')
          .select('*')
          .order('checked_at', { ascending: false })
          .limit(100),
      ]);

      if (reportsRes.error) throw reportsRes.error;
      if (sanctionsRes.error) throw sanctionsRes.error;

      setReports(reportsRes.data || []);
      setSanctionsChecks(sanctionsRes.data || []);
    } catch (error) {
      console.error('Error fetching compliance data:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterByDate = <T extends { created_at?: string; checked_at?: string }>(
    items: T[],
    dateField: 'created_at' | 'checked_at'
  ): T[] => {
    return items.filter(item => {
      const itemDate = new Date(item[dateField] as string);
      const matchesStartDate = !startDate || !isBefore(itemDate, startOfDay(startDate));
      const matchesEndDate = !endDate || !isAfter(itemDate, endOfDay(endDate));
      return matchesStartDate && matchesEndDate;
    });
  };

  const filteredReports = useMemo(() => {
    let filtered = filterByDate(reports, 'created_at');
    
    // Apply country filter
    if (countryFilter !== 'all') {
      filtered = filtered.filter(r => r.country === countryFilter);
    }
    
    // Apply status filter
    if (reportStatusFilter !== 'all') {
      filtered = filtered.filter(r => r.status === reportStatusFilter);
    }
    
    return filtered;
  }, [reports, startDate, endDate, reportStatusFilter, countryFilter]);

  const filteredSanctionsChecks = useMemo(() => {
    const dateFiltered = filterByDate(sanctionsChecks, 'checked_at');
    if (sanctionsResultFilter === 'all') return dateFiltered;
    return dateFiltered.filter(s => s.result === sanctionsResultFilter);
  }, [sanctionsChecks, startDate, endDate, sanctionsResultFilter]);

  // Philippines reports
  const phReports = filteredReports.filter(r => r.country === 'PH' || r.country === null);
  const phCtrReports = phReports.filter(r => r.report_type === 'ctr');
  const phStrReports = phReports.filter(r => r.report_type === 'str');

  // Mexico reports
  const mxReports = filteredReports.filter(r => r.country === 'MX');
  const mxSatReports = mxReports.filter(r => r.report_type === 'ctr'); // SAT reports
  const mxUifReports = mxReports.filter(r => r.report_type === 'str'); // UIF filings

  // Combined reports based on filter
  const ctrReports = countryFilter === 'MX' ? mxSatReports : 
                     countryFilter === 'PH' ? phCtrReports : 
                     filteredReports.filter(r => r.report_type === 'ctr');
  const strReports = countryFilter === 'MX' ? mxUifReports : 
                     countryFilter === 'PH' ? phStrReports : 
                     filteredReports.filter(r => r.report_type === 'str');
  
  const matchedSanctions = filteredSanctionsChecks.filter(s => s.result === 'match');

  const ctrPagination = usePagination(ctrReports, { pageSize: 10 });
  const strPagination = usePagination(strReports, { pageSize: 10 });
  const sanctionsPagination = usePagination(filteredSanctionsChecks, { pageSize: 10 });

  // Dynamic labels based on country filter
  const getReportLabels = () => {
    if (countryFilter === 'MX') {
      return { ctr: 'SAT Reports', str: 'UIF Filings' };
    }
    return { ctr: 'CTR Reports', str: 'STR Reports' };
  };

  const labels = getReportLabels();

  const handleExportCTR = () => {
    const exportData = ctrReports.map(r => ({
      ...r,
      created_at: formatDateTimeInAdminTz(new Date(r.created_at), tzPreference),
      filed_at: r.filed_at ? formatDateTimeInAdminTz(new Date(r.filed_at), tzPreference) : '',
    }));
    const filename = countryFilter === 'MX' ? 'sat_reports' : 'ctr_reports';
    const amountHeader = countryFilter === 'MX' ? 'Amount (MXN)' : 'Amount (PHP)';
    exportToCSV(exportData, filename, [
      { key: 'created_at', header: 'Date' },
      { key: 'country', header: 'Country' },
      { key: 'amount_php', header: amountHeader },
      { key: 'reason', header: 'Reason' },
      { key: 'status', header: 'Status' },
      { key: 'filed_at', header: 'Filed At' },
      { key: 'id', header: 'Report ID' },
    ]);
  };

  const handleExportSTR = () => {
    const exportData = strReports.map(r => ({
      ...r,
      created_at: formatDateTimeInAdminTz(new Date(r.created_at), tzPreference),
      filed_at: r.filed_at ? formatDateTimeInAdminTz(new Date(r.filed_at), tzPreference) : '',
    }));
    const filename = countryFilter === 'MX' ? 'uif_filings' : 'str_reports';
    const amountHeader = countryFilter === 'MX' ? 'Amount (MXN)' : 'Amount (PHP)';
    exportToCSV(exportData, filename, [
      { key: 'created_at', header: 'Date' },
      { key: 'country', header: 'Country' },
      { key: 'amount_php', header: amountHeader },
      { key: 'reason', header: 'Reason' },
      { key: 'status', header: 'Status' },
      { key: 'filed_at', header: 'Filed At' },
      { key: 'id', header: 'Report ID' },
    ]);
  };

  const handleExportSanctions = () => {
    const exportData = filteredSanctionsChecks.map(s => ({
      ...s,
      checked_at: formatDateTimeInAdminTz(new Date(s.checked_at), tzPreference),
      match_details: s.match_details ? JSON.stringify(s.match_details) : '',
    }));
    exportToCSV(exportData, 'sanctions_checks', [
      { key: 'checked_at', header: 'Date' },
      { key: 'check_type', header: 'Check Type' },
      { key: 'result', header: 'Result' },
      { key: 'match_details', header: 'Match Details' },
      { key: 'recipient_id', header: 'Recipient ID' },
      { key: 'id', header: 'Check ID' },
    ]);
  };

  const formatAmount = (amount: number, country: 'PH' | 'MX' | 'IN' | null) => {
    const { symbol } = getCurrencyInfo(country);
    return `${symbol}${amount.toLocaleString()}`;
  };

  const getCountryBadge = (country: 'PH' | 'MX' | 'IN' | null) => {
    if (country === 'MX') {
      return <Badge variant="outline" className="ml-2 bg-green-500/10 text-green-600">🇲🇽 MX</Badge>;
    }
    if (country === 'IN') {
      return <Badge variant="outline" className="ml-2 bg-orange-500/10 text-orange-600">🇮🇳 IN</Badge>;
    }
    return <Badge variant="outline" className="ml-2 bg-blue-500/10 text-blue-600">🇵🇭 PH</Badge>;
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Country Filter */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-muted-foreground" />
          <span className="text-sm font-medium">Country:</span>
        </div>
        <Select value={countryFilter} onValueChange={(v) => setCountryFilter(v as CountryFilter)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Select country" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Countries</SelectItem>
            <SelectItem value="PH">🇵🇭 Philippines</SelectItem>
            <SelectItem value="MX">🇲🇽 Mexico</SelectItem>
            <SelectItem value="IN">🇮🇳 India</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <FileText className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{ctrReports.length}</p>
                <p className="text-sm text-muted-foreground">{labels.ctr}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-500/10">
                <AlertTriangle className="h-5 w-5 text-red-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{strReports.length}</p>
                <p className="text-sm text-muted-foreground">{labels.str}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <Shield className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{sanctionsChecks.length}</p>
                <p className="text-sm text-muted-foreground">Sanctions Checks</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-500/10">
                <AlertTriangle className="h-5 w-5 text-orange-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{matchedSanctions.length}</p>
                <p className="text-sm text-muted-foreground">Sanctions Matches</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Mexico-specific info banner */}
      {countryFilter === 'MX' && (
        <Card className="border-green-500/30 bg-green-500/5">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <Globe className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <h4 className="font-semibold text-green-700 dark:text-green-400">Mexico Compliance (CNBV/SAT)</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  Showing SAT (Servicio de Administración Tributaria) reports and UIF (Unidad de Inteligencia Financiera) filings 
                  for Mexico corridor transactions. Reports follow CNBV regulations for money transfer operators.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            {countryFilter === 'MX' ? 'Mexico Compliance Reports' : 
             countryFilter === 'PH' ? 'Philippines Compliance Reports' : 
             'Compliance Reports & Checks'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 mb-4">
            <DateRangeFilter
              startDate={startDate}
              endDate={endDate}
              onStartDateChange={setStartDate}
              onEndDateChange={setEndDate}
            />
            <StatusFilter
              value={reportStatusFilter}
              onChange={setReportStatusFilter}
              options={reportStatusOptions}
              placeholder="Report status"
            />
            <StatusFilter
              value={sanctionsResultFilter}
              onChange={setSanctionsResultFilter}
              options={sanctionsResultOptions}
              placeholder="Sanctions result"
            />
          </div>
          <Tabs defaultValue="ctr">
            <div className="flex items-center justify-between mb-4">
              <TabsList>
                <TabsTrigger value="ctr">{labels.ctr} ({ctrReports.length})</TabsTrigger>
                <TabsTrigger value="str">{labels.str} ({strReports.length})</TabsTrigger>
                <TabsTrigger value="sanctions">Sanctions Checks ({filteredSanctionsChecks.length})</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="ctr" className="mt-4">
              <div className="flex justify-end mb-4">
                <Button variant="outline" size="sm" onClick={handleExportCTR} disabled={ctrReports.length === 0}>
                  <Download className="h-4 w-4 mr-2" />
                  Export {countryFilter === 'MX' ? 'SAT' : 'CTR'}
                </Button>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TimezoneTableHead preference={tzPreference}>Date</TimezoneTableHead>
                      {countryFilter === 'all' && <TableHead>Country</TableHead>}
                      <TableHead>{countryFilter === 'MX' ? 'Amount (MXN)' : 'Amount'}</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Status</TableHead>
                      <TimezoneTableHead preference={tzPreference}>Filed At</TimezoneTableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ctrPagination.paginatedItems.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={countryFilter === 'all' ? 6 : 5} className="text-center text-muted-foreground">
                          No {countryFilter === 'MX' ? 'SAT reports' : 'CTR reports'} found
                        </TableCell>
                      </TableRow>
                    ) : (
                      ctrPagination.paginatedItems.map((report) => (
                        <TableRow key={report.id}>
                          <TableCell>{formatDateTimeInAdminTz(new Date(report.created_at), tzPreference)}</TableCell>
                          {countryFilter === 'all' && (
                            <TableCell>{getCountryBadge(report.country)}</TableCell>
                          )}
                          <TableCell className="font-medium">{formatAmount(report.amount_php, report.country)}</TableCell>
                          <TableCell className="max-w-xs truncate">{report.reason}</TableCell>
                          <TableCell>
                            <Badge variant={report.status === 'filed' ? 'default' : 'secondary'}>
                              {report.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {report.filed_at ? formatYMDInAppTz(new Date(report.filed_at), tzPreference) : '-'}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                <TablePagination
                  currentPage={ctrPagination.currentPage}
                  totalPages={ctrPagination.totalPages}
                  totalItems={ctrPagination.totalItems}
                  pageSize={ctrPagination.pageSize}
                  onPageChange={ctrPagination.goToPage}
                  hasNextPage={ctrPagination.hasNextPage}
                  hasPreviousPage={ctrPagination.hasPreviousPage}
                />
              </div>
            </TabsContent>

            <TabsContent value="str" className="mt-4">
              <div className="flex justify-end mb-4">
                <Button variant="outline" size="sm" onClick={handleExportSTR} disabled={strReports.length === 0}>
                  <Download className="h-4 w-4 mr-2" />
                  Export {countryFilter === 'MX' ? 'UIF' : 'STR'}
                </Button>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TimezoneTableHead preference={tzPreference}>Date</TimezoneTableHead>
                      {countryFilter === 'all' && <TableHead>Country</TableHead>}
                      <TableHead>{countryFilter === 'MX' ? 'Amount (MXN)' : 'Amount'}</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Status</TableHead>
                      <TimezoneTableHead preference={tzPreference}>Filed At</TimezoneTableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {strPagination.paginatedItems.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={countryFilter === 'all' ? 6 : 5} className="text-center text-muted-foreground">
                          No {countryFilter === 'MX' ? 'UIF filings' : 'STR reports'} found
                        </TableCell>
                      </TableRow>
                    ) : (
                      strPagination.paginatedItems.map((report) => (
                        <TableRow key={report.id}>
                          <TableCell>{formatDateTimeInAdminTz(new Date(report.created_at), tzPreference)}</TableCell>
                          {countryFilter === 'all' && (
                            <TableCell>{getCountryBadge(report.country)}</TableCell>
                          )}
                          <TableCell className="font-medium">{formatAmount(report.amount_php, report.country)}</TableCell>
                          <TableCell className="max-w-xs truncate">{report.reason}</TableCell>
                          <TableCell>
                            <Badge variant={report.status === 'filed' ? 'default' : 'destructive'}>
                              {report.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {report.filed_at ? formatYMDInAppTz(new Date(report.filed_at), tzPreference) : '-'}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                <TablePagination
                  currentPage={strPagination.currentPage}
                  totalPages={strPagination.totalPages}
                  totalItems={strPagination.totalItems}
                  pageSize={strPagination.pageSize}
                  onPageChange={strPagination.goToPage}
                  hasNextPage={strPagination.hasNextPage}
                  hasPreviousPage={strPagination.hasPreviousPage}
                />
              </div>
            </TabsContent>

            <TabsContent value="sanctions" className="mt-4">
              <div className="flex justify-end mb-4">
                <Button variant="outline" size="sm" onClick={handleExportSanctions} disabled={sanctionsChecks.length === 0}>
                  <Download className="h-4 w-4 mr-2" />
                  Export Sanctions
                </Button>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TimezoneTableHead preference={tzPreference}>Date</TimezoneTableHead>
                      <TableHead>Check Type</TableHead>
                      <TableHead>Result</TableHead>
                      <TableHead>Match Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sanctionsPagination.paginatedItems.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                          No sanctions checks found
                        </TableCell>
                      </TableRow>
                    ) : (
                      sanctionsPagination.paginatedItems.map((check) => (
                        <TableRow key={check.id}>
                          <TableCell>{formatDateTimeInAdminTz(new Date(check.checked_at), tzPreference)}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{check.check_type}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={check.result === 'clear' ? 'default' : 'destructive'}
                              className={check.result === 'clear' ? 'bg-green-500/10 text-green-500' : ''}
                            >
                              {check.result}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {check.match_details ? JSON.stringify(check.match_details).slice(0, 50) + '...' : '-'}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                <TablePagination
                  currentPage={sanctionsPagination.currentPage}
                  totalPages={sanctionsPagination.totalPages}
                  totalItems={sanctionsPagination.totalItems}
                  pageSize={sanctionsPagination.pageSize}
                  onPageChange={sanctionsPagination.goToPage}
                  hasNextPage={sanctionsPagination.hasNextPage}
                  hasPreviousPage={sanctionsPagination.hasPreviousPage}
                />
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};
