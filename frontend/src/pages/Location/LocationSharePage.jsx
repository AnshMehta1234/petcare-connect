import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { locationAPI } from '../../services/api';
import './LocationShare.css';

export default function LocationSharePage() {
  const { user } = useAuth();
  const [sharing, setSharing] = useState(false);
  const [watchId, setWatchId] = useState(null);
  const [coords, setCoords] = useState(null);
  const [status, setStatus] = useState('Not sharing');
  const [geoAvailable, setGeoAvailable] = useState(true);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [intervalId, setIntervalId] = useState(null);

  useEffect(() => {
    // Check if geolocation is available (requires HTTPS)
    if (!navigator.geolocation || window.location.protocol === 'http:') {
      setGeoAvailable(false);
      setStatus('GPS requires HTTPS. Use manual entry below.');
    }
    return () => {
      if (watchId !== null) navigator.geolocation?.clearWatch(watchId);
      if (intervalId !== null) clearInterval(intervalId);
    };
  }, []);

  const startSharing = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      return;
    }

    setStatus('Getting location...');
    const id = navigator.geolocation.watchPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        setCoords({ latitude, longitude });
        setSharing(true);
        setStatus('📍 Sharing live location');
        try {
          await locationAPI.updateVetLocation({ latitude, longitude });
        } catch (e) {
          console.error('Failed to update location:', e);
        }
      },
      (error) => {
        setStatus(`Error: ${error.message}`);
        setSharing(false);
        setGeoAvailable(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    setWatchId(id);
  };

  const startManualSharing = async (lat, lng) => {
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    if (isNaN(latitude) || isNaN(longitude)) {
      setStatus('⚠️ Please enter valid coordinates');
      return;
    }
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      setStatus('⚠️ Coordinates out of range');
      return;
    }

    setCoords({ latitude, longitude });
    setSharing(true);
    setStatus('📍 Sharing location (manual)');
    try {
      await locationAPI.updateVetLocation({ latitude, longitude });
    } catch (e) {
      console.error('Failed to update location:', e);
    }

    // Resend every 10 seconds to keep location "alive"
    const id = setInterval(async () => {
      try {
        await locationAPI.updateVetLocation({ latitude, longitude });
      } catch (e) {
        console.error('Failed to update location:', e);
      }
    }, 10000);
    setIntervalId(id);
  };

  const useDefaultLocation = () => {
    // Default: New York City area
    const lat = '40.7128';
    const lng = '-74.0060';
    setManualLat(lat);
    setManualLng(lng);
    startManualSharing(lat, lng);
  };

  const stopSharing = async () => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      setWatchId(null);
    }
    if (intervalId !== null) {
      clearInterval(intervalId);
      setIntervalId(null);
    }
    try {
      await locationAPI.clearLocation();
    } catch (e) { console.error(e); }
    setSharing(false);
    setCoords(null);
    setStatus(geoAvailable ? 'Location sharing stopped' : 'GPS requires HTTPS. Use manual entry below.');
  };

  return (
    <div className="location-page">
      <div className="page-header">
        <h1>Share Location 📍</h1>
      </div>

      <div className="card location-card">
        <div className="location-status">
          <div className={`location-indicator ${sharing ? 'active' : ''}`} />
          <div>
            <h3>{sharing ? 'Sharing Live Location' : 'Location Sharing Off'}</h3>
            <p>{status}</p>
          </div>
        </div>

        {coords && (
          <div className="location-coords">
            <div className="coord-item">
              <span className="coord-label">Latitude</span>
              <span className="coord-value">{coords.latitude.toFixed(6)}</span>
            </div>
            <div className="coord-item">
              <span className="coord-label">Longitude</span>
              <span className="coord-value">{coords.longitude.toFixed(6)}</span>
            </div>
          </div>
        )}

        <div className="location-actions">
          {!sharing ? (
            <>
              {geoAvailable && (
                <button className="btn btn-primary btn-lg" onClick={startSharing}>
                  📍 Start Sharing Location
                </button>
              )}

              {!geoAvailable && (
                <div className="manual-location">
                  <p style={{ marginBottom: '12px', color: '#f59e0b', fontSize: '0.9rem' }}>
                    ⚠️ GPS is unavailable over HTTP. Enter your coordinates manually or use a default location.
                  </p>
                  <div className="manual-inputs">
                    <div className="input-group">
                      <label>Latitude</label>
                      <input
                        type="number"
                        step="any"
                        placeholder="e.g. 40.7128"
                        value={manualLat}
                        onChange={(e) => setManualLat(e.target.value)}
                        className="form-input"
                      />
                    </div>
                    <div className="input-group">
                      <label>Longitude</label>
                      <input
                        type="number"
                        step="any"
                        placeholder="e.g. -74.0060"
                        value={manualLng}
                        onChange={(e) => setManualLng(e.target.value)}
                        className="form-input"
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
                    <button
                      className="btn btn-primary"
                      onClick={() => startManualSharing(manualLat, manualLng)}
                    >
                      📍 Share This Location
                    </button>
                    <button
                      className="btn btn-secondary"
                      onClick={useDefaultLocation}
                    >
                      📌 Use Default Location
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <button className="btn btn-danger btn-lg" onClick={stopSharing}>
              ⏹ Stop Sharing
            </button>
          )}
        </div>

        <div className="location-info">
          <p>💡 Pet owners can see your location on the map during active home visit appointments.</p>
          <p>Your location is updated every 5-10 seconds while sharing is active.</p>
        </div>
      </div>
    </div>
  );
}
