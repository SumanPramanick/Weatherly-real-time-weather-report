/* =========================================================
   WEATHERLY — script.js
   Frontend-only OpenWeather Current Weather dashboard
   ========================================================= */

/* =========================
   CONFIGURATION
   ========================= */
const API_BASE_URL = "https://api.openweathermap.org/data/2.5/weather";
const ICON_BASE_URL = "https://openweathermap.org/img/wn";

/* =========================
   API KEY
   =========================
   IMPORTANT: This frontend-only project exposes the API key in browser code.
   For production applications, use a backend/server-side proxy.

   Frontend-only demo:
   The OpenWeather API key is visible in browser requests.
   For production use, proxy API requests through a secure backend.
*/
const apiKey = "put your key ";

/* =========================
   DOM ELEMENTS
   ========================= */
const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");

const loadingState = document.getElementById("loading-state");
const errorState = document.getElementById("error-state");
const emptyState = document.getElementById("empty-state");
const dashboard = document.getElementById("weather-dashboard");

const errorTitle = document.getElementById("error-title");
const errorMessage = document.getElementById("error-message");
const errorRetry = document.getElementById("error-retry");

const locationName = document.getElementById("location-name");
const weatherIcon = document.getElementById("weather-icon");
const weatherTemp = document.getElementById("weather-temp");
const weatherCondition = document.getElementById("weather-condition");
const weatherFeels = document.getElementById("weather-feels");
const weatherSummary = document.getElementById("weather-summary");
const lastUpdated = document.getElementById("last-updated");
const cardsGrid = document.getElementById("cards-grid");
const sunriseTime = document.getElementById("sunrise-time");
const sunsetTime = document.getElementById("sunset-time");

const refreshBtn = document.getElementById("refresh-btn");
const refreshLabel = document.getElementById("refresh-label");

const themeToggle = document.getElementById("theme-toggle");
const navBurger = document.getElementById("nav-burger");
const mobileMenu = document.getElementById("mobile-menu");

const toastContainer = document.getElementById("toast-container");

/* =========================
   STATE
   ========================= */
let isRequestInFlight = false;
let currentCity = null;

/* =========================
   CITY SEARCH
   ========================= */
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  handleSearch();
});

function handleSearch() {
  const rawValue = cityInput.value.trim();

  if (!rawValue) {
    showToast("Please enter a city name.");
    return;
  }

  fetchWeather(rawValue);
}

/* =========================
   API REQUEST
   ========================= */
async function fetchWeather(city) {
  if (isRequestInFlight) return;

  isRequestInFlight = true;
  showLoading();

  const url =
    `${API_BASE_URL}` +
    `?appid=${apiKey}` +
    `&units=metric` +
    `&q=${encodeURIComponent(city)}`;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw await buildHttpError(response);
    }

    const data = await response.json();

    currentCity = city;
    displayWeather(data);
    persistLastCity(city);
    showToast("Weather updated successfully");
  } catch (error) {
    handleFetchError(error);
  } finally {
    isRequestInFlight = false;
    hideLoading();
  }
}

async function buildHttpError(response) {
  let apiMessage = "";
  try {
    const body = await response.json();
    apiMessage = body && body.message ? body.message : "";
  } catch (_) {
    /* response body was not JSON — ignore */
  }
  const error = new Error(apiMessage || "Request failed");
  error.status = response.status;
  return error;
}

/* =========================
   API ERROR HANDLING
   ========================= */
function handleFetchError(error) {
  let title = "Weather data unavailable";
  let message = "Something went wrong while fetching weather data.";

  if (error && error.status) {
    switch (error.status) {
      case 401:
        message = "Weather service configuration error. Please check the API key.";
        break;
      case 404:
        message = `We couldn't find "${currentCity || cityInput.value.trim()}". Please check the spelling and try again.`;
        break;
      case 429:
        message = "Weather service request limit reached. Please try again later.";
        break;
      default:
        message = "Something went wrong while fetching weather data.";
    }
  } else if (error instanceof TypeError) {
    message = "Unable to connect to the weather service. Please check your internet connection.";
  }

  showError(title, message);
}

