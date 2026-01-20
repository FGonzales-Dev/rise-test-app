import { Globe, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTimezone } from '@/contexts/TimezoneContext';
import { getTimezoneLabel } from '@/lib/timezone';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export const TimezoneToggle = () => {
  const { preference, setPreference, isLoading } = useTimezone();

  const handleToggle = () => {
    setPreference(preference === 'utc8' ? 'local' : 'utc8');
  };

  if (isLoading) {
    return (
      <Button variant="ghost" size="sm" disabled>
        <Loader2 className="h-4 w-4 animate-spin" />
      </Button>
    );
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            onClick={handleToggle}
            className="gap-2"
          >
            <Globe className="h-4 w-4" />
            <span className="hidden sm:inline">{getTimezoneLabel(preference)}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Click to switch to {preference === 'utc8' ? 'local time' : 'UTC+8'}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
