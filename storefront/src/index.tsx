import { root } from '@lynx-js/react';
import { StorefrontPage } from './StorefrontPage';

// The storefront is a first-party Lynx package. Desktop and Mobile load the
// same bundle through their applet runtime; privileged store.* calls are
// authorized by the Host capability gateway.
root.render(<StorefrontPage />);
