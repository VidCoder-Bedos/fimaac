import {
  Landmark, Receipt, Banknote, Mailbox, Wallet, Users, Handshake, ClipboardList,
  Scale, Ship, Package, Building2, FileText, ContactRound, ScrollText, BadgeCheck,
  FolderOpen, CalendarDays, House, Tag, Bookmark, Megaphone, ChartColumn,
  ChartLine, Search, Lightbulb, LockKeyhole, Bot,
  type LucideIcon,
} from "lucide-react";

/** Pictogrammes décoratifs des catalogues : les libellés restent la source accessible. */
const ICONES: Record<string, LucideIcon> = {
  landmark: Landmark, receipt: Receipt, banknote: Banknote, mailbox: Mailbox,
  wallet: Wallet, users: Users, handshake: Handshake, clipboard: ClipboardList,
  scale: Scale, ship: Ship, package: Package, building: Building2, file: FileText,
  contact: ContactRound, scroll: ScrollText, verified: BadgeCheck, folder: FolderOpen,
  calendar: CalendarDays, house: House, tag: Tag, bookmark: Bookmark, megaphone: Megaphone,
  chart: ChartColumn, trend: ChartLine, search: Search, idea: Lightbulb,
  lock: LockKeyhole, bot: Bot,
};

export function FeatureIcon({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  const Icon = Object.prototype.hasOwnProperty.call(ICONES, name) ? ICONES[name] : FileText;
  return <Icon aria-hidden="true" focusable="false" size={size} className={className} />;
}
