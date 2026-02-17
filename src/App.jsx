import React, { useEffect, useState, useRef } from 'react';
import AsciiScene from './components/AsciiScene';
import { fetchGeocoding, fetchWeather, getWeatherDescription, searchCities } from './utils/weather';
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

  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch('https://ipapi.co/json/');
        if (!res.ok) throw new Error('Location lookup failed');
        const data = await res.json();
        
        setLocationName(`${data.city}, ${data.country_name}`);
        const wData = await fetchWeather(data.latitude, data.longitude);
        setWeatherData(wData);
        setLoading(false);
      } catch (e) {
        // Fallback
        try {
            setLocationName('Sapporo, Japan');
            const wData = await fetchWeather(43.0618, 141.3545);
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

  // Demo Mode State
  const [demoOverride, setDemoOverride] = useState(null);
  const [lightningTrigger, setLightningTrigger] = useState(0);
  const [houseIndex, setHouseIndex] = useState(0);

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

  return (
    <div className="app-container">
      <div className="status-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <span>{loading && !demoOverride ? "Searching satellite..." : infoString}</span>


        <div style={{position: 'relative'}}>
            <form onSubmit={handleSearch} style={{ display: 'flex', gap: '8px' }}>
                <input 
                    type="text" 
                    value={searchInput} 
                    onChange={handleInputChange} 
                    placeholder="Search City..." 
                    style={{ 
                        padding: '4px 8px', 
                        background: '#222', 
                        color: '#fff', 
                        border: '1px solid #444', 
                        fontFamily: 'inherit',
                        outline: 'none'
                    }}
                />
            </form>
            {/* Suggestions Dropdown */}
            {showSuggestions && suggestions.length > 0 && (
                <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0,
                    background: '#111', border: '1px solid #444', zIndex: 50
                }}>
                    {suggestions.map((s) => (
                        <div key={s.id} onClick={() => selectCity(s)}
                             style={{padding: '5px', cursor: 'pointer', borderBottom: '1px solid #222', fontSize: '12px'}}>
                            {s.name}, {s.country_code}
                        </div>
                    ))}
                </div>
            )}
        </div>
      </div>
      <AsciiScene 
        weatherCode={currentCode} 
        isDay={weatherData?.is_day ?? 1} 
        lightningTrigger={lightningTrigger}
        houseIndex={houseIndex}
      />
    </div>
  );
}

export default App;
