import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Key, User, Shield, FileText, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";

export const AccountMenu = () => {
  const [initials, setInitials] = useState("U");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const fetchUserProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setEmail(user.email || "");

      // Try to get initials from profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name, last_name, full_name")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        let firstInitial = "";
        let lastInitial = "";
        let displayName = "";

        if (profile.first_name && profile.last_name) {
          firstInitial = profile.first_name.charAt(0).toUpperCase();
          lastInitial = profile.last_name.charAt(0).toUpperCase();
          displayName = `${profile.first_name} ${profile.last_name}`;
        } else if (profile.full_name) {
          const parts = profile.full_name.trim().split(" ");
          firstInitial = parts[0]?.charAt(0).toUpperCase() || "";
          lastInitial = parts[parts.length - 1]?.charAt(0).toUpperCase() || "";
          if (parts.length === 1) lastInitial = "";
          displayName = profile.full_name;
        }

        if (displayName) {
          setFullName(displayName);
        }

        if (firstInitial || lastInitial) {
          setInitials(`${firstInitial}${lastInitial}`);
        } else if (user.email) {
          setInitials(user.email.charAt(0).toUpperCase());
        }
      } else if (user.email) {
        setInitials(user.email.charAt(0).toUpperCase());
      }
    };

    fetchUserProfile();
  }, []);

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast({
        variant: "destructive",
        title: "Logout failed",
        description: error.message,
      });
    } else {
      toast({
        title: "Logged out successfully",
      });
      navigate("/auth");
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Avatar className="h-9 w-9 cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all">
            <AvatarFallback className="bg-primary text-primary-foreground font-medium text-sm">
              {initials}
            </AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              {fullName && (
                <p className="text-sm font-medium leading-none">{fullName}</p>
              )}
              <p className="text-xs leading-none text-muted-foreground truncate">
                {email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => navigate("/profile")}>
            <User className="mr-2 h-4 w-4" />
            Profile Settings
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setChangePasswordOpen(true)}>
            <Key className="mr-2 h-4 w-4" />
            Change Password
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate("/compliance")}>
            <Shield className="mr-2 h-4 w-4" />
            Compliance Info
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate("/terms")}>
            <FileText className="mr-2 h-4 w-4" />
            Terms of Service
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate("/privacy")}>
            <Lock className="mr-2 h-4 w-4" />
            Privacy Policy
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ChangePasswordDialog
        open={changePasswordOpen}
        onOpenChange={setChangePasswordOpen}
      />
    </>
  );
};