/* =========================
   WEATHER DATA PROCESSING / RENDERING
   ========================= */
function displayWeather(data) {
  const condition = data.weather && data.weather[0] ? data.weather[0].main : "";
  const description = data.weather && data.weather[0] ? data.weather[0].description : "";
  const icon = data.weather && data.weather[0] ? data.weather[0].icon : "01d";

  applyWeatherTheme(condition, icon);

  // Location
  locationName.textContent = formatLocation(data.name, data.sys && data.sys.country);

  // Icon
  weatherIcon.src = `${ICON_BASE_URL}/${icon}@4x.png`;
  weatherIcon.alt = capitalizeWords(description || condition);

  // Hero temperature block
  weatherTemp.textContent = formatTemperature(data.main && data.main.temp);
  weatherCondition.textContent = capitalizeWords(description || condition);
  weatherFeels.textContent = `Feels like ${formatTemperature(data.main && data.main.feels_like)}`;

  // Summary sentence
  weatherSummary.textContent = buildWeatherSummary(description, data.main && data.main.temp);

  // Last updated / local time
  const localTime = formatLocalTime(data.dt, data.timezone);
  lastUpdated.textContent = `Local time ${localTime} · Updated just now`;

  // Sun times
  sunriseTime.textContent = formatLocalTime(data.sys && data.sys.sunrise, data.timezone);
  sunsetTime.textContent = formatLocalTime(data.sys && data.sys.sunset, data.timezone);

  // Info cards
  renderCards(data);

  showDashboard();
}

function formatLocation(city, countryCode) {
  if (!city && !countryCode) return "Unknown location";
  if (!countryCode) return city;
  return `${city}, ${countryCode}`;
}

function buildWeatherSummary(description, temp) {
  const desc = description ? capitalizeWords(description) : "Current conditions";
  const tempText = formatTemperature(temp);
  return `${desc} with a temperature of ${tempText}.`;
}

/* =========================
   INFO CARDS
   ========================= */
function renderCards(data) {
  const main = data.main || {};
  const wind = data.wind || {};
  const clouds = data.clouds || {};
  const rain = data.rain || {};
  const snow = data.snow || {};

  const windDir = getWindDirection(wind.deg);
  document.documentElement.style.setProperty("--wind-degree", `${Number.isFinite(wind.deg) ? wind.deg : 0}deg`);

  const cards = [
    // Temperature
    cardTemplate({
      icon: iconTemperature(),
      label: "Minimum",
      value: formatTemperature(main.temp_min),
      desc: "Minimum observed temperature",
    }),
    cardTemplate({
      icon: iconTemperature(),
      label: "Maximum",
      value: formatTemperature(main.temp_max),
      desc: "Maximum observed temperature",
    }),
    cardTemplate({
      icon: iconHumidity(),
      label: "Humidity",
      value: formatPercent(main.humidity),
      desc: "Relative humidity",
      progress: main.humidity,
    }),
    // Pressure
    cardTemplate({
      icon: iconPressure(),
      label: "Atmospheric Pressure",
      value: formatPressure(main.pressure),
      desc: "Sea-level equivalent pressure",
    }),
    cardTemplate({
      icon: iconPressure(),
      label: "Sea Level Pressure",
      value: formatPressure(main.sea_level),
      desc: "Pressure at sea level",
    }),
    cardTemplate({
      icon: iconPressure(),
      label: "Ground Level Pressure",
      value: formatPressure(main.grnd_level),
      desc: "Pressure at ground level",
    }),
    // Wind
    windCardTemplate({
      speed: formatSpeed(wind.speed),
      degree: wind.deg,
      direction: windDir,
    }),
    cardTemplate({
      icon: iconWind(),
      label: "Wind Gust",
      value: formatSpeed(wind.gust),
      desc: "Peak short-term wind speed",
    }),
    cardTemplate({
      icon: iconClouds(),
      label: "Cloudiness",
      value: formatPercent(clouds.all),
      desc: "Cloud coverage",
      progress: clouds.all,
    }),
    // Precipitation
    cardTemplate({
      icon: iconRain(),
      label: "Rain",
      value: formatPrecipitation(rain["1h"]),
      desc: "Rain volume, last hour",
      fallback: "No rain data",
    }),
    cardTemplate({
      icon: iconSnow(),
      label: "Snow",
      value: formatPrecipitation(snow["1h"]),
      desc: "Snow volume, last hour",
      fallback: "No snow data",
    }),
    // Visibility
    cardTemplate({
      icon: iconVisibility(),
      label: "Visibility",
      value: formatVisibility(data.visibility),
      desc: "Distance objects remain visible",
    }),
    // Coordinates
    cardTemplate({
      icon: iconLocation(),
      label: "Coordinates",
      value: formatCoordinates(data.coord),
      desc: "Latitude / Longitude",
      isSmall: true,
    }),
  ];

  cardsGrid.innerHTML = cards.join("");
}

