import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { UserCheck, Search, Loader2 } from 'lucide-react';
import { formatDateTimeInAdminTz } from '@/lib/timezone';
import { useTimezone } from '@/contexts/TimezoneContext';
import { TablePagination } from './TablePagination';
import { usePagination } from '@/hooks/usePagination';
import { SortableTableHead } from './SortableTableHead';
import { TimezoneTableHead } from './TimezoneTableHead';
import { useTableSort } from '@/hooks/useTableSort';

interface Recipient {
  id: string;
  name: string;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  email: string;
  phone_number: string;
  address: string;
  currency: string;
  payment_method: string;
  created_at: string;
  user_id: string;
}

const formatFullName = (recipient: Recipient): string => {
  const parts = [recipient.first_name, recipient.middle_name, recipient.last_name].filter(Boolean);
  if (parts.length > 0) return parts.join(' ');
  return recipient.name || '-';
};

export const RecipientDatabase = () => {
  const { preference: tzPreference } = useTimezone();
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchRecipients();
  }, []);

  const fetchRecipients = async () => {
    try {
      const { data, error } = await supabase
        .from('recipients')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRecipients(data || []);
    } catch (error) {
      console.error('Error fetching recipients:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredRecipients = useMemo(() => {
    const searchLower = search.toLowerCase();
    return recipients.filter(recipient =>
      recipient.name?.toLowerCase().includes(searchLower) ||
      recipient.first_name?.toLowerCase().includes(searchLower) ||
      recipient.middle_name?.toLowerCase().includes(searchLower) ||
      recipient.last_name?.toLowerCase().includes(searchLower) ||
      recipient.email.toLowerCase().includes(searchLower) ||
      recipient.phone_number.includes(search)
    );
  }, [recipients, search]);

  const { sortedItems, sortConfig, requestSort } = useTableSort(filteredRecipients, 'created_at');
  const pagination = usePagination(sortedItems, { pageSize: 10 });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="h-5 w-5" />
            Recipient Database
          </CardTitle>
          <Badge variant="secondary">{recipients.length} recipients</Badge>
        </div>
        <div className="relative mt-4">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, or phone..."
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
                  <SortableTableHead sortKey="first_name" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Recipient)}>First Name</SortableTableHead>
                  <SortableTableHead sortKey="middle_name" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Recipient)}>Middle Name</SortableTableHead>
                  <SortableTableHead sortKey="last_name" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Recipient)}>Last Name</SortableTableHead>
                  <SortableTableHead sortKey="email" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Recipient)}>Email</SortableTableHead>
                  <SortableTableHead sortKey="phone_number" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Recipient)}>Phone</SortableTableHead>
                  <SortableTableHead sortKey="currency" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Recipient)}>Currency</SortableTableHead>
                  <SortableTableHead sortKey="payment_method" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Recipient)}>Payment Method</SortableTableHead>
                  <TimezoneTableHead preference={tzPreference} sortKey="created_at" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Recipient)}>Created</TimezoneTableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.paginatedItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground">
                      No recipients found
                    </TableCell>
                  </TableRow>
                ) : (
                  pagination.paginatedItems.map((recipient) => (
                    <TableRow key={recipient.id}>
                      <TableCell className="font-medium">{recipient.first_name || '-'}</TableCell>
                      <TableCell>{recipient.middle_name || '-'}</TableCell>
                      <TableCell>{recipient.last_name || '-'}</TableCell>
                      <TableCell>{recipient.email}</TableCell>
                      <TableCell>{recipient.phone_number}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{recipient.currency}</Badge>
                      </TableCell>
                      <TableCell>{recipient.payment_method}</TableCell>
                      <TableCell>{formatDateTimeInAdminTz(new Date(recipient.created_at), tzPreference)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <TablePagination
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              pageSize={pagination.pageSize}
              onPageChange={pagination.goToPage}
              hasNextPage={pagination.hasNextPage}
              hasPreviousPage={pagination.hasPreviousPage}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
};
