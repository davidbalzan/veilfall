import {
  Globe,
  Backpack,
  BookOpen,
  Settings,
  Volume2,
  VolumeX,
  ScrollText,
  Flame,
  Check,
  X,
  Heart,
  Tent,
  ChevronRight,
  Skull,
  Sparkles,
  Footprints,
  Swords,
  ShieldPlus,
  ShieldHalf,
  Shield,
  SunMoon,
  Crosshair,
  FlaskRound,
  RotateCcw,
  Camera,
  Scan,
  Map,
  Compass,
  CircleHelp,
  ShieldCheck,
  Move3D,
  Eye,
  ArrowBigUp,
  Hourglass,
  Orbit,
  MousePointer2,
  Maximize,
  Minimize,
  Diamond,
  Coins,
  Zap,
  Wind,
} from 'lucide'
const icons = {
  Globe,
  Backpack,
  BookOpen,
  Settings,
  Volume2,
  VolumeX,
  ScrollText,
  Flame,
  Check,
  X,
  Heart,
  Tent,
  ChevronRight,
  Skull,
  Sparkles,
  Footprints,
  Swords,
  ShieldPlus,
  ShieldHalf,
  Shield,
  SunMoon,
  Crosshair,
  FlaskRound,
  RotateCcw,
  Camera,
  Scan,
  Map,
  Compass,
  CircleHelp,
  ShieldCheck,
  Move3D,
  Eye,
  ArrowBigUp,
  Hourglass,
  Orbit,
  MousePointer2,
  Maximize,
  Minimize,
  Diamond,
  Coins,
  Zap,
  Wind,
}
const art = {
  swords:
    '<path fill="currentColor" stroke="none" d="M1 1 6 2 17 14 15 16 2 6ZM23 1 22 6 15 12 13 10 18 2ZM10 13 8 11 5 14 8 17Z"/><path d="m3 13 8 8m2 0 8-8M7 17l-5 5m15-5 5 5M1 21l2 2m18 0 2-2" stroke-width="2.1"/>',
  chest:
    '<path d="M2 19V9c0-3 2-5 5-5h10c3 0 5 2 5 5v10ZM2 11h20M6 5v14M18 5v14"/><path fill="currentColor" d="M10 10h4v4l-2 1-2-1Z"/>',
  rune: '<path d="m12 1 8 11-8 11-8-11ZM2 6l10 12L22 6M12 2v10"/>',
  gate: '<path d="M3 3v18h18V3l-3 4-2-2v7l-4-7-4 7V5L6 7Z"/><path d="M10 21v-5l2-3 2 3v5M12 1v2"/>',
  focus:
    '<path fill="currentColor" stroke="none" d="M12 0C14 9 15 10 24 12 15 14 14 15 12 24 10 15 9 14 0 12 9 10 10 9 12 0"/>',
}
export function icon(name) {
  const paths =
    art[name] ||
    icons[name]
      .map(
        ([tag, props]) =>
          '<' +
          tag +
          ' ' +
          Object.entries(props)
            .map(([k, v]) => k + '="' + v + '"')
            .join(' ') +
          ' />',
      )
      .join('')
  return (
    '<svg aria-hidden="true" class="icon ' +
    name +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65">' +
    paths +
    '</svg>'
  )
}
