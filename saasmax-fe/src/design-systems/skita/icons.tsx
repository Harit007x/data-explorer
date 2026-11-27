/**
 * The icons shared code may use, by meaning rather than by glyph.
 *
 * Pages, config and shared components import from `@ds/icons`, never from an
 * icon library, because the icon set is part of the design system: this kit
 * draws Remix icons in their line style, as skita-fe does.
 *
 * Code INSIDE a kit uses its own library directly.
 */
export {
  RiBarChartLine as BarChartIcon,
  RiCalendarLine as CalendarIcon,
  RiCheckboxCircleFill as CheckCircleFillIcon,
  RiArrowDownSLine as ChevronDownIcon,
  RiCloseCircleFill as CloseCircleFillIcon,
  RiDashboardLine as DashboardIcon,
  RiMoneyDollarCircleLine as DollarCircleIcon,
  RiLoader4Line as LoaderIcon,
  RiSearchLine as SearchIcon,
  RiShoppingBag3Line as ShoppingBagIcon,
  RiUserAddLine as UserAddIcon,
  RiErrorWarningLine as WarningIcon,
  RiTaxiLine as TaxiIcon,
  RiRouteLine as RouteIcon,
  RiTimeLine as ClockIcon,
  RiChat3Line as ChatIcon,
  RiSendPlane2Line as SendIcon,
  RiCodeSSlashLine as CodeIcon,
  RiForbidLine as BlockedIcon,
  RiQuestionLine as QuestionIcon,
  RiTableLine as TableIcon,
  RiDeleteBinLine as DeleteIcon,
} from "@remixicon/react";
