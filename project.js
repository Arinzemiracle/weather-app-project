// Weather Data Manager
// Handles API interactions and data transformation for the weather application

const API_GEOCODE_BASE = "https://geocoding-api.open-meteo.com/v1/search";
const API_WEATHER_BASE = "https://api.open-meteo.com/v1/forecast";

// Reference DOM elements required for rendering
const inputElement = document.getElementById("cityInput");
const searchButton = document.getElementById("getWeatherBtn");
const weatherIconElement = document.getElementById("weatherIcon");
const cityNameElement = document.getElementById("cityName");
const temperatureElement = document.getElementById("temperature");
const descriptionElement = document.getElementById("description");
const humidityValue = document.querySelector(".stat-value");
const windValue = document.querySelectorAll(".stat-value")[1];
const uvValue = document.querySelectorAll(".stat-value")[2];
const errorSection = document.getElementById("errorMessage");
const forecastTiles = document.querySelectorAll(".forecast-tile");

let processedWeatherData = null;
let processedLocationData = null;

// Establish the mapping between WMO codes and their descriptive labels
const weatherConditionMap = {
  0: "Clear Sky",
  1: "Mostly Clear",
  2: "Partly Cloudy",
  3: "Overcast",
  45: "Foggy",
  48: "Foggy",
  51: "Light Drizzle",
  53: "Moderate Drizzle",
  55: "Dense Drizzle",
  56: "Light Freezing Drizzle",
  57: "Dense Freezing Drizzle",
  61: "Slight Rain",
  63: "Moderate Rain",
  65: "Heavy Rain",
  66: "Light Freezing Rain",
  67: "Heavy Freezing Rain",
  71: "Slight Snow",
  73: "Moderate Snow",
  75: "Heavy Snow",
  77: "Snow Grains",
  80: "Slight Rain Showers",
  81: "Moderate Rain Showers",
  82: "Violent Rain Showers",
  85: "Slight Snow Showers",
  86: "Heavy Snow Showers",
  95: "Thunderstorm",
  96: "Thunderstorm with Slight Hail",
  99: "Thunderstorm with Heavy Hail",
};

// Determine emoji representation for weather condition code
function resolveWeatherEmoji(conditionCode) {
  if (conditionCode === 0) return "☀️";
  if ([1, 2, 3].includes(conditionCode)) return "⛅";
  if ([45, 48].includes(conditionCode)) return "🌫️";
  if ([51, 53, 55, 56, 57].includes(conditionCode)) return "🌦️";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(conditionCode)) return "🌧️";
  if ([71, 73, 75, 77, 85, 86].includes(conditionCode)) return "❄️";
  if ([95, 96, 99].includes(conditionCode)) return "⛈️";
  return "🌡️";
}

// Retrieve descriptive text for a given weather code
function getConditionDescription(code) {
  return weatherConditionMap[code] || "Unknown Condition";
}

// Construct and execute geocoding query to convert city name to coordinates
function resolveLocationCoordinates(cityQuery) {
  const encodedQuery = encodeURIComponent(cityQuery);
  const geocodeURL = `${API_GEOCODE_BASE}?name=${encodedQuery}&count=1&language=en&format=json`;

  return fetch(geocodeURL)
    .then((response) => {
      if (!response.ok) {
        throw new Error("Unable to fetch location data from geocoding service");
      }
      return response.json();
    })
    .then((responseData) => {
      if (!responseData.results || responseData.results.length === 0) {
        throw new Error(
          `Location "${cityQuery}" could not be found. Verify spelling and try again.`,
        );
      }

      const selectedLocation = responseData.results[0];
      return {
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        city: selectedLocation.name,
        country: selectedLocation.country || "Unknown",
      };
    });
}

// Construct and execute weather data query using geographic coordinates
function fetchWeatherForCoordinates(lat, lon) {
  const weatherURL =
    `${API_WEATHER_BASE}?` +
    `latitude=${lat}&longitude=${lon}&` +
    `current=temperature_2m,relative_humidity_2m,weather_code,apparent_temperature,precipitation,wind_speed_10m&` +
    `daily=weather_code,temperature_2m_max,temperature_2m_min&` +
    `timezone=auto`;

  return fetch(weatherURL)
    .then((response) => {
      if (!response.ok) {
        throw new Error("Weather data retrieval failed");
      }
      return response.json();
    })
    .catch((error) => {
      throw new Error(
        error.message || "Failed to retrieve weather information",
      );
    });
}

// Display active status message while data loads
function renderLoadingState() {
  errorSection.textContent = "Retrieving forecast data...";
  errorSection.style.color = "#2e86ab";
  errorSection.style.display = "block";
}