function cardTemplate({ icon, label, value, unit, desc, progress, fallback, isSmall }) {
  const isMissing = value === null || value === undefined;
  const displayValue = isMissing ? (fallback || "Not available") : value;
  const valueClass = isMissing ? "info-card-value data-not-available" : "info-card-value";
  const progressHtml =
    typeof progress === "number" && Number.isFinite(progress)
      ? `<div class="progress-track"><div class="progress-fill" style="width:${clamp(progress, 0, 100)}%"></div></div>`
      : "";

  return `
    <div class="info-card">
      <div class="info-card-head">${icon}<span>${label}</span></div>
      <p class="${valueClass}" style="${isSmall ? "font-size:1rem;" : ""}">${displayValue}</p>
      ${progressHtml}
      ${desc ? `<p class="info-card-desc">${desc}</p>` : ""}
    </div>
  `;
}

function windCardTemplate({ speed, degree, direction }) {
  const hasDegree = Number.isFinite(degree);
  return `
    <div class="info-card wind-card">
      <div class="info-card-head">${iconWind()}<span>Wind Speed</span></div>
      <div class="wind-card-body">
        <div>
          <p class="info-card-value">${speed}</p>
          <p class="info-card-desc">${hasDegree ? `${Math.round(degree)}° • ${direction}` : "Direction unavailable"}</p>
        </div>
        <div class="wind-arrow-wrap" aria-hidden="true">
          <svg class="wind-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2 L12 22 M12 2 L6 9 M12 2 L18 9"></path>
          </svg>
        </div>
      </div>
    </div>
  `;
}

/* Inline SVG icon helpers (kept tiny and reusable) */
function svgIcon(path) {
  return `<svg class="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${path}</svg>`;
}
function iconTemperature() { return svgIcon('<path d="M14 4a2 2 0 1 0-4 0v8.5a4 4 0 1 0 4 0V4Z"></path>'); }
function iconHumidity() { return svgIcon('<path d="M12 2s6 7 6 12a6 6 0 0 1-12 0c0-5 6-12 6-12Z"></path>'); }
function iconPressure() { return svgIcon('<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>'); }
function iconWind() { return svgIcon('<path d="M9.6 3.4 4 9a5 5 0 1 0 8 6L9.6 3.4Z"></path><path d="M17 15a5 5 0 0 1-3-9"></path>'); }
function iconClouds() { return svgIcon('<path d="M17.5 19a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.4-1.6A4 4 0 0 0 5 16.4"></path>'); }
function iconRain() { return svgIcon('<path d="M17.5 12.5a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.4-1.6A4 4 0 0 0 5 10.4"></path><path d="M8 16v3M12 16v3M16 16v3"></path>'); }
function iconSnow() { return svgIcon('<path d="M17.5 12.5a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.4-1.6A4 4 0 0 0 5 10.4"></path><path d="M8 17v3M12 17v3M16 17v3M7 19l2-1M15 18l2 1M11 19l1-1M13 18l-1 1"></path>'); }
function iconVisibility() { return svgIcon('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle>'); }
function iconLocation() { return svgIcon('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path><circle cx="12" cy="10" r="3"></circle>'); }

