import React, { useEffect, useState, useRef } from 'react';
import ThreeScene from './components/ThreeScene';
import { fetchGeocoding, fetchWeather,  getWeatherDescription, 
  searchCities,
  scanGlobalWeather,
  fetchReverseGeocoding
} from './utils/weather';
import './index.css';

function App() {
  const [weatherData, setWeatherData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [locationName, setLocationName] = useState('Locating...');

  // Search & Suggestions
  const [searchInput, setSearchInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchTimeout = useRef(null);

  // Demo Mode State
  const [demoOverride, setDemoOverride] = useState(null);
  const [lightningTrigger, setLightningTrigger] = useState(0);
  const [houseIndex, setHouseIndex] = useState(0);
  const [coordinates, setCoordinates] = useState({ lat: 0, lon: 0 }); // New

  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch('https://get.geojs.io/v1/ip/geo.json');
        if (!res.ok) throw new Error('Location lookup failed');
        const data = await res.json();
        
        const lat = parseFloat(data.latitude);
        const lon = parseFloat(data.longitude);
        
        setLocationName(`${data.city}, ${data.country}`);
        const wData = await fetchWeather(lat, lon);
        setCoordinates({ lat, lon });
        setWeatherData(wData);
        setLoading(false);
      } catch (e) {
        console.warn("Location lookup failed, using fallback:", e);
        // Fallback
        try {
            setLocationName('Sapporo, Japan');
            const wData = await fetchWeather(43.0618, 141.3545);
            setCoordinates({ lat: 43.0618, lon: 141.3545 });
            setWeatherData(wData);
            setLoading(false);
        } catch (err) {
            setError(null); 
            setLoading(false);
            setDemoOverride(61); 
        }
      }
    };
    init();
  }, []);

  const handleInputChange = (e) => {
      const val = e.target.value;
      setSearchInput(val);
      
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
      
      if (val.length > 2) {
          searchTimeout.current = setTimeout(async () => {
              const cities = await searchCities(val);
              setSuggestions(cities);
              setShowSuggestions(true);
          }, 300);
      } else {
          setSuggestions([]);
          setShowSuggestions(false);
      }
  };

  const selectCity = async (city) => {
      setSearchInput('');
      setSuggestions([]);
      setShowSuggestions(false);
      setLoading(true);
      setDemoOverride(null);
      
      try {
          setLocationName(`${city.name}, ${city.country || ''}`);
          const wData = await fetchWeather(city.latitude, city.longitude);
          setCoordinates({ lat: city.latitude, lon: city.longitude });
          setWeatherData(wData);
          setHouseIndex(prev => (prev + 1) % 5);
          setLoading(false);
      } catch (err) {
          alert("Error fetching weather");
          setLoading(false);
      }
  };

  const handleSearch = (e) => {
      e.preventDefault();
      // If suggestions exist, pick first
      if (suggestions.length > 0) selectCity(suggestions[0]);
  };



  useEffect(() => {
      const handleKey = (e) => {
          const key = e.key.toLowerCase();
          if (e.target.tagName === 'INPUT') return; 
          
          if (key === 'r') setDemoOverride(61); 
          if (key === 's') setDemoOverride(71); 
          if (key === 't') setDemoOverride(95); 
          if (key === 'c') setDemoOverride(0);  
          if (key === 'd') setDemoOverride(null); 
          if (key === 'l') setLightningTrigger(Date.now()); 
          if (key === 'h') setHouseIndex(prev => prev + 1); 
      };
      window.addEventListener('keydown', handleKey);
      return () => window.removeEventListener('keydown', handleKey);
  }, []);

  if (error) return <div className="error-screen">{error}</div>;

  let infoString = "Initializing...";
  const currentCode = demoOverride !== null ? demoOverride : (weatherData?.weather_code || 0);
  
  if (weatherData || demoOverride !== null) {
      const condition = getWeatherDescription(currentCode);
      const temp = weatherData?.temperature_2m || 20;
      const wind = weatherData?.wind_speed_10m || 10;
      const demoTag = demoOverride !== null ? "[DEMO]" : "";
      infoString = `Weather: ${condition} | Temp: ${temp}°C | Wind: ${wind} km/h | Location: ${locationName} ${demoTag}`;
  }

  // Handle Earth Click
  const handleLocationSelect = async (lat, lon) => {
      setLoading(true);
      try {
          // Parallel fetch for speed
          const [weatherData, locationName] = await Promise.all([
              fetchWeather(lat, lon),
              fetchReverseGeocoding(lat, lon)
          ]);
          
          setCoordinates({ lat, lon });
          setWeatherData(weatherData);
          setLocationName(locationName);
          setLoading(false);
          setDemoOverride(null);
      } catch (err) {
          console.error(err);
          setLoading(false);
      }
  };

  return (
    <div className="app-container">
      <div className="status-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <span>{loading && !demoOverride ? "Searching satellite..." : infoString}</span>


        <div className="search-container">
            <form onSubmit={handleSearch}>
                <input 
                    type="text" 
                    value={searchInput} 
                    onChange={handleInputChange} 
                    placeholder="Search City..." 
                    className="search-input"
                />
            </form>
            {/* Suggestions Dropdown */}
            {showSuggestions && suggestions.length > 0 && (
                <div className="suggestion-dropdown">
                    {suggestions.map((s) => (
                        <div key={s.id} onClick={() => selectCity(s)} className="suggestion-item">
                            <span>{s.name}</span>
                            <span className="suggestion-detail">{s.admin1 || ''} {s.country_code}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
      </div>
      <ThreeScene 
        weatherCode={currentCode} 
        isDay={weatherData?.is_day ?? 1} 
        lightningTrigger={lightningTrigger} 
        coordinates={coordinates}
        locationName={locationName}
        onLocationSelect={handleLocationSelect}
      />
    </div>
  );
}

export default App;
