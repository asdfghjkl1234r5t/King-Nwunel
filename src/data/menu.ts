import type { MenuCategory, MenuItem } from '../types';
import {
  MENU_CATEGORIES as RAW_CATEGORIES,
  MENU_ITEMS as RAW_ITEMS,
  RESTAURANT_INFO as RAW_INFO,
} from './menuCatalog.mjs';

export const MENU_CATEGORIES: MenuCategory[] = RAW_CATEGORIES as MenuCategory[];
export const MENU_ITEMS: MenuItem[] = RAW_ITEMS as MenuItem[];
export const RESTAURANT_INFO = RAW_INFO;