/* =========================
   WEATHER CONDITION MAPPING
   ========================= */
function normalizeCondition(condition) {
  return (condition || "").toLowerCase().trim();
}

function getWeatherTheme(condition) {
  const c = normalizeCondition(condition);
  const map = {
    thunderstorm: "thunderstorm",
    drizzle: "drizzle",
    rain: "rain",
    snow: "snow",
    mist: "atmosphere",
    smoke: "atmosphere",
    haze: "atmosphere",
    dust: "atmosphere",
    fog: "atmosphere",
    sand: "atmosphere",
    ash: "atmosphere",
    squall: "atmosphere",
    tornado: "atmosphere",
    clear: "clear",
    clouds: "clouds",
  };
  return map[c] || "default";
}

function applyWeatherTheme(condition, icon) {
  const themeName = getWeatherTheme(condition);
  const isNight = typeof icon === "string" && icon.endsWith("n");

  // Remove any previous weather-* classes
  document.body.className = document.body.className
    .split(" ")
    .filter((cls) => !cls.startsWith("weather-") && cls !== "theme-dark" && cls !== "theme-light")
    .join(" ")
    .trim();

  document.body.classList.add(`weather-${themeName}`);
  if (isNight) document.body.classList.add("weather-night");

  // Restore theme class
  document.body.classList.add(getStoredTheme() === "light" ? "theme-light" : "theme-dark");
}

/* =========================
   TIME FORMATTING
   ========================= */
function formatLocalTime(unixSeconds, timezoneOffsetSeconds) {
  if (!Number.isFinite(unixSeconds)) return "Not available";
  const offset = Number.isFinite(timezoneOffsetSeconds) ? timezoneOffsetSeconds : 0;
  const utcMillis = (unixSeconds + offset) * 1000;
  const shifted = new Date(utcMillis);

  let hours = shifted.getUTCHours();
  const minutes = shifted.getUTCMinutes();
  const period = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) hours = 12;
  const paddedMinutes = String(minutes).padStart(2, "0");

  return `${hours}:${paddedMinutes} ${period}`;
}

/* =========================
   TEMPERATURE / NUMBER FORMATTING
   ========================= */
function formatTemperature(value) {
  if (!Number.isFinite(value)) return "Not available";
  return `${Math.round(value)}°C`;
}

function formatNumber(value, decimals = 1) {
  if (!Number.isFinite(value)) return null;
  return Number(value.toFixed(decimals));
}

function formatPressure(value) {
  if (!Number.isFinite(value)) return null;
  return `${Math.round(value)} hPa`;
}

