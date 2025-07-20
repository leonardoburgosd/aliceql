'use client';

import { useState, useEffect } from 'react';
import { useElectron } from '@/hooks/use-electron';
import { Badge } from '@/components/ui/badge';

export function VersionIndicator() {
  const { isElectron, getVersion } = useElectron();
  const [version, setVersion] = useState<string>('');

  useEffect(() => {
    const loadVersion = async () => {
      const ver = await getVersion();
      setVersion(ver);
    };

    loadVersion();
  }, [getVersion]);

  if (!version) return null;

  return (
    <div className="flex items-center gap-2">
      <Badge variant={isElectron ? "default" : "secondary"}>
        {isElectron ? '🖥️ Desktop' : '🌐 Web'} v{version}
      </Badge>
    </div>
  );
}