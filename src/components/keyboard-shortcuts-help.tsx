/**
 * Keyboard Shortcuts Help Dialog
 * Displays available keyboard shortcuts in a dialog
 */

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { KeyboardShortcut, useKeyboardShortcuts } from '@/lib/keyboard-shortcuts';
import { Keyboard } from 'lucide-react';
import { AnimatedList } from '@/components/ui/animated-container';

export interface KeyboardShortcutsHelpProps {
  trigger?: React.ReactNode;
}

export function KeyboardShortcutsHelp({ trigger }: KeyboardShortcutsHelpProps) {
  const { shortcuts } = useKeyboardShortcuts();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  // Group shortcuts by category
  const categories = Array.from(
    new Set(shortcuts.map((shortcut) => shortcut.category))
  );

  // Filter shortcuts based on search query and active tab
  const filteredShortcuts = shortcuts.filter((shortcut) => {
    const matchesSearch =
      searchQuery === '' ||
      shortcut.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      shortcut.keys.join('+').toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = activeTab === 'all' || shortcut.category === activeTab;

    return matchesSearch && matchesCategory;
  });

  return (
    <Dialog>
      <DialogTrigger asChild>
        {trigger || (
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            data-shortcut="show-help"
          >
            <Keyboard className="w-4 h-4" />
            <span>Atajos de Teclado</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Atajos de Teclado</DialogTitle>
          <DialogDescription>
            Utiliza estos atajos para mejorar tu productividad.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          <Input
            placeholder="Buscar atajos..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="mb-4"
          />

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="mb-4">
              <TabsTrigger value="all">Todos</TabsTrigger>
              {categories.map((category) => (
                <TabsTrigger key={category} value={category}>
                  {category}
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value={activeTab} className="mt-0">
              <ScrollArea className="h-[300px] pr-4">
                <AnimatedList
                  items={filteredShortcuts}
                  keyExtractor={(shortcut) => shortcut.id}
                  renderItem={(shortcut) => (
                    <ShortcutItem shortcut={shortcut} />
                  )}
                  staggerDelay={0.03}
                />
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface ShortcutItemProps {
  shortcut: KeyboardShortcut;
}

function ShortcutItem({ shortcut }: ShortcutItemProps) {
  return (
    <div className="flex items-center justify-between py-2 border-b last:border-0">
      <div>
        <div className="font-medium">{shortcut.description}</div>
        <div className="text-sm text-muted-foreground">{shortcut.category}</div>
      </div>
      <div className="flex gap-1">
        {shortcut.keys.map((key, index) => (
          <React.Fragment key={index}>
            <kbd className="px-2 py-1 text-xs font-semibold text-gray-800 bg-gray-100 border border-gray-200 rounded dark:bg-gray-700 dark:text-gray-100 dark:border-gray-600">
              {key}
            </kbd>
            {index < shortcut.keys.length - 1 && (
              <span className="mx-1 text-gray-500">+</span>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}