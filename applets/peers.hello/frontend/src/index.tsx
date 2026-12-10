import { root } from '@lynx-js/react';
import { useEffect, useState } from '@lynx-js/react';
import { sdk } from '@peers-touch/applet-sdk';

// Minimal pipeline probe: proves reportReady + storage round-trip through the
// Host bridge. Real plugins replace this with their own presentation.
function HelloApplet() {
  const [opens, setOpens] = useState(0);

  useEffect(() => {
    void sdk.lifecycle.reportReady().catch(() => undefined);
    void sdk.storage
      .get<number>('hello.opens')
      .then((value) => setOpens(typeof value === 'number' ? value : 0))
      .catch(() => undefined);
  }, []);

  const increment = () => {
    const next = opens + 1;
    setOpens(next);
    void sdk.storage.set('hello.opens', next).catch(() => undefined);
    void sdk.ui.showToast({ title: `opened ${next} times` }).catch(() => undefined);
  };

  return (
    <view style={{ padding: '24px', flexDirection: 'column', gap: '12px' }}>
      <text style={{ fontSize: '20px', fontWeight: '700' }}>Peers Plugin Store</text>
      <text style={{ fontSize: '14px', color: '#595959' }}>
        Hello from peers.hello — the Git tap pipeline is working.
      </text>
      <view
        bindtap={increment}
        style={{
          alignSelf: 'flex-start',
          paddingLeft: '16px',
          paddingRight: '16px',
          paddingTop: '8px',
          paddingBottom: '8px',
          borderRadius: '8px',
          backgroundColor: '#2f6a50',
        }}
      >
        <text style={{ color: '#ffffff', fontSize: '14px' }}>
          Count: {opens}
        </text>
      </view>
    </view>
  );
}

root.render(<HelloApplet />);
