import { MainView } from '@/components/dashboard/main-view';
import React from 'react';

export default function DashboardPage() {
  return (
    <div className="flex flex-col h-screen bg-[#181818] overflow-hidden">
      <MainView />
    </div>
  );
}