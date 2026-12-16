/**
 * Stitch screens use Google Material Symbols (an icon font). ProtoForge uses
 * Phosphor icons as editable vector nodes, so each symbol name is mapped to
 * the closest Phosphor icon. Names not listed here go through the normal
 * Phosphor name resolver; anything still unknown becomes a neutral
 * placeholder icon and is listed in the import report.
 */
import { resolveIconName } from '@/lib/composition/icons'

const MAP: Record<string, string> = {
  arrow_forward: 'ArrowRight', arrow_back: 'ArrowLeft', arrow_upward: 'ArrowUp', arrow_downward: 'ArrowDown',
  arrow_outward: 'ArrowUpRight', north_east: 'ArrowUpRight', east: 'ArrowRight', west: 'ArrowLeft', arrow_right_alt: 'ArrowRight',
  arrow_back_ios: 'CaretLeft', arrow_forward_ios: 'CaretRight', arrow_back_ios_new: 'CaretLeft',
  chevron_right: 'CaretRight', chevron_left: 'CaretLeft', expand_more: 'CaretDown', expand_less: 'CaretUp', keyboard_arrow_down: 'CaretDown',
  keyboard_arrow_up: 'CaretUp', keyboard_arrow_right: 'CaretRight', keyboard_arrow_left: 'CaretLeft', unfold_more: 'CaretUpDown',
  menu: 'List', close: 'X', add: 'Plus', remove: 'Minus', check: 'Check', done: 'Check', check_circle: 'CheckCircle', task_alt: 'CheckCircle',
  cancel: 'XCircle', more_vert: 'DotsThreeVertical', more_horiz: 'DotsThree', search: 'MagnifyingGlass', tune: 'SlidersHorizontal',
  filter_list: 'Funnel', filter_alt: 'Funnel', sort: 'SortAscending', settings: 'GearSix', notifications: 'Bell', notifications_none: 'Bell',
  person: 'User', person_outline: 'User', account_circle: 'UserCircle', group: 'Users', groups: 'Users', people: 'Users', person_add: 'UserPlus',
  home: 'House', dashboard: 'SquaresFour', grid_view: 'SquaresFour', apps: 'SquaresFour', view_kanban: 'Kanban', list: 'List', checklist: 'ListChecks',
  calendar_today: 'CalendarBlank', calendar_month: 'CalendarBlank', event: 'CalendarCheck', event_available: 'CalendarCheck', schedule: 'Clock',
  access_time: 'Clock', timer: 'Timer', hourglass_empty: 'Hourglass', history: 'ClockCounterClockwise',
  bar_chart: 'ChartBar', insert_chart: 'ChartBar', analytics: 'ChartBar', show_chart: 'ChartLine', monitoring: 'ChartLine', pie_chart: 'ChartPie',
  donut_large: 'ChartDonut', trending_up: 'TrendUp', trending_down: 'TrendDown', leaderboard: 'ChartBar',
  account_balance_wallet: 'Wallet', wallet: 'Wallet', credit_card: 'CreditCard', payments: 'Money', account_balance: 'Bank', savings: 'PiggyBank',
  receipt: 'Receipt', receipt_long: 'Receipt', attach_money: 'CurrencyDollar', paid: 'CurrencyDollar', euro: 'CurrencyEur',
  shopping_bag: 'ShoppingBag', shopping_cart: 'ShoppingCart', local_mall: 'ShoppingBag', sell: 'Tag', local_offer: 'Tag', inventory_2: 'Package',
  local_shipping: 'Truck', storefront: 'Storefront', store: 'Storefront', favorite: 'Heart', favorite_border: 'Heart', star: 'Star', star_half: 'StarHalf',
  bookmark: 'BookmarkSimple', bookmark_border: 'BookmarkSimple', location_on: 'MapPin', place: 'MapPin', map: 'MapTrifold', explore: 'Compass',
  public: 'Globe', language: 'Globe', travel_explore: 'Globe', flight: 'Airplane', train: 'Train', directions_car: 'Car', directions_bike: 'Bicycle',
  hotel: 'Bed', bed: 'Bed', restaurant: 'ForkKnife', restaurant_menu: 'ForkKnife', local_cafe: 'Coffee', coffee: 'Coffee', local_bar: 'Wine',
  ramen_dining: 'BowlFood', bakery_dining: 'Bread', breakfast_dining: 'Bread', local_grocery_store: 'ShoppingCart', icecream: 'IceCream', kitchen: 'CookingPot', soup_kitchen: 'CookingPot', egg: 'Egg', lunch_dining: 'Hamburger', local_pizza: 'Pizza', eco: 'Leaf', spa: 'Flower', park: 'Tree', wb_sunny: 'Sun', light_mode: 'Sun',
  dark_mode: 'Moon', cloud: 'Cloud', water_drop: 'Drop', local_fire_department: 'Fire', ac_unit: 'Snowflake',
  favorite_rounded: 'Heart', monitor_heart: 'Heartbeat', medical_services: 'FirstAid', medication: 'Pill', local_hospital: 'Hospital',
  fitness_center: 'Barbell', directions_run: 'PersonSimpleRun', self_improvement: 'PersonSimpleTaiChi', school: 'GraduationCap', menu_book: 'BookOpen',
  book: 'Book', library_books: 'Books', lightbulb: 'Lightbulb', edit: 'PencilSimple', edit_note: 'NotePencil', draw: 'PencilSimple', description: 'FileText',
  article: 'Article', work: 'Briefcase', business: 'Buildings', business_center: 'Briefcase', apartment: 'Buildings', domain: 'Buildings', factory: 'Factory',
  construction: 'Hammer', build: 'Wrench', handyman: 'Wrench', brush: 'PaintBrush', palette: 'Palette', photo_camera: 'Camera', camera_alt: 'Camera',
  image: 'Image', photo: 'Image', photo_library: 'Images', movie: 'FilmStrip', music_note: 'MusicNote', mic: 'Microphone', headphones: 'Headphones',
  play_arrow: 'Play', play_circle: 'PlayCircle', pause: 'Pause', videocam: 'VideoCamera', volume_up: 'SpeakerHigh',
  chat: 'ChatCircle', chat_bubble: 'ChatCircle', chat_bubble_outline: 'ChatCircle', forum: 'ChatsCircle', mail: 'EnvelopeSimple', email: 'EnvelopeSimple',
  call: 'Phone', phone: 'Phone', send: 'PaperPlaneTilt', share: 'ShareNetwork', link: 'Link', alternate_email: 'At',
  lock: 'Lock', lock_open: 'LockOpen', security: 'ShieldCheck', verified_user: 'ShieldCheck', shield: 'Shield', key: 'Key', fingerprint: 'Fingerprint',
  visibility: 'Eye', visibility_off: 'EyeSlash', code: 'Code', terminal: 'Terminal', database: 'Database', storage: 'Database', memory: 'Cpu',
  cloud_upload: 'CloudArrowUp', cloud_download: 'CloudArrowDown', bolt: 'Lightning', flash_on: 'Lightning', rocket_launch: 'Rocket', rocket: 'Rocket',
  target: 'Target', track_changes: 'Target', emoji_events: 'Trophy', military_tech: 'Medal', workspace_premium: 'Medal', card_giftcard: 'Gift', redeem: 'Gift',
  confirmation_number: 'Ticket', handshake: 'Handshake', volunteer_activism: 'HandHeart', child_care: 'Baby', pets: 'PawPrint', recycling: 'Recycle',
  balance: 'Scales', gavel: 'Gavel', info: 'Info', help: 'Question', help_outline: 'Question', warning: 'Warning', error: 'WarningCircle', report: 'WarningOctagon',
  download: 'DownloadSimple', upload: 'UploadSimple', file_download: 'DownloadSimple', file_upload: 'UploadSimple', folder: 'Folder', attach_file: 'Paperclip',
  print: 'Printer', qr_code: 'QrCode', qr_code_scanner: 'Scan', checkroom: 'TShirt', diamond: 'Diamond', watch: 'Watch', delete: 'Trash', delete_outline: 'Trash',
  logout: 'SignOut', login: 'SignIn', refresh: 'ArrowClockwise', sync: 'ArrowsClockwise', open_in_new: 'ArrowSquareOut', launch: 'ArrowSquareOut',
  content_copy: 'Copy', thumb_up: 'ThumbsUp', thumb_down: 'ThumbsDown', smartphone: 'DeviceMobile', phone_iphone: 'DeviceMobile', laptop: 'Laptop',
  computer: 'Desktop', desktop_windows: 'Desktop', tablet: 'DeviceTablet', wifi: 'WifiHigh', bluetooth: 'Bluetooth', battery_full: 'BatteryFull',
  auto_awesome: 'MagicWand', magic_button: 'MagicWand', psychology: 'Brain', support_agent: 'Headset', headset_mic: 'Headset', translate: 'Translate',
  sports_esports: 'GameController', sports_soccer: 'SoccerBall', celebration: 'Confetti', cake: 'Cake', local_florist: 'Flower', yard: 'Plant',
  grass: 'Plant', energy_savings_leaf: 'Leaf', solar_power: 'SolarPanel', electric_bolt: 'Lightning', water: 'Waves', waves: 'Waves', pool: 'SwimmingPool',
}

export const PLACEHOLDER_ICON = 'Circle'

/** Returns the Phosphor name for a Material Symbol, and whether it is a placeholder. */
export function materialToPhosphor(symbol: string): { icon: string; placeholder: boolean } {
  const key = symbol.trim().toLowerCase().replace(/\s+/g, '_')
  const mapped = MAP[key]
  const resolved = (mapped && resolveIconName(mapped)) || resolveIconName(key.replace(/_/g, ''))
  if (resolved) return { icon: resolved, placeholder: false }
  return { icon: resolveIconName(PLACEHOLDER_ICON) ?? PLACEHOLDER_ICON, placeholder: true }
}
