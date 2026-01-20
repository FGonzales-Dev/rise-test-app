import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Users, Search, Loader2 } from 'lucide-react';
import { formatDateTimeInAdminTz } from '@/lib/timezone';
import { useTimezone } from '@/contexts/TimezoneContext';
import { TablePagination } from './TablePagination';
import { usePagination } from '@/hooks/usePagination';
import { SortableTableHead } from './SortableTableHead';
import { TimezoneTableHead } from './TimezoneTableHead';
import { useTableSort } from '@/hooks/useTableSort';

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  phone_number: string | null;
  created_at: string;
}

const formatFullName = (profile: Profile): string => {
  const parts = [profile.first_name, profile.middle_name, profile.last_name].filter(Boolean);
  if (parts.length > 0) return parts.join(' ');
  return profile.full_name || '-';
};

export const SenderDatabase = () => {
  const { preference: tzPreference } = useTimezone();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchProfiles();
  }, []);

  const fetchProfiles = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProfiles(data || []);
    } catch (error) {
      console.error('Error fetching profiles:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredProfiles = useMemo(() => {
    const searchLower = search.toLowerCase();
    return profiles.filter(profile =>
      profile.email.toLowerCase().includes(searchLower) ||
      profile.first_name?.toLowerCase().includes(searchLower) ||
      profile.middle_name?.toLowerCase().includes(searchLower) ||
      profile.last_name?.toLowerCase().includes(searchLower) ||
      profile.full_name?.toLowerCase().includes(searchLower) ||
      profile.phone_number?.includes(search)
    );
  }, [profiles, search]);

  const { sortedItems, sortConfig, requestSort } = useTableSort(filteredProfiles, 'created_at');
  const pagination = usePagination(sortedItems, { pageSize: 10 });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Sender Database
          </CardTitle>
          <Badge variant="secondary">{profiles.length} users</Badge>
        </div>
        <div className="relative mt-4">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by email, name, or phone..."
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
                  <SortableTableHead sortKey="email" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Profile)}>Email</SortableTableHead>
                  <SortableTableHead sortKey="first_name" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Profile)}>First Name</SortableTableHead>
                  <SortableTableHead sortKey="middle_name" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Profile)}>Middle Name</SortableTableHead>
                  <SortableTableHead sortKey="last_name" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Profile)}>Last Name</SortableTableHead>
                  <SortableTableHead sortKey="phone_number" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Profile)}>Phone</SortableTableHead>
                  <TimezoneTableHead preference={tzPreference} sortKey="created_at" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof Profile)}>Joined</TimezoneTableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.paginatedItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      No senders found
                    </TableCell>
                  </TableRow>
                ) : (
                  pagination.paginatedItems.map((profile) => (
                    <TableRow key={profile.id}>
                      <TableCell className="font-medium">{profile.email}</TableCell>
                      <TableCell>{profile.first_name || '-'}</TableCell>
                      <TableCell>{profile.middle_name || '-'}</TableCell>
                      <TableCell>{profile.last_name || '-'}</TableCell>
                      <TableCell>{profile.phone_number || '-'}</TableCell>
                      <TableCell>{formatDateTimeInAdminTz(new Date(profile.created_at), tzPreference)}</TableCell>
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
