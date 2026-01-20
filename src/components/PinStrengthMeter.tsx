import { useMemo } from 'react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface PinStrengthMeterProps {
  pin: string;
}

interface StrengthResult {
  score: number;
  label: string;
  color: string;
  feedback: string[];
}

const COMMON_PINS = [
  '0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999',
  '1234', '4321', '0123', '1230', '2345', '3456', '4567', '5678', '6789', '7890',
  '0987', '9876', '8765', '7654', '6543', '5432', '4321', '3210',
  '1212', '2121', '1313', '3131', '1414', '4141',
  '0001', '1000', '0010', '0100',
  '123456', '654321', '111111', '000000',
];

function calculatePinStrength(pin: string): StrengthResult {
  const feedback: string[] = [];
  let score = 0;

  // Length check
  if (pin.length >= 4) {
    score += 20;
  }
  if (pin.length >= 5) {
    score += 15;
  }
  if (pin.length >= 6) {
    score += 15;
    feedback.push('✓ Maximum length');
  } else if (pin.length >= 4) {
    feedback.push('Consider using 6 digits');
  }

  // Check for common PINs
  if (COMMON_PINS.includes(pin)) {
    score -= 30;
    feedback.push('⚠ Commonly used PIN');
  }

  // Check for repeated digits
  const uniqueDigits = new Set(pin.split('')).size;
  if (uniqueDigits === 1) {
    score -= 20;
    feedback.push('⚠ All same digits');
  } else if (uniqueDigits >= 4) {
    score += 20;
    feedback.push('✓ Good digit variety');
  } else if (uniqueDigits >= 3) {
    score += 10;
  }

  // Check for sequential patterns
  const isSequential = (p: string) => {
    const ascending = '0123456789';
    const descending = '9876543210';
    return ascending.includes(p) || descending.includes(p);
  };

  if (isSequential(pin)) {
    score -= 25;
    feedback.push('⚠ Sequential pattern');
  } else if (pin.length >= 4) {
    score += 15;
    feedback.push('✓ No sequential pattern');
  }

  // Check for repeated pairs (1212, 3434)
  const hasRepeatedPairs = /^(\d\d)\1+$/.test(pin);
  if (hasRepeatedPairs) {
    score -= 15;
    feedback.push('⚠ Repeated pattern');
  }

  // Normalize score
  score = Math.max(0, Math.min(100, score));

  // Determine strength level
  let label: string;
  let color: string;

  if (score < 30) {
    label = 'Weak';
    color = 'bg-destructive';
  } else if (score < 50) {
    label = 'Fair';
    color = 'bg-orange-500';
  } else if (score < 70) {
    label = 'Good';
    color = 'bg-yellow-500';
  } else {
    label = 'Strong';
    color = 'bg-green-500';
  }

  return { score, label, color, feedback };
}

export function PinStrengthMeter({ pin }: PinStrengthMeterProps) {
  const strength = useMemo(() => calculatePinStrength(pin), [pin]);

  if (pin.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2 mt-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">PIN Strength</span>
        <span className={cn(
          "font-medium",
          strength.score < 30 && "text-destructive",
          strength.score >= 30 && strength.score < 50 && "text-orange-500",
          strength.score >= 50 && strength.score < 70 && "text-yellow-600",
          strength.score >= 70 && "text-green-600"
        )}>
          {strength.label}
        </span>
      </div>
      
      <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
        <div 
          className={cn("h-full transition-all duration-300", strength.color)}
          style={{ width: `${strength.score}%` }}
        />
      </div>

      {strength.feedback.length > 0 && (
        <ul className="text-xs text-muted-foreground space-y-0.5">
          {strength.feedback.slice(0, 3).map((item, index) => (
            <li key={index} className={cn(
              item.startsWith('✓') && "text-green-600",
              item.startsWith('⚠') && "text-orange-500"
            )}>
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
