import { WifiOff } from 'lucide-react';

interface OfflineBannerProps {
  isOnline: boolean;
  isHindi: boolean;
}

export function OfflineBanner({ isOnline, isHindi }: OfflineBannerProps) {
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="assertive"
      className="flex shrink-0 items-center justify-center gap-2 border-b border-amber-500/30 bg-amber-500/15 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-200"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {isHindi
          ? 'आप ऑफ़लाइन हैं — सहेजी गई चैट उपलब्ध हैं। AI जवाब के लिए इंटरनेट चालू करें।'
          : 'You are offline — saved chats remain available. Reconnect to send new AI prompts.'}
      </span>
    </div>
  );
}
