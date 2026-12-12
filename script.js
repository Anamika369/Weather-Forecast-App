
const $ = (id) => document.getElementById(id);

const cityInput = $("cityInput");
const searchBtn = $("searchBtn");
const errorMessage = $("errorMessage");
const favoriteBtn = $("favoriteBtn");
const themeToggle = $("themeToggle");

let currentCity = null;
let forecastData = null;

const FAVORITES_KEY = "weatherDashboardFavorites";
const THEME_KEY = "weatherDashboardTheme";

// Error message

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = "block";
}

function clearError() {
    errorMessage.textContent = "";
    errorMessage.style.display = "none";
}

// Weather description

function weatherDescription(code) {
    const map = {
        0: "Clear sky",
        1: "Mainly clear",
        2: "Partly cloudy",
        3: "Overcast",
        45: "Fog",
        48: "Depositing rime fog",
        51: "Light drizzle",
        53: "Moderate drizzle",
        55: "Dense drizzle",
        61: "Slight rain",
        63: "Moderate rain",
        65: "Heavy rain",
        71: "Slight snowfall",
        73: "Moderate snowfall",
        75: "Heavy snowfall",
        80: "Rain showers",
        81: "Moderate rain showers",
        82: "Heavy rain showers",
        95: "Thunderstorm",
        96: "Thunderstorm with hail",
        99: "Heavy thunderstorm"
    };

    return map[code] || "Weather conditions";
}

// Weather icons

function weatherEmoji(code) {
    if (code === 0) return "☀️";
    if (code === 1 || code === 2) return "🌤️";
    if (code === 3) return "☁️";
    if (code === 45 || code === 48) return "🌫️";
    if ((code >= 51 && code <= 67) ||
        (code >= 80 && code <= 82)) return "🌧️";
    if ((code >= 71 && code <= 77) ||
        (code >= 85 && code <= 86)) return "❄️";
    if (code >= 95) return "⛈️";

    return "🌤️";
}

// Dynamic background

function setWeatherBackground(code) {
    document.body.classList.remove(
        "weather-clear",
        "weather-sunny",
        "weather-cloudy",
        "weather-rainy",
        "weather-snowy",
        "weather-stormy"
    );

    let type = "weather-clear";

    if (code === 0 || code === 1) {
        type = "weather-sunny";
    } else if (
        code === 2 || code === 3 ||
        code === 45 || code === 48
    ) {
        type = "weather-cloudy";
    } else if (
        (code >= 51 && code <= 67) ||
        (code >= 80 && code <= 82)
    ) {
        type = "weather-rainy";
    } else if (
        (code >= 71 && code <= 77) ||
        (code >= 85 && code <= 86)
    ) {
        type = "weather-snowy";
    } else if (code >= 95) {
        type = "weather-stormy";
    }

    document.body.classList.add(type);
}

// Time formatting

function formatTime(iso) {
    if (!iso) return "--";

    return new Date(iso).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}

function formatDay(iso) {
    return new Date(iso + "T12:00:00")
        .toLocaleDateString([], { weekday: "short" });
}

// Main weather function

async function getWeather(city) {
    const query = (city ?? cityInput.value).trim();

    if (!query) {
        showError("Please enter a city name.");
        return;
    }

    clearError();

    searchBtn.disabled = true;
    searchBtn.textContent = "Loading...";

    try {
        const geoURL =
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;

        const geoResponse = await fetch(geoURL);

        if (!geoResponse.ok) {
            throw new Error("Location search is unavailable.");
        }

        const geoData = await geoResponse.json();

        if (!geoData.results || !geoData.results.length) {
            throw new Error("City not found. Try another city.");
        }

        const place = geoData.results[0];

        const params = new URLSearchParams({
            latitude: place.latitude,
            longitude: place.longitude,

            current:
                "temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code",

            hourly:
                "temperature_2m,weather_code,uv_index",

            daily:
                "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max",

            temperature_unit: "celsius",
            wind_speed_unit: "kmh",
            timezone: "auto",
            forecast_days: "5"
        });

        const weatherURL =
            `https://api.open-meteo.com/v1/forecast?${params}`;

        const weatherResponse = await fetch(weatherURL);

        if (!weatherResponse.ok) {
            throw new Error("Weather data could not be loaded.");
        }

        const data = await weatherResponse.json();

        if (!data.current || !data.daily || !data.hourly) {
            throw new Error("Incomplete weather information received.");
        }

        currentCity = {
            name: place.name,
            country: place.country || "",
            latitude: place.latitude,
            longitude: place.longitude
        };

        forecastData = data;

        renderCurrent(data, place);
        renderHourly(data);
        renderDaily(data);
        drawTemperatureChart(data);

        renderFavorites();

        favoriteBtn.disabled = false;
        updateFavoriteButton();

        cityInput.value = place.name;

    } catch (error) {
        console.error(error);
        showError(
            error.message ||
            "Unable to load weather data. Check your internet connection."
        );
    } finally {
        searchBtn.disabled = false;
        searchBtn.textContent = "Search";
    }
}