// Clear loading state message from display
function clearLoadingMessage() {
  errorSection.style.display = "none";
  errorSection.textContent = "";
}

// Present error feedback to user interface
function presentErrorNotification(errorText) {
  errorSection.textContent = `Error: ${errorText}`;
  errorSection.style.color = "red";
  errorSection.style.display = "block";
}

// Inject current weather conditions into DOM elements
function populateCurrentWeatherDisplay(weather, location) {
  const currentConditions = weather.current;
  const unitLabels = weather.current_units;

  // Populate identifier and geographic location
  cityNameElement.textContent = `${location.city}, ${location.country}`;

  // Populate primary temperature reading
  const tempValue = Math.round(currentConditions.temperature_2m);
  temperatureElement.textContent = `${tempValue}°C`;

  // Compose and insert condition description with apparent temperature
  const conditionLabel = getConditionDescription(
    currentConditions.weather_code,
  );
  const feelsLikeTemp = Math.round(currentConditions.apparent_temperature);
  descriptionElement.textContent = `${conditionLabel} . Feels like ${feelsLikeTemp}°C`;

  // Assign corresponding emoji icon
  weatherIconElement.textContent = resolveWeatherEmoji(
    currentConditions.weather_code,
  );

  // Inject statistical metrics
  humidityValue.textContent = `${currentConditions.relative_humidity_2m}%`;
  windValue.textContent = `${Math.round(currentConditions.wind_speed_10m)} ${unitLabels.wind_speed_10m}`;
  uvValue.textContent = `${currentConditions.precipitation} ${unitLabels.precipitation}`;
}

// Iterate through 5-day period and populate forecast tile elements
function populateForecastDisplay(weatherData) {
  const dailyForecast = weatherData.daily;

  for (let dayIndex = 0; dayIndex < 5; dayIndex++) {
    if (dayIndex >= forecastTiles.length) break;

    const tile = forecastTiles[dayIndex];
    const dateString = dailyForecast.time[dayIndex];
    const dateObject = new Date(dateString);

    // Determine day label for tile header
    let dayLabel = "";
    if (dayIndex === 0) {
      dayLabel = "Today";
    } else {
      dayLabel = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(
        dateObject,
      );
    }

    // Retrieve and round temperature extremes
    const maxTemperature = Math.round(
      dailyForecast.temperature_2m_max[dayIndex],
    );
    const minTemperature = Math.round(
      dailyForecast.temperature_2m_min[dayIndex],
    );

    // Extract condition code and resolve visual representation
    const conditionCode = dailyForecast.weather_code[dayIndex];
    const weatherEmoji = resolveWeatherEmoji(conditionCode);

    // Target tile sections and update content
    const paragraphs = tile.querySelectorAll("p");
    if (paragraphs.length >= 3) {
      paragraphs[0].textContent = dayLabel;
      paragraphs[1].textContent = weatherEmoji;
    }

    // Target temperature container and update values
    const tempContainer = tile.querySelector(".forecast-temp");
    if (tempContainer) {
      const tempElements = tempContainer.querySelectorAll("p");
      if (tempElements.length >= 2) {
        tempElements[0].textContent = `${maxTemperature}°`;
        tempElements[1].textContent = `${minTemperature}°`;
      }
    }
  }
}

// Execute complete data retrieval and rendering pipeline
function initiateWeatherRetrieval() {
  const userInput = inputElement.value.trim();

  // Validate input is not empty
  if (userInput === "") {
    presentErrorNotification("Enter a valid city name to proceed");
    return;
  }

  // Signal data retrieval in progress
  renderLoadingState();
  clearLoadingMessage();

  // Chain: resolve location → fetch weather → populate display
  resolveLocationCoordinates(userInput)
    .then((locationInfo) => {
      processedLocationData = locationInfo;
      return fetchWeatherForCoordinates(
        locationInfo.latitude,
        locationInfo.longitude,
      );
    })
    .then((weatherInfo) => {
      processedWeatherData = weatherInfo;
      populateCurrentWeatherDisplay(weatherInfo, processedLocationData);
      populateForecastDisplay(weatherInfo);
      clearLoadingMessage();
    })
    .catch((error) => {
      presentErrorNotification(error.message);
      console.error("Weather retrieval error:", error);
    });

  // Reset input field following submission
  inputElement.value = "";
}

// Listen for button activation
searchButton.addEventListener("click", initiateWeatherRetrieval);

// Listen for keyboard submission (Enter key)
inputElement.addEventListener("keypress", (event) => {
  if (event.key === "Enter") {
    initiateWeatherRetrieval();
  }
});
