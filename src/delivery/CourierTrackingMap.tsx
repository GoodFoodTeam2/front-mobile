import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useAuth } from '../auth/AuthContext';
import { colors } from '../config/theme';
import { ApiError, parseApiError } from '../services/apiClient';
import { useFocusedPolling } from '../services/useFocusedPolling';
import { trackingMapDocument } from './trackingMapDocument';

type Coordinates = { latitude: number; longitude: number };
type Position = Coordinates & { recordedAt: string };
type Tracking = {
  trackingOpen: boolean;
  courierPosition: Position | null;
  address: Partial<Coordinates> & { line1: string; postalCode: string; city: string };
};

const tileUrl = process.env.EXPO_PUBLIC_MAP_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const staleAfter = 120_000;
const TrackingWebView = WebView<Record<never, never>>;

function coordinates(value: Partial<Coordinates> | null): Coordinates | null {
  if (!value) return null;
  const { latitude, longitude } = value;
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return null;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

export function CourierTrackingMap({ deliveryId }: { deliveryId: string }) {
  const { request } = useAuth();
  const [tracking, setTracking] = useState<Tracking | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [tilesUnavailable, setTilesUnavailable] = useState(false);
  const webview = useRef<InstanceType<typeof TrackingWebView>>(null);

  useFocusedPolling(async (signal) => {
    try {
      const path = `/delivery/v1/deliveries/${encodeURIComponent(deliveryId)}/tracking`;
      const response = await request(path, { signal });
      if (!response.ok) throw await parseApiError(response);
      const next = await response.json() as Tracking;
      if (signal.aborted) return false;
      setTracking(next);
      setUnavailable(false);
      return next.trackingOpen;
    } catch (reason) {
      if (signal.aborted) return false;
      setTracking(null);
      setUnavailable(true);
      return !(reason instanceof ApiError && [401, 403, 404].includes(reason.status));
    }
  }, 5_000);

  const destination = coordinates(tracking?.address ?? null);
  const position = coordinates(tracking?.courierPosition ?? null);
  const recordedAt = tracking?.courierPosition?.recordedAt;
  const stale = recordedAt != null && Date.now() - Date.parse(recordedAt) >= staleAfter;
  const showMap = Boolean(tracking?.trackingOpen && (destination || position) && Platform.OS !== 'web');
  const mapData = JSON.stringify({ courier: position, destination, tiles: tileUrl });
  const mapUpdate = `window.showTracking(${mapData}); true;`;

  useEffect(() => {
    if (showMap) webview.current?.injectJavaScript(mapUpdate);
  }, [mapUpdate, showMap]);

  if (tracking && !tracking.trackingOpen) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Carte de suivi du livreur</Text>
      {showMap &&
        <View>
          <TrackingWebView ref={webview} style={styles.map} source={{ html: trackingMapDocument }}
            applicationNameForUserAgent="GoodFoodMobile/1.0"
            scrollEnabled={false} onLoadEnd={() => webview.current?.injectJavaScript(mapUpdate)}
            onError={() => setTilesUnavailable(true)}
            onMessage={({ nativeEvent }) => {
              if (nativeEvent.data === 'tile-error') setTilesUnavailable(true);
            }}
            onShouldStartLoadWithRequest={({ url }) => url === 'about:blank'} />
          <Pressable accessibilityRole="link" style={styles.attribution}
            onPress={() => void Linking.openURL('https://www.openstreetmap.org/copyright')}>
            <Text style={styles.credit}>© OpenStreetMap</Text>
          </Pressable>
        </View>}
      {tilesUnavailable && showMap && <Text style={styles.message}>Certaines tuiles de la carte sont indisponibles.</Text>}
      <Text accessibilityLiveRegion="polite" style={styles.message}>
        {unavailable ? 'Le suivi sur la carte est momentanément indisponible.'
          : !position ? 'En attente de la position du livreur…'
          : stale ? 'La dernière position du livreur date de plus de deux minutes.'
          : 'La position du livreur est à jour.'}
      </Text>
      {tracking && <Text style={styles.message}>
        Destination · {tracking.address.line1}, {tracking.address.postalCode} {tracking.address.city}
      </Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8, marginTop: 16 },
  heading: { color: colors.text, fontSize: 15, fontWeight: '900' },
  map: { height: 240, flex: 0, borderRadius: 10, backgroundColor: colors.softGreen },
  attribution: { position: 'absolute', right: 0, bottom: 0, backgroundColor: colors.surface, padding: 4 },
  credit: { color: colors.primaryDark, fontSize: 10 },
  message: { color: colors.muted, fontSize: 12, lineHeight: 16 },
});