// Current weather

function renderCurrent(data, place) {
    const current = data.current;
    const code = current.weather_code;

    $("cityName").textContent =
        `${place.name}, ${place.country || ""}`;

    $("temperature").textContent =
        Math.round(current.temperature_2m);

    $("humidity").textContent =
        `${current.relative_humidity_2m}%`;

    $("windSpeed").textContent =
        `${current.wind_speed_10m} km/h`;

    $("feelsLike").textContent =
        `${Math.round(current.apparent_temperature)}°C`;

    $("description").textContent =
        weatherDescription(code);

    $("weatherIcon").textContent =
        weatherEmoji(code);

    $("dateTime").textContent =
        `Updated: ${new Date().toLocaleString()}`;

    $("uvIndex").textContent =
        data.daily.uv_index_max?.[0] ?? "--";

    $("sunrise").textContent =
        formatTime(data.daily.sunrise?.[0]);

    $("sunset").textContent =
        formatTime(data.daily.sunset?.[0]);

    setWeatherBackground(code);
}

// Hourly forecast

function renderHourly(data) {
    const wrap = $("hourlyForecast");

    const times = data.hourly.time;
    const now = new Date();

    let start = times.findIndex(
        time => new Date(time) >= now
    );

    if (start < 0) start = 0;

    const end = Math.min(start + 24, times.length);

    wrap.innerHTML = "";

    for (let i = start; i < end; i++) {
        const card = document.createElement("article");
        card.className = "hour-card";

        const time = document.createElement("div");
        time.className = "hour-time";
        time.textContent = formatTime(times[i]);

        const icon = document.createElement("div");
        icon.className = "icon";
        icon.textContent =
            weatherEmoji(data.hourly.weather_code[i]);

        const temp = document.createElement("strong");
        temp.textContent =
            `${Math.round(data.hourly.temperature_2m[i])}°`;

        card.append(time, icon, temp);
        wrap.append(card);
    }
}

// 5-day forecast

function renderDaily(data) {
    const wrap = $("dailyForecast");

    wrap.innerHTML = "";

    data.daily.time.slice(0, 5).forEach((day, i) => {
        const card = document.createElement("article");
        card.className = "day-card";

        const name = document.createElement("div");
        name.className = "day-name";
        name.textContent = i === 0 ? "Today" : formatDay(day);

        const icon = document.createElement("div");
        icon.className = "icon";
        icon.textContent =
            weatherEmoji(data.daily.weather_code[i]);

        const desc = document.createElement("div");
        desc.className = "day-name";
        desc.textContent =
            weatherDescription(data.daily.weather_code[i]);

        const range = document.createElement("div");
        range.className = "range";

        range.textContent =
            `${Math.round(data.daily.temperature_2m_max[i])}° / ${Math.round(data.daily.temperature_2m_min[i])}°`;

        card.append(name, icon, desc, range);
        wrap.append(card);
    });
}

// Temperature graph