function formatVisibility(meters) {
  if (!Number.isFinite(meters)) return "Not available";
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatPercent(value) {
  if (!Number.isFinite(value)) return "Not available";
  return `${Math.round(value)}%`;
}

function formatSpeed(value) {
  if (!Number.isFinite(value)) return null;
  return `${formatNumber(value, 1)} m/s`;
}

function formatPrecipitation(value) {
  if (!Number.isFinite(value)) return null;
  return `${formatNumber(value, 1)} mm/h`;
}

function formatCoordinates(coord) {
  if (!coord || !Number.isFinite(coord.lat) || !Number.isFinite(coord.lon)) return "Not available";
  return `Lat ${coord.lat.toFixed(2)}° · Lon ${coord.lon.toFixed(2)}°`;
}

function capitalizeWords(text) {
  if (!text) return "";
  return text.replace(/\b\w/g, (char) => char.toUpperCase());
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/* =========================
   WIND DIRECTION
   ========================= */
function getWindDirection(degrees) {
  if (!Number.isFinite(degrees)) return "Unknown";
  const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const index = Math.round(degrees / 45) % 8;
  return directions[index];
}

/* =========================
   LOADING STATE
   ========================= */
function showLoading() {
  loadingState.hidden = false;
  errorState.hidden = true;
  emptyState.hidden = true;

  searchBtn.disabled = true;
  searchBtn.classList.add("is-loading");
}

function hideLoading() {
  loadingState.hidden = true;
  searchBtn.disabled = false;
  searchBtn.classList.remove("is-loading");
}

/* =========================
   ERROR / EMPTY / DASHBOARD STATE SWITCHING
   ========================= */
function showError(title, message) {
  errorTitle.textContent = title;
  errorMessage.textContent = message;
  errorState.hidden = false;
  dashboard.hidden = true;
  emptyState.hidden = true;
}

function showDashboard() {
  dashboard.hidden = false;
  errorState.hidden = true;
  emptyState.hidden = true;
}

errorRetry.addEventListener("click", () => {
  if (currentCity) {
    fetchWeather(currentCity);
  } else {
    errorState.hidden = true;
    emptyState.hidden = false;
    cityInput.focus();
  }
});

/* =========================
   REFRESH
   ========================= */
refreshBtn.addEventListener("click", () => {
  if (!currentCity || isRequestInFlight) return;
  refreshBtn.classList.add("is-loading");
  refreshLabel.textContent = "Refreshing...";

  fetchWeather(currentCity).finally(() => {
    refreshBtn.classList.remove("is-loading");
    refreshLabel.textContent = "Refresh";
  });
});

/* =========================
   LAST SEARCHED CITY (localStorage: city name only)
   ========================= */
function persistLastCity(city) {
  try {
    localStorage.setItem("lastCity", city);
  } catch (_) {
    /* storage unavailable — silently ignore */
  }
}

function getLastCity() {
  try {
    return localStorage.getItem("lastCity");
  } catch (_) {
    return null;
  }
}

/* =========================
   TOAST / NOTIFICATIONS
   ========================= */
function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("toast-out");
    toast.addEventListener("animationend", () => toast.remove(), { once: true });
  }, 3200);
}

/* =========================
   THEME MANAGEMENT
   ========================= */
function getStoredTheme() {
  try {
    return localStorage.getItem("theme") || "dark";
  } catch (_) {
    return "dark";
  }
}

function setStoredTheme(theme) {
  try {
    localStorage.setItem("theme", theme);
  } catch (_) {
    /* storage unavailable — silently ignore */
  }
}

function applyTheme(theme) {
  document.body.classList.remove("theme-dark", "theme-light");
  document.body.classList.add(theme === "light" ? "theme-light" : "theme-dark");
  themeToggle.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
  themeToggle.setAttribute("aria-label", theme === "light" ? "Switch to dark mode" : "Switch to light mode");
}

themeToggle.addEventListener("click", () => {
  const next = document.body.classList.contains("theme-light") ? "dark" : "light";
  applyTheme(next);
  setStoredTheme(next);
});

/* =========================
   MOBILE NAV
   ========================= */
navBurger.addEventListener("click", () => {
  const isOpen = mobileMenu.classList.toggle("open");
  navBurger.setAttribute("aria-expanded", isOpen ? "true" : "false");
  navBurger.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
});

mobileMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mobileMenu.classList.remove("open");
    navBurger.setAttribute("aria-expanded", "false");
  });
});

/* =========================
   EVENT LISTENERS — ENTER KEY
   ========================= */
cityInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    handleSearch();
  }
});

/* =========================
   INITIALISATION
   ========================= */
function init() {
  applyTheme(getStoredTheme());

  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const lastCity = getLastCity();
  if (lastCity) {
    cityInput.value = lastCity;
  }
}

init();
