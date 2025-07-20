/**
 * Enhanced Tooltip Component
 * Provides rich tooltips with support for markdown, images, and interactive elements
 */

import React, { useState } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { HelpCircle, Info, AlertCircle } from 'lucide-react';
import Markdown from 'react-markdown';

export interface EnhancedTooltipProps {
  children: React.ReactNode;
  content: React.ReactNode | string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  delayDuration?: number;
  skipDelayDuration?: number;
  className?: string;
  contentClassName?: string;
  interactive?: boolean;
  variant?: 'default' | 'info' | 'help' | 'warning';
  maxWidth?: number | string;
  showArrow?: boolean;
}

export function EnhancedTooltip({
  children,
  content,
  side = 'top',
  align = 'center',
  delayDuration = 300,
  skipDelayDuration = 300,
  className,
  contentClassName,
  interactive = false,
  variant = 'default',
  maxWidth = 320,
  showArrow = true,
}: EnhancedTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Handle interactive tooltips
  const handleMouseEnter = () => {
    if (interactive) {
      setIsOpen(true);
    }
  };

  const handleMouseLeave = () => {
    if (interactive) {
      setIsOpen(false);
    }
  };

  // Determine icon based on variant
  const renderIcon = () => {
    if (variant === 'info') {
      return <Info className="w-4 h-4 text-blue-500" />;
    } else if (variant === 'help') {
      return <HelpCircle className="w-4 h-4 text-purple-500" />;
    } else if (variant === 'warning') {
      return <AlertCircle className="w-4 h-4 text-amber-500" />;
    }
    return null;
  };

  // Determine if content is markdown
  const isMarkdown = typeof content === 'string' && (
    content.includes('#') || 
    content.includes('*') || 
    content.includes('`') || 
    content.includes('[') ||
    content.includes('>')
  );

  return (
    <TooltipProvider delayDuration={delayDuration} skipDelayDuration={skipDelayDuration}>
      <Tooltip open={interactive ? isOpen : undefined}>
        <TooltipTrigger 
          className={cn("cursor-help", className)} 
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onClick={() => interactive && setIsOpen(!isOpen)}
        >
          {children}
        </TooltipTrigger>
        <AnimatePresence>
          <TooltipContent 
            side={side} 
            align={align} 
            className={cn(
              "z-50 overflow-hidden",
              interactive && "interactive-tooltip",
              variant === 'info' && "bg-blue-50 border-blue-200",
              variant === 'help' && "bg-purple-50 border-purple-200",
              variant === 'warning' && "bg-amber-50 border-amber-200",
              contentClassName
            )}
            style={{ maxWidth }}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            sideOffset={5}
            asChild
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.15 }}
            >
              <div className="flex gap-2">
                {renderIcon()}
                <div className="flex-1">
                  {isMarkdown ? (
                    <Markdown className="prose prose-sm max-w-none dark:prose-invert">
                      {content as string}
                    </Markdown>
                  ) : (
                    content
                  )}
                </div>
              </div>
              {showArrow && (
                <div className="tooltip-arrow" data-side={side} data-align={align} />
              )}
            </motion.div>
          </TooltipContent>
        </AnimatePresence>
      </Tooltip>
    </TooltipProvider>
  );
}

export interface HelpTooltipProps {
  content: React.ReactNode | string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  className?: string;
  iconClassName?: string;
  variant?: 'info' | 'help' | 'warning';
  interactive?: boolean;
}

export function HelpTooltip({
  content,
  side = 'top',
  align = 'center',
  className,
  iconClassName,
  variant = 'help',
  interactive = false,
}: HelpTooltipProps) {
  const Icon = variant === 'info' 
    ? Info 
    : variant === 'warning' 
      ? AlertCircle 
      : HelpCircle;

  const iconColor = variant === 'info' 
    ? "text-blue-500" 
    : variant === 'warning' 
      ? "text-amber-500" 
      : "text-purple-500";

  return (
    <EnhancedTooltip
      content={content}
      side={side}
      align={align}
      variant={variant}
      interactive={interactive}
      className={className}
    >
      <Icon className={cn("w-4 h-4", iconColor, iconClassName)} />
    </EnhancedTooltip>
  );
}