function drawTemperatureChart(data) {
    const canvas = $("temperatureChart");
    const note = $("chartNote");

    const width = Math.max(
        300,
        canvas.getBoundingClientRect().width
    );

    const height = 220;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const times = data.hourly.time;
    const now = new Date();

    let start = times.findIndex(
        time => new Date(time) >= now
    );

    if (start < 0) start = 0;

    const values =
        data.hourly.temperature_2m.slice(start, start + 24);

    const labels =
        times.slice(start, start + 24);

    if (!values.length) {
        note.textContent = "No temperature data available.";
        return;
    }

    const styles = getComputedStyle(document.body);

    const textColor =
        styles.getPropertyValue("--muted").trim();

    const lineColor =
        styles.getPropertyValue("--accent").trim();

    const pad = {
        left: 34,
        right: 14,
        top: 18,
        bottom: 32
    };

    const min = Math.floor(Math.min(...values) - 2);
    const max = Math.ceil(Math.max(...values) + 2);

    const x = i =>
        pad.left +
        i * (width - pad.left - pad.right) /
        Math.max(1, values.length - 1);

    const y = value =>
        pad.top +
        (max - value) *
        (height - pad.top - pad.bottom) /
        Math.max(1, max - min);

    ctx.clearRect(0, 0, width, height);

    ctx.font = "11px Arial";
    ctx.fillStyle = textColor;
    ctx.strokeStyle = "rgba(120,135,165,.22)";

    for (let tick = 0; tick <= 4; tick++) {
        const value = max - (max - min) * tick / 4;
        const yy = y(value);

        ctx.beginPath();
        ctx.moveTo(pad.left, yy);
        ctx.lineTo(width - pad.right, yy);
        ctx.stroke();

        ctx.textAlign = "right";
        ctx.fillText(
            `${Math.round(value)}°`,
            pad.left - 7,
            yy + 4
        );
    }

    ctx.beginPath();

    values.forEach((value, i) => {
        if (i === 0) {
            ctx.moveTo(x(i), y(value));
        } else {
            ctx.lineTo(x(i), y(value));
        }
    });

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 3;
    ctx.stroke();

    values.forEach((value, i) => {
        ctx.beginPath();
        ctx.arc(x(i), y(value), 3, 0, Math.PI * 2);
        ctx.fillStyle = lineColor;
        ctx.fill();

        if (i % 4 === 0 || i === values.length - 1) {
            ctx.fillStyle = textColor;
            ctx.textAlign = "center";
            ctx.fillText(
                formatTime(labels[i]),
                x(i),
                height - 10
            );
        }
    });

    note.textContent =
        "Forecast temperatures for the next 24 hours.";
}

// Favorite cities

function getFavorites() {
    try {
        return JSON.parse(
            localStorage.getItem(FAVORITES_KEY) || "[]"
        );
    } catch {
        return [];
    }
}

function saveFavorites(list) {
    localStorage.setItem(
        FAVORITES_KEY,
        JSON.stringify(list)
    );
}

function renderFavorites() {
    const wrap = $("favoritesList");
    const favorites = getFavorites();

    wrap.innerHTML = "";

    if (!favorites.length) {
        const empty = document.createElement("span");
        empty.className = "muted";
        empty.textContent = "No favorites yet";
        wrap.append(empty);
        return;
    }

    favorites.forEach(city => {
        const chip = document.createElement("button");

        chip.type = "button";
        chip.className = "favorite-chip";
        chip.textContent = city.name;

        chip.addEventListener("click", () => {
            getWeather(city.name);
        });

        wrap.append(chip);
    });
}

function updateFavoriteButton() {
    if (!currentCity) return;

    const exists = getFavorites().some(city =>
        city.name.toLowerCase() ===
        currentCity.name.toLowerCase() &&
        Math.abs(city.latitude - currentCity.latitude) < 0.01 &&
        Math.abs(city.longitude - currentCity.longitude) < 0.01
    );

    favoriteBtn.textContent = exists
        ? "★ Remove from favorites"
        : "☆ Add to favorites";
}

function toggleFavorite() {
    if (!currentCity) return;

    let favorites = getFavorites();

    const exists = favorites.some(city =>
        city.name.toLowerCase() ===
        currentCity.name.toLowerCase() &&
        Math.abs(city.latitude - currentCity.latitude) < 0.01 &&
        Math.abs(city.longitude - currentCity.longitude) < 0.01
    );

    if (exists) {
        favorites = favorites.filter(city =>
            !(
                city.name.toLowerCase() ===
                currentCity.name.toLowerCase() &&
                Math.abs(city.latitude - currentCity.latitude) < 0.01 &&
                Math.abs(city.longitude - currentCity.longitude) < 0.01
            )
        );
    } else {
        favorites.push(currentCity);
    }

    saveFavorites(favorites);
    renderFavorites();
    updateFavoriteButton();
}

// Dark and light mode

function applyTheme(theme) {
    document.body.classList.toggle(
        "dark",
        theme === "dark"
    );

    themeToggle.textContent =
        theme === "dark" ? "☀️ Light" : "🌙 Dark";

    localStorage.setItem(THEME_KEY, theme);

    if (forecastData) {
        drawTemperatureChart(forecastData);
    }
}

themeToggle.addEventListener("click", () => {
    const newTheme =
        document.body.classList.contains("dark")
            ? "light"
            : "dark";

    applyTheme(newTheme);
});

// Event listeners

searchBtn.addEventListener("click", () => {
    getWeather();
});

cityInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        getWeather();
    }
});

favoriteBtn.addEventListener("click", toggleFavorite);

// Initial setup

applyTheme(
    localStorage.getItem(THEME_KEY) || "light"
);

renderFavorites();

window.addEventListener("resize", () => {
    if (forecastData) {
        drawTemperatureChart(forecastData);
    }
});
