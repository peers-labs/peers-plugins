import { sdk } from '@peers-touch/applet-sdk';

import { sdkNetworkTransport, type GatewayTransport } from '../../dashboard-gateway.ts';

/**
 * Host SDK-backed transport for the dashboard gateway client.
 *
 * The SDK remains the only runtime capability entry point. The framework-
 * agnostic gateway module owns request and DTO semantics; this adapter only
 * binds it to the Host bridge injected by Desktop, Web, Android, or iOS.
 */
export const gatewayTransport: GatewayTransport = sdkNetworkTransport(sdk.network);
