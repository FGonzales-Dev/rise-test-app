import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { useAdminRole } from '@/hooks/useAdminRole';
import { SenderDatabase } from '@/components/admin/SenderDatabase';
import { RecipientDatabase } from '@/components/admin/RecipientDatabase';
import { AdminTransactionHistory } from '@/components/admin/AdminTransactionHistory';
import { ComplianceDashboard } from '@/components/admin/ComplianceDashboard';
import { RoleManagement } from '@/components/admin/RoleManagement';
import { AuditLogViewer } from '@/components/admin/AuditLogViewer';
import { GeneralDisbursementTracker } from '@/components/admin/GeneralDisbursementTracker';
import { TermsVersionHistory } from '@/components/admin/TermsVersionHistory';
import { CarouselAdManager } from '@/components/admin/CarouselAdManager';
import { TimezoneToggle } from '@/components/admin/TimezoneToggle';
import { useDisbursementNotifications } from '@/hooks/useDisbursementNotifications';
import { supabase } from '@/integrations/supabase/client';
import { Shield, ArrowLeft, Loader2, Users, UserCheck, ArrowLeftRight, FileText, Crown, ClipboardList, Banknote, ScrollText, Image } from 'lucide-react';
import riseLogo from "@/assets/rise-logo.png";

const Admin = () => {
  const navigate = useNavigate();
  const { isAdmin, loading } = useAdminRole();
  
  // Enable real-time notifications for disbursement status changes
  useDisbursementNotifications();

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate('/auth');
      }
    };
    checkAuth();
  }, [navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <Shield className="h-16 w-16 text-muted-foreground" />
        <h1 className="text-2xl font-bold">Access Denied</h1>
        <p className="text-muted-foreground">You don't have permission to access the admin dashboard.</p>
        <Button onClick={() => navigate('/')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Home
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-lg">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img src={riseLogo} alt="RISE" className="h-10 w-auto" />
              <div>
                <span className="text-xl font-bold">Admin Dashboard</span>
                <p className="text-sm text-muted-foreground">Manage users, transactions & compliance</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <TimezoneToggle />
              <Button variant="outline" onClick={() => navigate('/')}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to App
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="senders" className="space-y-6">
          <TabsList className="grid w-full max-w-6xl grid-cols-9">
            <TabsTrigger value="senders" className="gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Senders</span>
            </TabsTrigger>
            <TabsTrigger value="recipients" className="gap-2">
              <UserCheck className="h-4 w-4" />
              <span className="hidden sm:inline">Recipients</span>
            </TabsTrigger>
            <TabsTrigger value="transactions" className="gap-2">
              <ArrowLeftRight className="h-4 w-4" />
              <span className="hidden sm:inline">Transactions</span>
            </TabsTrigger>
            <TabsTrigger value="compliance" className="gap-2">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Compliance</span>
            </TabsTrigger>
            <TabsTrigger value="disbursements" className="gap-2">
              <Banknote className="h-4 w-4" />
              <span className="hidden sm:inline">Disbursements</span>
            </TabsTrigger>
            <TabsTrigger value="roles" className="gap-2">
              <Crown className="h-4 w-4" />
              <span className="hidden sm:inline">Roles</span>
            </TabsTrigger>
            <TabsTrigger value="audit" className="gap-2">
              <ClipboardList className="h-4 w-4" />
              <span className="hidden sm:inline">Audit</span>
            </TabsTrigger>
            <TabsTrigger value="terms" className="gap-2">
              <ScrollText className="h-4 w-4" />
              <span className="hidden sm:inline">Terms</span>
            </TabsTrigger>
            <TabsTrigger value="carousel" className="gap-2">
              <Image className="h-4 w-4" />
              <span className="hidden sm:inline">Carousel</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="senders">
            <SenderDatabase />
          </TabsContent>

          <TabsContent value="recipients">
            <RecipientDatabase />
          </TabsContent>

          <TabsContent value="transactions">
            <AdminTransactionHistory />
          </TabsContent>

          <TabsContent value="compliance">
            <ComplianceDashboard />
          </TabsContent>

          <TabsContent value="disbursements">
            <GeneralDisbursementTracker />
          </TabsContent>

          <TabsContent value="roles">
            <RoleManagement />
          </TabsContent>

          <TabsContent value="audit">
            <AuditLogViewer />
          </TabsContent>

          <TabsContent value="terms">
            <TermsVersionHistory />
          </TabsContent>

          <TabsContent value="carousel">
            <CarouselAdManager />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Admin;
