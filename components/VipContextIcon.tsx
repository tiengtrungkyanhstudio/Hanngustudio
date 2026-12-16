'use client';

import React from 'react';
import {
  Briefcase,
  ChefHat,
  Factory,
  Handshake,
  MessageCircle,
  Plane,
  Sparkles,
  UtensilsCrossed,
  Wrench,
} from 'lucide-react';
import type { VipContextIconName } from '@/lib/vipContexts';

interface VipContextIconProps {
  name?: VipContextIconName | 'custom';
  className?: string;
}

export function VipContextIcon({
  name = 'custom',
  className = 'h-4 w-4',
}: VipContextIconProps) {
  switch (name) {
    case 'MessageCircle':
      return <MessageCircle className={className} />;
    case 'Briefcase':
      return <Briefcase className={className} />;
    case 'Factory':
      return <Factory className={className} />;
    case 'Wrench':
      return <Wrench className={className} />;
    case 'ChefHat':
      return <ChefHat className={className} />;
    case 'UtensilsCrossed':
      return <UtensilsCrossed className={className} />;
    case 'Plane':
      return <Plane className={className} />;
    case 'Handshake':
      return <Handshake className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}
