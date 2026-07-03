import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, Moon, Sun, Plus, LogOut, UserCircle2, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GlobalSearch } from "./GlobalSearch";
import { NotificationsMenu } from "./NotificationsMenu";
import { LeadFormDialog } from "@/components/leads/LeadFormDialog";
import { useTheme } from "@/store/theme";
import { useAuth } from "@/store/auth";

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { theme, toggle } = useTheme();
  const { user, logout, authDisabled } = useAuth();
  const navigate = useNavigate();
  const [quickAdd, setQuickAdd] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-md">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu}>
        <Menu className="h-5 w-5" />
      </Button>

      <div className="flex flex-1 items-center">
        <GlobalSearch />
      </div>

      <Button onClick={() => setQuickAdd(true)} className="hidden sm:inline-flex">
        <Plus className="h-4 w-4" /> Quick Add Lead
      </Button>
      <Button onClick={() => setQuickAdd(true)} size="icon" className="sm:hidden">
        <Plus className="h-4 w-4" />
      </Button>

      <Button variant="ghost" size="icon" onClick={toggle} title="Toggle theme">
        {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
      </Button>

      <NotificationsMenu />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-accent">
            <Avatar name={user?.name ?? "U"} color={user?.avatarColor} size={32} />
            <span className="hidden text-left md:block">
              <span className="block text-sm font-medium leading-tight">{user?.name}</span>
              <span className="block text-[11px] capitalize text-muted-foreground">{user?.role.toLowerCase()}</span>
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>{user?.email}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => navigate("/settings")}>
            <UserCircle2 /> Settings
          </DropdownMenuItem>
          {!authDisabled && user?.role === "ADMIN" && (
            <DropdownMenuItem onClick={() => navigate("/settings?tab=security")}>
              <KeyRound /> Change Password
            </DropdownMenuItem>
          )}
          {!authDisabled && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => {
                  logout();
                  navigate("/login");
                }}
              >
                <LogOut /> Sign Out
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <LeadFormDialog open={quickAdd} onOpenChange={setQuickAdd} />
    </header>
  );
}
