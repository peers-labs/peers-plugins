/**
 * Lynx style objects for the next-generation Dashboard slice.
 * Only Lynx-supported flexbox/style properties are used; values stay plain
 * object literals so both the native Lynx and lynx-web bundles can consume them.
 */
export const fdStyles = {
  root: {
    flex: 1,
    flexDirection: 'column',
    backgroundColor: '#f4f6f5',
  } as const,
  topBar: {
    flexDirection: 'column',
    gap: '4px',
    paddingLeft: '16px',
    paddingRight: '16px',
    paddingTop: '14px',
    paddingBottom: '10px',
    backgroundColor: '#ffffff',
    borderBottomWidth: '1px',
    borderColor: '#e3e8e4',
  } as const,
  brandTitle: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#1f2a24',
  } as const,
  brandSubtitle: {
    fontSize: '11px',
    color: '#5c6b63',
  } as const,
  navScroll: {
    flexShrink: 0,
    backgroundColor: '#ffffff',
    borderBottomWidth: '1px',
    borderColor: '#e3e8e4',
  } as const,
  navRow: {
    flexDirection: 'row',
    gap: '8px',
    paddingLeft: '12px',
    paddingRight: '12px',
    paddingTop: '10px',
    paddingBottom: '10px',
  } as const,
  chip: {
    paddingLeft: '13px',
    paddingRight: '13px',
    paddingTop: '7px',
    paddingBottom: '7px',
    borderRadius: '999px',
    backgroundColor: '#eef1ef',
  } as const,
  chipActive: {
    backgroundColor: '#2f6a50',
  } as const,
  chipText: {
    fontSize: '12px',
    color: '#3d4a43',
  } as const,
  chipTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  } as const,
  contentScroll: {
    flex: 1,
  } as const,
  content: {
    flexDirection: 'column',
    gap: '12px',
    padding: '16px',
  } as const,
  card: {
    padding: '16px',
    borderRadius: '14px',
    backgroundColor: '#ffffff',
    borderWidth: '1px',
    borderColor: '#e3e8e4',
    flexDirection: 'column',
    gap: '10px',
  } as const,
  cardTitle: {
    fontSize: '15px',
    fontWeight: '700',
    color: '#1f2a24',
  } as const,
  cardHint: {
    fontSize: '13px',
    color: '#5c6b63',
  } as const,
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: '10px',
  } as const,
  stat: {
    width: '158px',
    padding: '14px',
    borderRadius: '12px',
    backgroundColor: '#ffffff',
    borderWidth: '1px',
    borderColor: '#e3e8e4',
    flexDirection: 'column',
    gap: '6px',
  } as const,
  statValue: {
    fontSize: '22px',
    fontWeight: '700',
    color: '#1f2a24',
  } as const,
  statLabel: {
    fontSize: '12px',
    color: '#5c6b63',
  } as const,
  statSub: {
    fontSize: '11px',
    color: '#7a877f',
  } as const,
  listRow: {
    flexDirection: 'column',
    gap: '4px',
    paddingTop: '10px',
    paddingBottom: '10px',
    borderBottomWidth: '1px',
    borderColor: '#eef1ef',
  } as const,
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
  } as const,
  rowTitle: {
    fontSize: '14px',
    fontWeight: '700',
    color: '#1f2a24',
    flexShrink: 1,
  } as const,
  rowMeta: {
    fontSize: '12px',
    color: '#5c6b63',
  } as const,
  badge: {
    paddingLeft: '8px',
    paddingRight: '8px',
    paddingTop: '3px',
    paddingBottom: '3px',
    borderRadius: '999px',
    backgroundColor: '#eef3f0',
    flexShrink: 0,
  } as const,
  badgeText: {
    fontSize: '11px',
    color: '#2f6a50',
  } as const,
  errorCard: {
    padding: '16px',
    borderRadius: '14px',
    backgroundColor: '#f7e9e7',
    borderWidth: '1px',
    borderColor: '#e6c9c4',
    flexDirection: 'column',
    gap: '8px',
  } as const,
  errorTitle: {
    fontSize: '15px',
    fontWeight: '700',
    color: '#8a3b32',
  } as const,
  errorBody: {
    fontSize: '13px',
    color: '#5a4744',
  } as const,
  retryButton: {
    alignSelf: 'flex-start',
    paddingLeft: '16px',
    paddingRight: '16px',
    paddingTop: '8px',
    paddingBottom: '8px',
    borderRadius: '8px',
    backgroundColor: '#2f6a50',
  } as const,
  retryText: {
    color: '#ffffff',
    fontSize: '13px',
    fontWeight: '700',
  } as const,
  metaRow: {
    flexDirection: 'column',
    gap: '2px',
  } as const,
  metaLabel: {
    fontSize: '11px',
    color: '#7a877f',
  } as const,
  metaValue: {
    fontSize: '13px',
    color: '#1f2a24',
  } as const,
  metaMono: {
    fontSize: '12px',
    color: '#2f6a50',
  } as const,
  migrationBanner: {
    padding: '12px',
    borderRadius: '10px',
    backgroundColor: '#f2f6f3',
    flexDirection: 'column',
    gap: '4px',
  } as const,
  migrationTitle: {
    fontSize: '13px',
    fontWeight: '700',
    color: '#2f6a50',
  } as const,
  migrationBody: {
    fontSize: '12px',
    color: '#4a5750',
  } as const,
  emptyText: {
    fontSize: '12px',
    color: '#7a877f',
  } as const,
};
