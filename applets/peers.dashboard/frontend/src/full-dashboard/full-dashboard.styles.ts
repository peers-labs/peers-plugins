/**
 * Lynx style objects for the Dashboard.
 *
 * Every value comes from the shared Peers UI token system via
 * `@peers-touch/ui-lynx/tokens` (the same `@peers-touch/ui-tokens` source the
 * React-DOM `@peers-touch/ui` Provider injects as `--pt-*`), so the native
 * Lynx and lynx-web bundles and the web face share one visual source. Only
 * Lynx-supported flexbox/style properties are used; values stay plain objects.
 *
 * North-star contract: neutral paper/ash canvas, tonal white cards with a
 * hairline border, an ink action capsule for dominant actions, and pine accent
 * reserved for small identity/active touch points. Semantic status colors are
 * independent of the brand accent.
 */
import { color, control, radius, space, typography } from '@peers-touch/ui-lynx/tokens';

export const fdStyles = {
  root: {
    flex: 1,
    flexDirection: 'column',
    backgroundColor: color.canvas,
  } as const,
  topBar: {
    flexDirection: 'column',
    gap: space.xxs,
    paddingLeft: space.md,
    paddingRight: space.md,
    paddingTop: '14px',
    paddingBottom: space.sm,
    backgroundColor: color.surface,
    borderBottomWidth: '1px',
    borderColor: color.border,
  } as const,
  brandTitle: {
    fontSize: typography.title,
    fontWeight: typography.weightStrong,
    color: color.text,
  } as const,
  brandSubtitle: {
    fontSize: typography.caption,
    color: color.secondary,
  } as const,
  navScroll: {
    flexShrink: 0,
    backgroundColor: color.surface,
    borderBottomWidth: '1px',
    borderColor: color.border,
  } as const,
  navRow: {
    flexDirection: 'row',
    gap: space.xs,
    paddingLeft: space.sm,
    paddingRight: space.sm,
    paddingTop: space.sm,
    paddingBottom: space.sm,
  } as const,
  chip: {
    paddingLeft: '13px',
    paddingRight: '13px',
    paddingTop: '7px',
    paddingBottom: '7px',
    borderRadius: radius.full,
    backgroundColor: color.subtle,
  } as const,
  chipActive: {
    backgroundColor: color.primary,
  } as const,
  chipText: {
    fontSize: typography.small,
    color: color.secondary,
  } as const,
  chipTextActive: {
    color: color.onPrimary,
    fontWeight: typography.weightStrong,
  } as const,
  contentScroll: {
    flex: 1,
  } as const,
  content: {
    flexDirection: 'column',
    gap: space.sm,
    padding: space.md,
  } as const,
  card: {
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: '1px',
    borderColor: color.border,
    flexDirection: 'column',
    gap: space.sm,
  } as const,
  cardTitle: {
    fontSize: '15px',
    fontWeight: typography.weightStrong,
    color: color.text,
  } as const,
  cardHint: {
    fontSize: '13px',
    color: color.secondary,
  } as const,
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: '10px',
  } as const,
  stat: {
    width: '158px',
    padding: '14px',
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: '1px',
    borderColor: color.border,
    flexDirection: 'column',
    gap: space.xxs,
  } as const,
  statValue: {
    fontSize: '22px',
    fontWeight: typography.weightStrong,
    color: color.text,
  } as const,
  statLabel: {
    fontSize: typography.small,
    color: color.secondary,
  } as const,
  statSub: {
    fontSize: typography.caption,
    color: color.muted,
  } as const,
  listRow: {
    flexDirection: 'column',
    gap: space.xxs,
    paddingTop: '10px',
    paddingBottom: '10px',
    borderBottomWidth: '1px',
    borderColor: color.border,
  } as const,
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.xs,
  } as const,
  rowTitle: {
    fontSize: typography.body,
    fontWeight: typography.weightStrong,
    color: color.text,
    flexShrink: 1,
  } as const,
  rowMeta: {
    fontSize: typography.small,
    color: color.secondary,
  } as const,
  badge: {
    paddingLeft: space.xs,
    paddingRight: space.xs,
    paddingTop: '3px',
    paddingBottom: '3px',
    borderRadius: radius.full,
    backgroundColor: color.subtle,
    flexShrink: 0,
  } as const,
  badgeText: {
    fontSize: typography.caption,
    color: color.secondary,
  } as const,
  errorCard: {
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.dangerSubtle,
    borderWidth: '1px',
    borderColor: color.danger,
    flexDirection: 'column',
    gap: space.xs,
  } as const,
  errorTitle: {
    fontSize: '15px',
    fontWeight: typography.weightStrong,
    color: color.danger,
  } as const,
  errorBody: {
    fontSize: '13px',
    color: color.secondary,
  } as const,
  retryButton: {
    alignSelf: 'flex-start',
    paddingLeft: space.md,
    paddingRight: space.md,
    paddingTop: space.xs,
    paddingBottom: space.xs,
    borderRadius: radius.sm,
    backgroundColor: color.primary,
  } as const,
  retryText: {
    color: color.onPrimary,
    fontSize: '13px',
    fontWeight: typography.weightStrong,
  } as const,
  metaRow: {
    flexDirection: 'column',
    gap: '2px',
  } as const,
  metaLabel: {
    fontSize: typography.caption,
    color: color.muted,
  } as const,
  metaValue: {
    fontSize: '13px',
    color: color.text,
  } as const,
  metaMono: {
    fontSize: typography.small,
    color: color.accent,
  } as const,
  migrationBanner: {
    padding: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.accentSubtle,
    flexDirection: 'column',
    gap: space.xxs,
  } as const,
  migrationTitle: {
    fontSize: '13px',
    fontWeight: typography.weightStrong,
    color: color.accent,
  } as const,
  migrationBody: {
    fontSize: typography.small,
    color: color.secondary,
  } as const,
  emptyText: {
    fontSize: typography.small,
    color: color.muted,
  } as const,
  searchCard: {
    padding: '14px',
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: '1px',
    borderColor: color.border,
    flexDirection: 'column',
    gap: space.sm,
  } as const,
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  } as const,
  searchInput: {
    flex: 1,
    height: '38px',
    borderRadius: radius.sm,
    borderWidth: '1px',
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
    paddingLeft: '10px',
    paddingRight: '10px',
    fontSize: '13px',
    color: color.text,
  } as const,
  searchActions: {
    flexDirection: 'row',
    gap: space.xs,
  } as const,
  primaryButton: {
    paddingLeft: space.md,
    paddingRight: space.md,
    height: '38px',
    borderRadius: radius.sm,
    backgroundColor: color.primary,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  primaryButtonDisabled: {
    opacity: 0.5,
  } as const,
  primaryButtonText: {
    color: color.onPrimary,
    fontSize: '13px',
    fontWeight: typography.weightStrong,
  } as const,
  secondaryButton: {
    paddingLeft: '14px',
    paddingRight: '14px',
    height: '38px',
    borderRadius: radius.sm,
    backgroundColor: color.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  secondaryButtonText: {
    color: color.text,
    fontSize: '13px',
    fontWeight: typography.weightMedium,
  } as const,
  toolbarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.xs,
    paddingLeft: '4px',
    paddingRight: '4px',
  } as const,
  toolbarText: {
    fontSize: typography.small,
    color: color.secondary,
  } as const,
  actorCard: {
    padding: '14px',
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: '1px',
    borderColor: color.border,
    flexDirection: 'column',
    gap: space.xs,
  } as const,
  actorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: space.xs,
  } as const,
  actorIdentity: {
    flexDirection: 'column',
    gap: '3px',
    flexShrink: 1,
  } as const,
  actorNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    flexWrap: 'wrap',
  } as const,
  actorName: {
    fontSize: '15px',
    fontWeight: typography.weightStrong,
    color: color.text,
    flexShrink: 1,
  } as const,
  actorUsername: {
    fontSize: typography.small,
    color: color.accent,
  } as const,
  statusBadge: {
    paddingLeft: space.xs,
    paddingRight: space.xs,
    paddingTop: '3px',
    paddingBottom: '3px',
    borderRadius: radius.full,
    backgroundColor: color.subtle,
    flexShrink: 0,
  } as const,
  statusBadgeActive: {
    backgroundColor: color.successSubtle,
  } as const,
  statusBadgeWarn: {
    backgroundColor: color.warningSubtle,
  } as const,
  statusBadgeDanger: {
    backgroundColor: color.dangerSubtle,
  } as const,
  statusText: {
    fontSize: typography.caption,
    fontWeight: typography.weightStrong,
    color: color.success,
  } as const,
  statusTextWarn: {
    color: color.warning,
  } as const,
  statusTextDanger: {
    color: color.danger,
  } as const,
  actorEmail: {
    fontSize: typography.small,
    color: color.secondary,
  } as const,
  actorPtid: {
    fontSize: typography.caption,
    color: color.accent,
  } as const,
  actorSummary: {
    fontSize: typography.small,
    color: color.secondary,
  } as const,
  actorDates: {
    flexDirection: 'column',
    gap: '2px',
  } as const,
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.xs,
  } as const,
  metric: {
    minWidth: '72px',
    paddingLeft: '10px',
    paddingRight: '10px',
    paddingTop: '7px',
    paddingBottom: '7px',
    borderRadius: radius.sm,
    backgroundColor: color.subtle,
    flexDirection: 'column',
    gap: '2px',
  } as const,
  metricValue: {
    fontSize: typography.body,
    fontWeight: typography.weightStrong,
    color: color.text,
  } as const,
  metricLabel: {
    fontSize: '10px',
    color: color.muted,
  } as const,
  pagerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.xs,
    paddingTop: '4px',
    paddingBottom: space.xs,
  } as const,
  pagerButton: {
    paddingLeft: space.md,
    paddingRight: space.md,
    height: control.normal,
    borderRadius: radius.sm,
    backgroundColor: color.primary,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  pagerButtonDisabled: {
    backgroundColor: color.subtle,
  } as const,
  pagerButtonText: {
    color: color.onPrimary,
    fontSize: '13px',
    fontWeight: typography.weightStrong,
  } as const,
  pageIndicator: {
    fontSize: typography.small,
    color: color.secondary,
    fontWeight: typography.weightMedium,
  } as const,
  listStack: {
    flexDirection: 'column',
    gap: space.sm,
  } as const,
  nodeAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    flexWrap: 'wrap',
  } as const,
  nodeChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: '6px',
    flexWrap: 'wrap',
  } as const,
  maintenanceSection: {
    flexDirection: 'column',
    gap: space.xs,
    paddingTop: '10px',
    borderTopWidth: '1px',
    borderColor: color.border,
  } as const,
  maintenanceTitle: {
    fontSize: typography.small,
    fontWeight: typography.weightStrong,
    color: color.text,
  } as const,
  maintenanceButtonRow: {
    flexDirection: 'row',
    gap: space.xs,
    flexWrap: 'wrap',
  } as const,
  maintenanceRepairButton: {
    paddingLeft: '14px',
    paddingRight: '14px',
    height: '34px',
    borderRadius: radius.sm,
    backgroundColor: color.accentSubtle,
    borderWidth: '1px',
    borderColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  maintenanceRepairButtonText: {
    color: color.accent,
    fontSize: typography.small,
    fontWeight: typography.weightStrong,
  } as const,
  maintenanceResetButton: {
    paddingLeft: '14px',
    paddingRight: '14px',
    height: '34px',
    borderRadius: radius.sm,
    backgroundColor: color.dangerSubtle,
    borderWidth: '1px',
    borderColor: color.danger,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  maintenanceResetButtonText: {
    color: color.danger,
    fontSize: typography.small,
    fontWeight: typography.weightStrong,
  } as const,
  maintenancePanel: {
    flexDirection: 'column',
    gap: space.xs,
    padding: space.sm,
    borderRadius: radius.sm,
    backgroundColor: color.subtle,
    borderWidth: '1px',
    borderColor: color.border,
  } as const,
  maintenanceDangerPanel: {
    backgroundColor: color.dangerSubtle,
    borderColor: color.danger,
  } as const,
  maintenanceHelp: {
    fontSize: typography.small,
    lineHeight: '17px',
    color: color.secondary,
  } as const,
  maintenanceDangerHelp: {
    color: color.danger,
  } as const,
  maintenanceInput: {
    height: control.normal,
    borderRadius: radius.sm,
    borderWidth: '1px',
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
    paddingLeft: '10px',
    paddingRight: '10px',
    fontSize: '13px',
    color: color.text,
  } as const,
  maintenanceTokenHint: {
    fontSize: typography.caption,
    color: color.danger,
  } as const,
  maintenanceConfirmButton: {
    paddingLeft: space.md,
    paddingRight: space.md,
    height: control.normal,
    borderRadius: radius.sm,
    backgroundColor: color.primary,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  maintenanceDangerConfirmButton: {
    backgroundColor: color.danger,
  } as const,
  maintenanceConfirmButtonDisabled: {
    opacity: 0.45,
  } as const,
  maintenanceConfirmButtonText: {
    color: color.onPrimary,
    fontSize: '13px',
    fontWeight: typography.weightStrong,
  } as const,
  maintenanceCancelButton: {
    paddingLeft: '14px',
    paddingRight: '14px',
    height: control.normal,
    borderRadius: radius.sm,
    backgroundColor: color.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  } as const,
  maintenanceCancelButtonText: {
    color: color.text,
    fontSize: '13px',
    fontWeight: typography.weightMedium,
  } as const,
  maintenanceSuccess: {
    flexDirection: 'column',
    gap: space.xxs,
    padding: '10px',
    borderRadius: radius.sm,
    backgroundColor: color.successSubtle,
  } as const,
  maintenanceSuccessTitle: {
    fontSize: typography.small,
    fontWeight: typography.weightStrong,
    color: color.success,
  } as const,
  maintenanceSuccessBody: {
    fontSize: typography.caption,
    color: color.success,
  } as const,
  maintenanceError: {
    fontSize: typography.small,
    color: color.danger,
  } as const,
};
