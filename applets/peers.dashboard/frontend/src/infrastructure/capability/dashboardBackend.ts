import { sdk } from '@peers-touch/applet-sdk';

import { sdkNetworkTransport } from '../../dashboard-gateway.ts';
import { createGatewayDashboardBackend } from '../../full-dashboard/dashboard-gateway-backend.ts';

/** Host SDK-backed Dashboard read model for the ReactLynx full surface. */
export const dashboardBackend = createGatewayDashboardBackend(
  sdkNetworkTransport(sdk.network),
);
