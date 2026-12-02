import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import moment from 'moment';

const API_KEY = 'a725b42ab3ce4d768bb15630222304';

const requestWeather = (query) =>
    axios.get('https://api.weatherapi.com/v1/forecast.json', {
        params: {
            key: API_KEY,
            q: query,
            days: 2
        }
    }).then((response) => response.data);

const requestWeatherForDate = (query, date, today) => {
    const daysFromToday = moment(date, 'YYYY-MM-DD').diff(moment(today, 'YYYY-MM-DD'), 'days');
    const endpoint = daysFromToday < 0
        ? 'history'
        : daysFromToday <= 14
            ? 'forecast'
            : 'future';

    return axios.get(`https://api.weatherapi.com/v1/${endpoint}.json`, {
        params: {
            key: API_KEY,
            q: query,
            dt: date,
            ...(endpoint === 'forecast' ? { days: 1 } : {})
        }
    }).then((response) => response.data);
};

const getErrorMessage = (error) =>
    error.response?.data?.error?.message || error.message || 'Weather information is unavailable. Please try again.';

const Dashboard = ({ coords = {}, permission = false }) => {
    const [city, setCity] = useState('');
    const [weather, setWeather] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [selectedDate, setSelectedDate] = useState('');
    const [dateResult, setDateResult] = useState(null);
    const [dateLoading, setDateLoading] = useState(false);
    const [dateError, setDateError] = useState('');
    const requestId = useRef(0);
    const dateRequestId = useRef(0);

    useEffect(() => {
        const { latitude, longitude } = coords;
        if (!permission || latitude == null || longitude == null) return undefined;

        const currentRequest = ++requestId.current;
        setLoading(true);
        setError('');

        requestWeather(`${latitude},${longitude}`)
            .then((data) => {
                if (currentRequest === requestId.current) {
                    setWeather(data);
                    dateRequestId.current += 1;
                    setSelectedDate('');
                    setDateResult(null);
                    setDateError('');
                    setDateLoading(false);
                }
            })
            .catch((requestError) => {
                if (currentRequest === requestId.current) setError(getErrorMessage(requestError));
            })
            .finally(() => {
                if (currentRequest === requestId.current) setLoading(false);
            });

        return () => {
            if (currentRequest === requestId.current) requestId.current += 1;
        };
    }, [coords, permission]);

    const searchWeather = async (event) => {
        event.preventDefault();
        const query = city.trim();
        if (!query) return;

        const currentRequest = ++requestId.current;
        setLoading(true);
        setError('');

        try {
            const data = await requestWeather(query);
            if (currentRequest === requestId.current) {
                setWeather(data);
                dateRequestId.current += 1;
                setSelectedDate('');
                setDateResult(null);
                setDateError('');
                setDateLoading(false);
            }
        } catch (requestError) {
            if (currentRequest === requestId.current) setError(getErrorMessage(requestError));
        } finally {
            if (currentRequest === requestId.current) setLoading(false);
        }
    };

    const searchWeatherByDate = async (event) => {
        event.preventDefault();
        if (!selectedDate || !weather?.location) return;

        const currentRequest = ++dateRequestId.current;
        const today = weather.location.localtime.slice(0, 10);
        const query = `${weather.location.lat},${weather.location.lon}`;
        setDateLoading(true);
        setDateError('');
        setDateResult(null);

        try {
            const data = await requestWeatherForDate(query, selectedDate, today);
            const day = data.forecast?.forecastday?.[0];
            if (!day) throw new Error('No weather data was returned for that date.');

            if (currentRequest === dateRequestId.current) {
                setDateResult({
                    date: selectedDate,
                    historical: selectedDate < today,
                    day
                });
            }
        } catch (requestError) {
            if (currentRequest === dateRequestId.current) setDateError(getErrorMessage(requestError));
        } finally {
            if (currentRequest === dateRequestId.current) setDateLoading(false);
        }
    };

    const updateSelectedDate = (event) => {
        dateRequestId.current += 1;
        setSelectedDate(event.target.value);
        setDateResult(null);
        setDateError('');
        setDateLoading(false);
    };

    const location = weather?.location;
    const current = weather?.current;
    const forecast = weather?.forecast?.forecastday || [];
    const currentCondition = current?.condition;
    const localToday = location?.localtime?.slice(0, 10);
    const maxSelectableDate = localToday
        ? moment(localToday, 'YYYY-MM-DD').add(300, 'days').format('YYYY-MM-DD')
        : undefined;
    const nowEpoch = current?.last_updated_epoch ?? Math.floor(Date.now() / 1000);
    const hourlyForecast = forecast
        .flatMap((day) => day.hour || [])
        .filter((hour) => hour.time_epoch > nowEpoch)
        .slice(0, 24);
    const hourlyTemperatures = hourlyForecast.map((hour) => hour.temp_c);
    const minHourlyTemp = hourlyTemperatures.length ? Math.min(...hourlyTemperatures) : 0;
    const hourlyTempRange = hourlyTemperatures.length
        ? Math.max(...hourlyTemperatures) - minHourlyTemp || 1
        : 1;

    return (
        <main className="weather-app">
            <header className="app-header">
                <a className="brand" href="/" aria-label="Instant Weather home">
                    <span className="brand-mark" aria-hidden="true">☀</span>
                    <span>instant<span className="brand-light">weather</span></span>
                </a>
                <span className="header-note">A little more sunshine in your day</span>
            </header>

            <section className="dashboard" aria-label="Weather dashboard">
                <div className="dashboard-intro">
                    <div>
                        <p className="eyebrow">YOUR WEATHER, AT A GLANCE</p>
                        <h1>Find your forecast.</h1>
                    </div>
                    <form className="search-form" onSubmit={searchWeather} role="search">
                        <label className="visually-hidden" htmlFor="city-search">Search for a city</label>
                        <span className="search-icon" aria-hidden="true">⌕</span>
                        <input
                            id="city-search"
                            type="search"
                            placeholder="Search a city..."
                            value={city}
                            onChange={(event) => setCity(event.target.value)}
                        />
                        <button type="submit" disabled={loading || !city.trim()}>
                            {loading ? 'Loading…' : 'Search'}
                        </button>
                    </form>
                </div>

                {error && <p className="error-message" role="alert">{error}</p>}

                {weather && location && current ? (
                    <>
                        <section className="current-weather" aria-label="Current weather">
                            <div className="current-copy">
                                <p className="eyebrow">CURRENT CONDITIONS</p>
                                <h2>{location.name}<span>{location.country}</span></h2>
                                <p className="local-time">
                                    {moment(location.localtime).format('dddd, MMMM D · h:mm A')}
                                </p>
                                <div className="temperature">
                                    <span>{Math.round(current.temp_c)}°</span>
                                    <div className="condition">
                                        {currentCondition?.text}
                                        <span>Feels like {Math.round(current.feelslike_c)}°</span>
                                    </div>
                                </div>
                            </div>
                            {currentCondition?.icon && (
                                <img
                                    className="current-icon"
                                    src={`https:${currentCondition.icon}`}
                                    alt={currentCondition.text || 'Current weather'}
                                />
                            )}
                            <div className="weather-stats">
                                <div className="stat">
                                    <span className="stat-icon" aria-hidden="true">↗</span>
                                    <div><span>Wind</span><strong>{Math.round(current.wind_kph)} <small>km/h</small></strong></div>
                                </div>
                                <div className="stat">
                                    <span className="stat-icon" aria-hidden="true">◌</span>
                                    <div><span>Humidity</span><strong>{current.humidity}<small>%</small></strong></div>
                                </div>
                                <div className="stat">
                                    <span className="stat-icon" aria-hidden="true">☼</span>
                                    <div><span>UV index</span><strong>{current.uv}</strong></div>
                                </div>
                            </div>
                        </section>

                        <section className="hourly-section" aria-label="Next 24 hours">
                            <div className="section-heading">
                                <div>
                                    <p className="eyebrow">HOUR BY HOUR</p>
                                    <h2>Next 24 hours</h2>
                                </div>
                                <span className="forecast-caption">Temperature °C · Rain chance</span>
                            </div>
                            {hourlyForecast.length > 0 ? (
                                <div
                                    className="hourly-scroll"
                                    role="region"
                                    aria-label="Hourly forecast, scroll horizontally"
                                    tabIndex="0"
                                >
                                    <div className="hourly-list">
                                        {hourlyForecast.map((hour) => {
                                            const temperature = Math.round(hour.temp_c);
                                            const barHeight = 18 + ((hour.temp_c - minHourlyTemp) / hourlyTempRange) * 28;

                                            return (
                                                <article
                                                    className="hourly-card"
                                                    key={hour.time_epoch}
                                                    aria-label={`${moment(hour.time).format('dddd h A')}: ${hour.condition.text}, ${temperature} degrees, ${hour.chance_of_rain}% chance of rain`}
                                                >
                                                    <span className="hourly-day">
                                                        {moment(hour.time).isSame(moment(location.localtime), 'day')
                                                            ? 'Today'
                                                            : moment(hour.time).format('ddd')}
                                                    </span>
                                                    <span className="hourly-time">{moment(hour.time).format('h A')}</span>
                                                    <img src={`https:${hour.condition.icon}`} alt="" />
                                                    <strong className="hourly-temperature">{temperature}°</strong>
                                                    <span className="hourly-temp-track" aria-hidden="true">
                                                        <span style={{ height: `${barHeight}px` }} />
                                                    </span>
                                                    <span className="hourly-rain">☂ {hour.chance_of_rain}%</span>
                                                </article>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                <p className="hourly-unavailable">Hourly forecast is not available right now.</p>
                            )}
                        </section>

                        <section className="forecast-section" aria-label="Two-day forecast">
                            <div className="section-heading">
                                <div>
                                    <p className="eyebrow">PLAN AHEAD</p>
                                    <h2>Coming up</h2>
                                </div>
                                <span className="forecast-caption">2-day forecast</span>
                            </div>
                            <div className="forecast-grid">
                                {forecast.map((day) => (
                                    <article className="forecast-card" key={day.date}>
                                        <div className="forecast-day">
                                            <h3>{moment(day.date).calendar(null, {
                                                sameDay: '[Today]',
                                                nextDay: '[Tomorrow]',
                                                nextWeek: 'dddd',
                                                sameElse: 'dddd'
                                            })}</h3>
                                            <span>{moment(day.date).format('MMM D')}</span>
                                        </div>
                                        <img
                                            src={`https:${day.day.condition.icon}`}
                                            alt={day.day.condition.text}
                                        />
                                        <div className="forecast-temperature">
                                            <strong>{Math.round(day.day.maxtemp_c)}°</strong>
                                            <span>{Math.round(day.day.mintemp_c)}°</span>
                                        </div>
                                        <p className="forecast-condition">{day.day.condition.text}</p>
                                        <div className="forecast-details">
                                            <span>☂ {day.day.daily_chance_of_rain}%</span>
                                            <span>↗ {Math.round(day.day.maxwind_kph)} km/h</span>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        </section>

                        <section className="date-lookup-section" aria-label="Weather by date">
                            <div className="section-heading">
                                <div>
                                    <p className="eyebrow">LOOK BACK OR AHEAD</p>
                                    <h2>Weather by date</h2>
                                </div>
                            </div>
                            <p className="date-lookup-help">
                                Choose a past date for historical weather or a future date for a forecast.
                                Forecast availability depends on your API plan.
                            </p>
                            <form className="date-lookup-form" onSubmit={searchWeatherByDate}>
                                <div className="date-input-wrap">
                                    <label htmlFor="weather-date">Select a date</label>
                                    <input
                                        id="weather-date"
                                        type="date"
                                        min="2010-01-01"
                                        max={maxSelectableDate}
                                        value={selectedDate}
                                        onChange={updateSelectedDate}
                                        required
                                    />
                                </div>
                                <button type="submit" disabled={!selectedDate || dateLoading}>
                                    {dateLoading ? 'Loading…' : 'Get weather'}
                                </button>
                            </form>

                            {dateError && <p className="error-message date-error" role="alert">{dateError}</p>}

                            {dateResult && (
                                <article className="date-result">
                                    <div className="date-result-heading">
                                        <div>
                                            <p className="eyebrow">
                                                {dateResult.historical ? 'HISTORICAL WEATHER' : 'DATE FORECAST'}
                                            </p>
                                            <h3>{moment(dateResult.date).format('dddd, MMMM D, YYYY')}</h3>
                                        </div>
                                        <img
                                            src={`https:${dateResult.day.day.condition.icon}`}
                                            alt={dateResult.day.day.condition.text}
                                        />
                                    </div>
                                    <p className="date-result-condition">{dateResult.day.day.condition.text}</p>
                                    <div className="date-result-stats">
                                        <div>
                                            <span>High / low</span>
                                            <strong>{Math.round(dateResult.day.day.maxtemp_c)}° / {Math.round(dateResult.day.day.mintemp_c)}°</strong>
                                        </div>
                                        <div>
                                            <span>Average</span>
                                            <strong>{Math.round(dateResult.day.day.avgtemp_c)}°C</strong>
                                        </div>
                                        <div>
                                            <span>Rainfall</span>
                                            <strong>{dateResult.day.day.totalprecip_mm} mm</strong>
                                        </div>
                                        <div>
                                            <span>Max wind</span>
                                            <strong>{Math.round(dateResult.day.day.maxwind_kph)} km/h</strong>
                                        </div>
                                    </div>
                                </article>
                            )}
                        </section>
                    </>
                ) : (
                    <section className="empty-state" aria-live="polite">
                        <span className="empty-icon" aria-hidden="true">☀</span>
                        <h2>{loading ? 'Finding your forecast…' : 'A brighter day starts here.'}</h2>
                        <p>
                            {loading
                                ? 'Just a moment while we check the latest conditions.'
                                : 'Search for a city to see the latest conditions and a two-day forecast.'}
                        </p>
                    </section>
                )}
            </section>
            <footer className="app-footer">Weather updates for wherever you are.</footer>
        </main>
    );
};

export default Dashboard;
